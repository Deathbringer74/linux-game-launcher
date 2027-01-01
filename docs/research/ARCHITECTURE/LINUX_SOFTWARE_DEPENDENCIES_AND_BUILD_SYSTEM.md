# Linux Software Dependencies, Build Toolchains & System Architecture

## 1. System Environment & Toolchain Discovery

This document details the Linux OS toolchains, runtime dependencies, dynamic link libraries, and hardware interfaces required to build and run the high-performance **Linux Game Launch** native engine.

```mermaid
graph TD
    subgraph "Host System: Arch Linux x86_64"
        Kernel["Linux Kernel 7.1+ (DRM 3.64 / amdgpu)"]
        GPU["Linux Mesa / Vulkan GPU (AMD RADV / Intel ANV / NVIDIA)"]
        AudioServer["PipeWire 1.6+ (ALSA / PulseAudio Emulation)"]
        DisplayServer["Wayland Compositor (KDE Plasma) / X11 Fallback"]
    end

    subgraph "Build Toolchain"
        Compiler["GCC 16.2 / Clang (C++20 & C++23 Support)"]
        MakeNinja["GNU Make 4.4+ / Ninja Build Engine"]
        PkgConfig["pkg-config / pkgconf 3.0+"]
    end

    subgraph "Core Shared Libraries (C/C++)"
        SDL2["libSDL2-2.0.so (Windowing, Input, Audio, Contexts)"]
        GL["libGL.so / libvulkan.so (Hardware 3D Compositing)"]
        SQLite["libsqlite3.so (Fast Indexed Metadata Engine)"]
        FFmpeg["libavcodec / libavformat / libswscale (Video Snaps)"]
        DL["libdl.so (POSIX Dynamic Core Loader)"]
        PThread["libpthread.so (Multi-Threaded Decoders & Async IO)"]
    end

    Compiler --> CoreApp["Linux-Game-Launch Native Binary"]
    SDL2 & GL & SQLite & FFmpeg & DL & PThread --> CoreApp
    CoreApp <--> GPU
    CoreApp <--> AudioServer
    CoreApp <--> DisplayServer
```

---

## 2. Shared Library Inventory & Dynamic Linking Specification

### 2.1 Verified Host Libraries & Headers
| Library Name | Package | Min Version | Host Version | Header Paths | Dynamic Link Flags | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SDL2** | `sdl2` | 2.0.18+ | **2.32.70** | `<SDL2/SDL.h>` | `-lSDL2` | Window creation, GameController input, audio queue, event loop |
| **SQLite3** | `sqlite3` | 3.35.0+ | **3.53.4** | `<sqlite3.h>` | `-lsqlite3` | Indexed database engine replacing LaunchBox XML |
| **FFmpeg libavcodec** | `ffmpeg` | 58.0+ | **63.1.101** | `<libavcodec/avcodec.h>` | `-lavcodec` | H.264 / HEVC / VP9 hardware video snap decoding |
| **FFmpeg libavformat**| `ffmpeg` | 58.0+ | **63.1.101** | `<libavformat/avformat.h>` | `-lavformat` | Container demuxing (`.mp4`, `.mkv`, `.webm`, `.avi`) |
| **FFmpeg libswscale** | `ffmpeg` | 5.0+ | **9.1.100** | `<libswscale/swscale.h>` | `-lswscale` | YUV420P to RGB24/RGBA texture format conversion |
| **FFmpeg libavutil**  | `ffmpeg` | 56.0+ | **60.1.100** | `<libavutil/avutil.h>` | `-lavutil` | Frame memory management and math utilities |
| **OpenGL** | `mesa` | 3.3+ Core | **4.6 Mesa** | `<GL/gl.h>`, `<GL/glext.h>`| `-lGL` | 60/120 FPS GPU compositor & Libretro HW contexts |
| **Vulkan** | `vulkan-icd` | 1.2+ | **1.4.357** | `<vulkan/vulkan.h>` | `-lvulkan` | Low-overhead compute shaders and ParaLLEl-N64 RDP |
| **PipeWire / ALSA** | `pipewire` | 0.3+ | **1.6.8** | Managed via SDL2 | `-lSDL2` | Real-time audio stream routing ($<5\text{ms}$ latency) |
| **POSIX Dynamic Link**| `glibc` | 2.0+ | **2.40** | `<dlfcn.h>` | `-ldl` | Dynamic loading of Libretro `.so` cores at runtime |

