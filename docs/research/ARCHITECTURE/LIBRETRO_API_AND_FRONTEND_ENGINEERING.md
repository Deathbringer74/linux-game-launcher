# Libretro API & Frontend Engineering: Exhaustive C/C++ Implementation Guide

## 1. Libretro Architecture & Dynamic Linking Harness

The **Libretro API** is a standardized, single-header C interface (`libretro.h`) that completely decouples game emulation logic (cores) from input, video rendering, and audio output (frontends).

```mermaid
sequenceDiagram
    participant Frontend as Linux Native Launcher (Frontend)
    participant Core as Libretro Core (.so Library)
    
    Frontend->>Core: dlopen("core_libretro.so", RTLD_LAZY)
    Frontend->>Core: dlsym(retro_set_environment, retro_init, ...)
    Frontend->>Core: retro_set_environment(cb_environment)
    Frontend->>Core: retro_init()
    Frontend->>Core: retro_set_video_refresh(cb_video_refresh)
    Frontend->>Core: retro_set_audio_sample_batch(cb_audio_batch)
    Frontend->>Core: retro_set_input_poll(cb_input_poll)
    Frontend->>Core: retro_set_input_state(cb_input_state)
    
    Frontend->>Core: retro_load_game(&game_info)
    Core->>Frontend: cb_environment(RETRO_ENVIRONMENT_SET_PIXEL_FORMAT, ...)
    Frontend->>Core: retro_get_system_av_info(&av_info)
    
    loop Every Frame (60 Hz / VSync)
        Frontend->>Core: retro_run()
        Core->>Frontend: cb_input_poll()
        Core->>Frontend: cb_input_state(port, device, index, id)
        Core->>Frontend: cb_video_refresh(data, width, height, pitch)
        Core->>Frontend: cb_audio_batch(data, frames)
    end
    
    Frontend->>Core: retro_unload_game()
    Frontend->>Core: retro_deinit()
    Frontend->>Core: dlclose(handle)
```

---

## 2. Dynamic Symbol Resolution Harness (C/C++ Implementation)

Below is the exact production-grade C++ loader structure required to host any Libretro core:

```cpp
#include <dlfcn.h>
#include <iostream>
#include <cstring>
#include "libretro.h"

struct LibretroCoreInstance {
    void* handle = nullptr;
    
    // Core exported function pointers
    void (*retro_init)(void) = nullptr;
    void (*retro_deinit)(void) = nullptr;
    unsigned (*retro_api_version)(void) = nullptr;
    void (*retro_get_system_info)(struct retro_system_info *info) = nullptr;
    void (*retro_get_system_av_info)(struct retro_system_av_info *info) = nullptr;
    void (*retro_set_environment)(retro_environment_t) = nullptr;
    void (*retro_set_video_refresh)(retro_video_refresh_t) = nullptr;
    void (*retro_set_audio_sample)(retro_audio_sample_t) = nullptr;
    void (*retro_set_audio_sample_batch)(retro_audio_sample_batch_t) = nullptr;
    void (*retro_set_input_poll)(retro_input_poll_t) = nullptr;
    void (*retro_set_input_state)(retro_input_state_t) = nullptr;
    bool (*retro_load_game)(const struct retro_game_info *game) = nullptr;
    void (*retro_unload_game)(void) = nullptr;
    void (*retro_run)(void) = nullptr;
    size_t (*retro_serialize_size)(void) = nullptr;
    bool (*retro_serialize)(void *data, size_t size) = nullptr;
    bool (*retro_unserialize)(const void *data, size_t size) = nullptr;

    bool Load(const char* core_path) {
        handle = dlopen(core_path, RTLD_LAZY);
        if (!handle) {
            std::cerr << "Failed to dlopen core: " << dlerror() << "\n";
            return false;
        }

        #define LOAD_SYM(name) \
            name = (decltype(name))dlsym(handle, #name); \
            if (!name) { std::cerr << "Missing symbol: " #name "\n"; return false; }

        LOAD_SYM(retro_init);
        LOAD_SYM(retro_deinit);
        LOAD_SYM(retro_api_version);
        LOAD_SYM(retro_get_system_info);
        LOAD_SYM(retro_get_system_av_info);
        LOAD_SYM(retro_set_environment);
        LOAD_SYM(retro_set_video_refresh);
        LOAD_SYM(retro_set_audio_sample);
        LOAD_SYM(retro_set_audio_sample_batch);
        LOAD_SYM(retro_set_input_poll);
        LOAD_SYM(retro_set_input_state);
        LOAD_SYM(retro_load_game);
        LOAD_SYM(retro_unload_game);
        LOAD_SYM(retro_run);
        LOAD_SYM(retro_serialize_size);
        LOAD_SYM(retro_serialize);
        LOAD_SYM(retro_unserialize);
        #undef LOAD_SYM

        return true;
    }

    void Unload() {
        if (handle) {
            dlclose(handle);
            handle = nullptr;
        }
    }
};
```

