# libretro Core Architecture

## Overview
The libretro API is a lightweight C-based API that allows software (frontends like RetroArch or custom implementations) to load and communicate with emulators, games, and multimedia applications (cores) compiled as shared libraries (`.so` / `.dll` / `.dylib`).

## The libretro.h Header
The entirety of the API is defined in a single header file: `libretro.h`. This file contains the structs, enums, and function prototypes necessary for the frontend and core to interact.

## Core Compilation and Loading
- Cores are compiled as shared libraries.
- The frontend loads the core using dynamic loading (`dlopen()` on POSIX, `LoadLibrary()` on Windows).
- The frontend retrieves function pointers to the core's libretro API functions using `dlsym()` / `GetProcAddress()`.

## Core API Functions
A libretro core must export a specific set of functions:
- `retro_set_environment(retro_environment_t)`: Sets the callback the core uses to query frontend capabilities and set core properties.
- `retro_set_video_refresh(retro_video_refresh_t)`: Sets the callback for video output.
- `retro_set_audio_sample(retro_audio_sample_t)`: Sets the callback for single audio sample output.
- `retro_set_audio_sample_batch(retro_audio_sample_batch_t)`: Sets the callback for audio sample batch output.
- `retro_set_input_poll(retro_input_poll_t)`: Sets the callback to poll input devices.
- `retro_set_input_state(retro_input_state_t)`: Sets the callback to query input state.
- `retro_init()`: Initializes the core.
- `retro_deinit()`: Deinitializes the core.
- `retro_api_version()`: Returns the libretro API version.
- `retro_get_system_info(struct retro_system_info*)`: Returns basic information about the core (name, version, supported extensions).
- `retro_get_system_av_info(struct retro_system_av_info*)`: Returns A/V info (base resolution, max resolution, FPS, sample rate).
- `retro_load_game(const struct retro_game_info*)`: Loads a game.
- `retro_unload_game()`: Unloads a game.
- `retro_run()`: Runs the core for one frame.
- `retro_serialize_size()`: Returns the size of the save state in bytes.
- `retro_serialize(void *data, size_t size)`: Creates a save state.
- `retro_unserialize(const void *data, size_t size)`: Loads a save state.

## Frontend to Core Communication
1. **Initialization:** The frontend dynamically loads the `.so` file.
2. **Setup:** Call `retro_set_environment()`, `retro_set_video_refresh()`, `retro_set_audio_sample_batch()`, `retro_set_input_poll()`, `retro_set_input_state()`.
3. **Information Request:** Call `retro_get_system_info()` and `retro_api_version()`.
4. **Loading Game:** `retro_init()` -> `retro_load_game()` -> `retro_get_system_av_info()`.
5. **Main Loop:** In the frontend's main loop, `retro_run()` is called once per frame. Inside `retro_run()`, the core processes emulation logic and calls the provided video, audio, and input callbacks.
6. **Teardown:** `retro_unload_game()` -> `retro_deinit()`.

## The Environment Callback System
The `retro_environment_t` callback allows bidirectional communication. It passes a command (`RETRO_ENVIRONMENT_...`) and a pointer to data. 
- Example: Core asks for the save directory: `environ_cb(RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY, &dir_ptr)`
- Example: Core sets the pixel format: `environ_cb(RETRO_ENVIRONMENT_SET_PIXEL_FORMAT, &format)`

## Save State Mechanism
Save states are contiguous blocks of memory. `retro_serialize_size` dictates the buffer size. The frontend allocates the buffer, passes it to `retro_serialize` to save, or reads from it via `retro_unserialize` to load.