---

## 3. Display Server Protocols: Wayland vs X11 Compositing

### 3.1 Wayland Protocol Integration (`xdg_shell`)
- **Native Wayland Support**: SDL2 natively handles Wayland protocols (`wl_compositor`, `xdg_wm_base`, `wl_seat`).
- **Eliminating XWayland Overhead**: Running as a native Wayland client avoids XWayland translation layers, eliminating frame pacing judder and input lag.
- **Variable Refresh Rate (VRR / FreeSync)**:
  - On Mesa / Wayland compositors, enabling fullscreen exclusive surfaces allows the display to sync directly to arbitrary core refresh rates (e.g. 59.73 Hz for GBA, 60.09 Hz for NES) without tearing or frame duplication.
- **Fractional Scaling**: Wayland viewport protocols (`wp_viewport`) ensure that 4K and 1440p displays render crisp vector fonts and UI elements without blurring.

---

## 4. Linux Gamepad Architecture: `evdev`, `udev` & SDL2 GameController DB

```mermaid
flowchart LR
    Hardware["USB / Bluetooth Gamepad (Xbox, DualSense, Switch Pro)"] --> KernelEvdev["Linux Kernel evdev driver (/dev/input/event*)"]
    KernelEvdev --> UdevRules["Udev Rules (/usr/lib/udev/rules.d/ - Access Permissions)"]
    UdevRules --> SDLEvents["SDL2 GameController Subsystem"]
    SDLEvents --> CommunityDB["SDL_GameControllerDB (GUID -> Standardized Layout)"]
    CommunityDB --> VirtualPad["Standardized RetroPad (D-Pad, A/B/X/Y, Triggers, Analogs, Hotkeys)"]
```

### 4.1 Gamepad Hotplugging & Standardized Layout
1. **Device Identification**: When a controller connects, SDL2 queries `udev` and computes a 16-byte hardware GUID.
2. **Controller DB Mapping**: The engine matches the GUID against the integrated `gamecontrollerdb.txt` table, automatically standardizing all buttons into a unified **RetroPad layout**:
   - `SDL_CONTROLLER_BUTTON_A` $\rightarrow$ Right face button / Confirm
   - `SDL_CONTROLLER_BUTTON_B` $\rightarrow$ Bottom face button / Back
   - `SDL_CONTROLLER_BUTTON_GUIDE` $\rightarrow$ Universal In-Game Pause Menu Trigger
3. **Haptics & Rumble**: SDL2's `SDL_GameControllerRumble()` sends force-feedback packets directly through Linux `ff-memless` kernel drivers to the controller's dual rumble motors.

---

## 5. Low-Latency Audio Architecture: PipeWire & Dynamic Resampling

### 5.1 PipeWire Quantum Sizing
- PipeWire operates using a dynamic quantum model.
- By configuring the SDL audio spec to **$48,000\text{ Hz}$ Stereo 16-bit PCM** with a buffer size of **512 samples** ($\approx 10.6\text{ms}$ latency):
  $$\text{Latency} = \frac{512 \text{ samples}}{48,000 \text{ samples/sec}} = 0.01066 \text{ seconds} \approx 10.6\text{ ms}$$
- Audio latency is virtually undetectable during gameplay.

---

## 6. Build System & Makefile Automation

A modular GNU Makefile handles compilation of all C++ source modules:

```makefile
CXX = g++
CXXFLAGS = -std=c++20 -O3 -march=native -Wall -Wextra -D_GNU_SOURCE
INCLUDES = $(shell pkg-config --cflags sdl2 sqlite3 libavcodec libavformat libswscale libavutil)
LIBS = $(shell pkg-config --libs sdl2 sqlite3 libavcodec libavformat libswscale libavutil) -ldl -lpthread -lGL

SRCS = $(wildcard src/*.cpp src/ui/*.cpp src/core/*.cpp src/db/*.cpp)
OBJS = $(SRCS:.cpp=.o)
TARGET = bin/linux-game-launch

all: $(TARGET)

$(TARGET): $(OBJS)
	@mkdir -p bin
	$(CXX) $(CXXFLAGS) -o $@ $^ $(LIBS)

%.o: %.cpp
	$(CXX) $(CXXFLAGS) $(INCLUDES) -c $< -o $@

clean:
	rm -rf $(OBJS) bin/
```
