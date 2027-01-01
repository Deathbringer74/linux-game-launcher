# Nintendo Emulators

## Mesen (NES / Famicom)
- **Source Repo:** https://github.com/SourMesen/Mesen2 (Mesen 2 handles NES, SNES, GB, PCE)
- **Language:** C++ (Core) / C# (UI)
- **Architecture:** Cycle-accurate emulation. Highly precise CPU and PPU synchronization.
- **Dependencies:** SDL2 for standalone.
- **Build:** CMake or Make.

## bsnes / ares (SNES)
- **Source Repo:** https://github.com/ares-emulator/ares
- **Language:** C++
- **Architecture:** byuu's legacy of cycle-accurate emulation. Cooperative multithreading paradigm (historically using libco). Very high system requirements due to accuracy.
- **Dependencies:** Ruby (byuu's audio/video wrapper), SDL2.
- **Build:** Custom Makefiles.

## Mupen64Plus (N64)
- **Source Repo:** https://github.com/mupen64plus/mupen64plus-core
- **Language:** C / C++
- **Architecture:** Plugin-based architecture (RSP, RDP, Audio, Input). Dynamic recompiler (dynarec) for performance.
- **Dependencies:** SDL2, OpenGL.
- **Build:** Makefiles.

## mGBA (Game Boy Advance)
- **Source Repo:** https://github.com/mgba-emu/mgba
- **Language:** C
- **Architecture:** Hardware-accurate but highly optimized emulation loop. Features a robust debugging suite. Uses a tight event loop to manage timing between CPU, DMA, and timers.
- **Dependencies:** SDL2, OpenGL/Vulkan, Qt (for UI).
- **Build:** CMake.

## Gambatte (Game Boy / Game Boy Color)
- **Source Repo:** https://github.com/sinamas/gambatte
- **Language:** C++
- **Architecture:** Cycle-accurate GB/GBC emulator. Focused purely on accurate timing and sound generation.
- **Dependencies:** None for core, SDL for frontend.
- **Build:** SCons.

## melonDS (Nintendo DS)
- **Source Repo:** https://github.com/melonDS-emu/melonDS
- **Language:** C++
- **Architecture:** Dual ARM CPU emulation (ARM9 and ARM7). Software and OpenGL/Vulkan hardware rendering paths for the DS 3D engine. Fast and accurate Wi-Fi emulation.
- **Dependencies:** SDL2, Qt (UI), slirp (network).
- **Build:** CMake.

## Citra / Lime3DS (Nintendo 3DS)
- **Source Repo:** https://github.com/Lime3DS/Lime3DS
- **Language:** C++
- **Architecture:** HLE (High Level Emulation) of the 3DS OS (Horizon). ARM11 dynarec and hardware-accelerated OpenGL/Vulkan graphics.
- **Dependencies:** Qt, SDL2, FFmpeg, Vulkan headers.
- **Build:** CMake.

## Dolphin (GameCube / Wii)
- **Source Repo:** https://github.com/dolphin-emu/dolphin
- **Language:** C++
- **Architecture:** PowerPC JIT compiler. Extremely complex architecture handling the GameCube/Wii DSP, GPU (Flipper/Hollywood), and Wiimote Bluetooth stack.
- **Dependencies:** Qt, SDL2, FFmpeg, mbedtls, libusb.
- **Build:** CMake.