---

## 3. Callback Implementations with SDL2 & OpenGL

### 3.1 Video Callback (`retro_video_refresh_t`)
The core passes raw pixel data directly into the frontend:
- **Formats**: `RETRO_PIXEL_FORMAT_0RGB1555`, `RETRO_PIXEL_FORMAT_XRGB8888`, or `RETRO_PIXEL_FORMAT_RGB565`.
- **Implementation**: Updates an active `SDL_Texture` or executes an asynchronous OpenGL Pixel Buffer Object (`PBO`) texture upload:
```cpp
void core_video_refresh(const void *data, unsigned width, unsigned height, size_t pitch) {
    if (!data) return; // Duplicated frame / frame skip
    
    // In OpenGL backend: Upload data pointer to GPU texture
    glBindTexture(GL_TEXTURE_2D, g_core_texture);
    glPixelStorei(GL_UNPACK_ROW_LENGTH, pitch / g_bytes_per_pixel);
    glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, width, height, g_gl_format, g_gl_type, data);
    glPixelStorei(GL_UNPACK_ROW_LENGTH, 0);
}
```

### 3.2 Audio Dynamic Rate Control & Resampling
Emulated systems run at slightly non-standard refresh rates (e.g. NES runs at $60.0988\text{ Hz}$, SNES at $60.0984\text{ Hz}$, GBA at $59.7275\text{ Hz}$). If forced onto a standard $60.0\text{ Hz}$ monitor, audio will either drift ahead or underflow, causing severe audio clicking and popping.

- **Dynamic Rate Control (DRC)**:
  - Measures the occupancy of the SDL audio buffer in real time.
  - If the buffer is filling up ($>70\%$), dynamically pitches the audio slightly up ($+0.5\%$) via Sinc resampling.
  - If the buffer is emptying ($<30\%$), pitches the audio slightly down ($-0.5\%$).
  - Pitch adjustments are completely imperceptible to human ears ($<1\%$), eliminating audio crackling entirely.

---

## 4. Hardware-Accelerated Contexts (Vulkan & OpenGL)

High-end cores (e.g., *Flycast*, *SwanStation*, *Mupen64Plus*, *PPSSPP*) request direct GPU hardware rendering via `RETRO_ENVIRONMENT_SET_HW_RENDER`:

```mermaid
graph TD
    CoreReq["Core calls cb_environment(RETRO_ENVIRONMENT_SET_HW_RENDER)"] --> FE_Context["Frontend initializes Shared OpenGL FBO / Vulkan Instance"]
    FE_Context --> GetProc["Frontend provides hw_render.get_proc_address (e.g. SDL_GL_GetProcAddress)"]
    GetProc --> CoreInitHW["Core compiles internal shaders & sets up Framebuffer Object (FBO)"]
    CoreInitHW --> RenderLoop["During retro_run(): Core renders 3D scene directly into Frontend's FBO"]
    RenderLoop --> Compositor["Frontend composites Core FBO texture with Couch Mode UI Overlay & Shaders"]
```

---

## 5. Savestates, Serialization & Rewind Ring Buffers

### 5.1 Deterministic Savestate Serialization
- `retro_serialize_size()` returns the exact byte count required to preserve complete system state (RAM, registers, timer counters, APU/PPU pipeline phases).
- Memory blocks are serializable into contiguous buffers and compressible with **LZ4** or **Zstandard** down to $5\%-20\%$ of their raw size.

### 5.2 Zero-Lag Rewind Engine
1. Allocate a circular ring buffer in RAM (e.g., $128\text{ MB}$).
2. Every $N$ frames (e.g. every 2 frames), capture a serialized state into the ring buffer.
3. When the user holds the **Rewind Hotkey**, the frontend halts `retro_run()`, pops the most recent state from the ring buffer, calls `retro_unserialize()`, and steps the emulator backward frame-by-frame.

---

## 6. Multi-Disc & Disc Swapping Subsystem

For multi-disc PlayStation, Saturn, and Sega CD games:
- The core registers a `struct retro_disk_control_callback` via `RETRO_ENVIRONMENT_SET_DISK_CONTROL_INTERFACE`.
- The frontend exposes a native in-game pause overlay:
  1. `set_eject_state(true)`
  2. `set_image_index(disc_number - 1)`
  3. `set_eject_state(false)`
- Seamlessly transitions discs without restarting the emulator core.
