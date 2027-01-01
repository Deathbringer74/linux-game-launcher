# Integration Strategy

## Recommendation: libretro Cores via Dynamic Loading
Instead of compiling 20+ standalone emulators into the application or launching them as separate processes, the recommended strategy is to build a custom libretro frontend utilizing SDL2.

### Why libretro?
- **Unified API:** A single C struct of callbacks handles input, audio, and video for every system.
- **Updates:** Users can download pre-compiled `.so` core files without needing the main application to recompile.
- **Save States:** Handled transparently by the API.
- **Shaders:** You can write one OpenGL/Vulkan shader pipeline and apply it to all systems.

### Runtime Loading Approach (`dlopen` / `dlsym`)
1. The user selects a game.
2. The app determines the required core (e.g., `snes9x_libretro.so`).
3. App calls `void* handle = dlopen("snes9x_libretro.so", RTLD_LAZY)`.
4. App loads function pointers: `retro_init = dlsym(handle, "retro_init")`.
5. App passes its own SDL2-based callbacks via `retro_set_video_refresh`, etc.
6. Game loop begins.

### Handling Callbacks with SDL2
- **Video (`retro_video_refresh`):** The core provides a frame buffer pointer, width, height, and pitch. The app takes this data, updates an SDL_Texture (`SDL_UpdateTexture`), and renders it via `SDL_RenderCopy`.
- **Audio (`retro_audio_sample_batch`):** The core passes an array of int16_t PCM data. The app pushes this into an SDL Audio queue (`SDL_QueueAudio`).
- **Input (`retro_input_state`):** The core asks if a specific button (e.g., RETRO_DEVICE_JOYPAD, RETRO_DEVICE_ID_JOYPAD_A) is pressed. The app reads its internal SDL_Event state map and returns 1 or 0.

### Prioritized Implementation Roadmap
1. **Phase 1: Basic Frontend Skeleton**
   - Write the C/C++ harness that does `dlopen` and resolves libretro symbols.
   - Implement dummy callbacks just to get `retro_init` and `retro_load_game` working.
2. **Phase 2: Video and Input**
   - Hook the video callback to an SDL Window/Renderer.
   - Map SDL keyboard/gamepad inputs to libretro IDs.
   - Test with a simple core like `fceumm_libretro.so` (NES).
3. **Phase 3: Audio and Timing**
   - Implement the audio batch callback with `SDL_QueueAudio`.
   - Implement strict timing syncing (VSync and audio rate control) to prevent crackling.
4. **Phase 4: Advanced Features**
   - Save State manager (`retro_serialize`).
   - SRAM saving/loading.
   - OpenGL/Vulkan hardware rendering contexts (for N64, PS1 cores).
