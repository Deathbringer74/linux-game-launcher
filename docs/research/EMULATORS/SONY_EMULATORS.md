# Sony Emulators

## DuckStation / SwanStation (PlayStation 1)
- **Source Repo:** https://github.com/stenzek/duckstation (Original), https://github.com/libretro/swanstation (Fork)
- **Language:** C++
- **Licensing Situation:** DuckStation was originally GPLv3. The author later relicensed it to a proprietary license (CC BY-NC-ND) for new commits, forbidding commercial use. SwanStation is a fork created by the libretro team based on the last GPLv3 commit before the license change.
- **Architecture:** Highly accurate PS1 emulation with features like PGXP (Precision Geometry Transform Pipeline) to fix PS1 texture warping. Includes a fast JIT recompiler and hardware renderers (Vulkan, OpenGL, D3D).
- **Dependencies:** SDL2, Qt (UI), Vulkan.
- **Build:** CMake.

## PCSX2 (PlayStation 2)
- **Source Repo:** https://github.com/PCSX2/pcsx2
- **Language:** C++
- **Architecture:** Emulates the complex PS2 Emotion Engine (MIPS R5900) and Vector Units via JIT compilers. Graphics Synth (GS) is emulated in hardware or software. Recently underwent a massive Qt UI rewrite and codebase modernization.
- **Dependencies:** Qt, SDL2, Vulkan, libfmt.
- **Build:** CMake.

## PPSSPP (PlayStation Portable)
- **Source Repo:** https://github.com/hrydgard/ppsspp
- **Language:** C++
- **Architecture:** Very mature and fast emulator. Uses a JIT for the MIPS R4000 CPU and translates PSP GU commands directly to OpenGL/Vulkan. HLE (High Level Emulation) is used for many of the PSP OS modules, improving speed drastically.
- **Dependencies:** SDL2, FFmpeg, Vulkan.
- **Build:** CMake.

## RPCS3 (PlayStation 3)
- **Source Repo:** https://github.com/RPCS3/rpcs3
- **Language:** C++
- **Architecture:** Emulates the incredibly complex Cell Broadband Engine (1 PPU, 6 SPUs) using LLVM-based JIT recompilers. Emulates the RSX GPU. Requires very powerful modern CPUs to run full speed.
- **Dependencies:** Qt, LLVM, Vulkan, FAudio.
- **Build:** CMake.
