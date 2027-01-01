# Sega Emulators

## Genesis Plus GX (Genesis / Mega Drive, SMS, Game Gear, Sega CD)
- **Source Repo:** https://github.com/ekeeke/Genesis-Plus-GX
- **Language:** C
- **Architecture:** Exceptionally accurate 16-bit Sega emulation. Features cycle-accurate sound and VDP emulation. Written purely in C, designed originally for the GameCube/Wii homebrew scene, thus highly optimized and easy to port.
- **Dependencies:** None for core (standard C library).
- **Build:** Makefile.

## PicoDrive (32X)
- **Source Repo:** https://github.com/irixxxx/picodrive
- **Language:** C / ARM Assembly
- **Architecture:** Originally designed for ARM devices, optimized for speed. Provides Sega 32X emulation via dual SH2 processor emulation. Uses dynarec for performance.
- **Dependencies:** Minimal, SDL for frontend.
- **Build:** Makefile.

## Kronos / Yabause (Saturn)
- **Source Repo:** https://github.com/FCare/Kronos
- **Language:** C / C++
- **Architecture:** Emulates the notoriously complex dual SH2 and dual VDP architecture of the Saturn. Kronos is a fork of Yabause focusing on modern hardware rendering (OpenGL) and higher compatibility.
- **Dependencies:** SDL2, OpenGL.
- **Build:** CMake.

## Flycast (Dreamcast, Naomi)
- **Source Repo:** https://github.com/flyinghead/flycast
- **Language:** C++
- **Architecture:** Fork of Reicast. Excellent compatibility with Dreamcast and Naomi arcade boards. Features an SH4 JIT compiler and PowerVR GPU emulation using OpenGL or Vulkan. Very active development.
- **Dependencies:** SDL2, OpenGL/Vulkan, libzip, libcurl.
- **Build:** CMake.
