# LaunchBox 14 - Emulator Bridge Configuration Guide

This guide details how to configure LaunchBox 14 on Linux to launch games using native host emulators via `~/Games/launchbox-bridge/native-emulator-bridge.sh`.

---

## 1. Global Setup in LaunchBox

In LaunchBox:
1. Navigate to **Tools > Manage > Emulators**.
2. Click **Add**.
3. **Emulator Name**: (e.g. `RetroArch (Native)`, `Dolphin (Native)`, `DuckStation (Native)`)
4. **Emulator Application Path**:
   ```text
   Z:\home\<user>\Games\launchbox-bridge\native-emulator-bridge.sh
   ```
5. Check:
   - **Don't use quotes** (Leave unchecked)
   - **No space before ROM** (Leave unchecked)
   - **Extract ROM before running** (Checked for disc images or archives if needed, or leave to core).

---

## 2. Platform Command-Line Parameters

### A. Nintendo Platforms (RetroArch & Dolphin)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **NES / Famicom** | RetroArch (Mesen) | `retroarch -L /usr/lib/libretro/mesen_libretro.so` |
| **Super Nintendo (SNES)** | RetroArch (bsnes / snes9x) | `retroarch -L /usr/lib/libretro/bsnes_libretro.so` |
| **Nintendo 64** | RetroArch (Mupen64Plus-Next) | `retroarch -L /usr/lib/libretro/mupen64plus_next_libretro.so` |
| **Game Boy / Color** | RetroArch (Gambatte / SameBoy) | `retroarch -L /usr/lib/libretro/gambatte_libretro.so` |
| **Game Boy Advance** | RetroArch (mGBA) | `retroarch -L /usr/lib/libretro/mgba_libretro.so` |
| **Nintendo DS** | Standalone melonDS | `melonDS` |
| **Nintendo GameCube** | Standalone Dolphin | `dolphin-emu -b -e` |
| **Nintendo Wii** | Standalone Dolphin | `dolphin-emu -b -e` |
| **Virtual Boy** | RetroArch (Beetle VB) | `retroarch -L ~/.config/retroarch/cores/mednafen_vb_libretro.so` |

---

### B. Sega Platforms (RetroArch & Flycast)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **Master System / Game Gear** | RetroArch (Genesis Plus GX) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` |
| **Sega Genesis / Mega Drive** | RetroArch (Genesis Plus GX) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` |
| **Sega CD / Mega CD** | RetroArch (Genesis Plus GX) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` |
| **Sega 32X** | RetroArch (Picodrive) | `retroarch -L /usr/lib/libretro/picodrive_libretro.so` |
| **Sega Saturn** | RetroArch (Kronos / Beetle Saturn) | `retroarch -L /usr/lib/libretro/kronos_libretro.so` |
| **Sega Dreamcast** | RetroArch (Flycast) | `retroarch -L /usr/lib/libretro/flycast_libretro.so` |
| **Sega Naomi / Atomiswave** | RetroArch (Flycast) | `retroarch -L /usr/lib/libretro/flycast_libretro.so` |
| **Sega Model 3** | Standalone Supermodel | `supermodel -fullscreen` |

---

### C. Sony PlayStation Platforms (DuckStation, PCSX2, RPCS3, PPSSPP, Vita3K)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **Sony PlayStation (PS1)** | Standalone DuckStation | `duckstation-qt -batch -fullscreen` |
| **Sony PlayStation 2 (PS2)** | Standalone PCSX2 | `pcsx2-qt -batch -fullscreen` |
| **Sony PlayStation 3 (PS3)** | Standalone RPCS3 | `rpcs3 --no-gui` |
| **Sony PlayStation Portable (PSP)** | Standalone PPSSPP | `PPSSPPSDL --fullscreen` |
| **Sony PlayStation Vita** | Standalone Vita3K / RetroArch | `vita3k -f -r` or `retroarch -L vita3k_libretro.so` |

---

### D. Microsoft Xbox Platforms (xemu & Xenia)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **Microsoft Xbox (Original)** | Standalone xemu | `xemu -full-screen -dvd_path` |
| **Microsoft Xbox 360** | Standalone Xenia Canary | `xenia-canary` |

---

### E. Modern Nintendo Platforms (Switch & Wii U)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **Nintendo Switch** | Standalone Ryujinx / Suyu | `ryujinx --fullscreen` |
| **Nintendo Wii U** | Standalone Cemu | `cemu -f -g` |
| **Nintendo 3DS** | RetroArch (Citra) / Citra-Qt | `retroarch -L citra_libretro.so` |
| **Nintendo Game & Watch** | RetroArch (GW) | `retroarch -L gw_libretro.so` |
| **Nintendo Pokemon Mini** | RetroArch (PokeMini) | `retroarch -L pokemini_libretro.so` |

---

### F. Arcade Platforms (FBNeo, MAME, Laserdisc)

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **Arcade (CPS1, CPS2, CPS3, Neo Geo)** | RetroArch (FBNeo) | `retroarch -L fbneo_libretro.so` |
| **Arcade (MAME Complete)** | Standalone MAME | `mame` |
| **Laserdisc Arcade & Daphne** | Standalone Hypseus Singe | `hypseus -fullscreen` |

---

### G. Microcomputers & Vintage Systems

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **MS-DOS** | RetroArch (DOSBox Pure) / DOSBox | `retroarch -L dosbox_pure_libretro.so` |
| **Commodore 64** | RetroArch (VICE x64) | `retroarch -L vice_x64_libretro.so` |
| **Commodore Amiga (500/1200/4000)** | RetroArch (PUAE) | `retroarch -L puae_libretro.so` |
| **Commodore Amiga CD32 & CDTV** | RetroArch (PUAE) | `retroarch -L puae_libretro.so` |
| **Commodore VIC-20, C128, Plus/4** | RetroArch (VICE xvic / x128 / xplus4) | `retroarch -L vice_xvic_libretro.so` |
| **Amstrad CPC & GX4000** | RetroArch (Caprice32) | `retroarch -L cap32_libretro.so` |
| **Tandy Color Computer (CoCo) / Dragon 32** | RetroArch (XRoar) | `retroarch -L xroar_libretro.so` |
| **Apple II / IIgs** | RetroArch (MAME) | `retroarch -L mame_libretro.so` |
| **Fujitsu FM Towns & Marty** | RetroArch (MAME / Tsugaru) | `retroarch -L mame_libretro.so` |
| **NEC PC-9801 & PC-8801** | RetroArch (NP2kai / Quasi88) | `retroarch -L np2kai_libretro.so` |
| **Sharp X68000** | RetroArch (PX68K) | `retroarch -L px68k_libretro.so` |
| **Sinclair ZX Spectrum** | RetroArch (Fuse) | `retroarch -L fuse_libretro.so` |
| **Microsoft MSX & MSX2** | RetroArch (blueMSX) | `retroarch -L bluemsx_libretro.so` |
| **Thomson TO8 / MO5** | RetroArch (Theodore) | `retroarch -L theodore_libretro.so` |
| **Atari 2600 / 5200 / 7800 / Lynx** | RetroArch (Stella, ProSystem, Handy)| `retroarch -L stella_libretro.so` |
| **Atari Jaguar & Jaguar CD** | RetroArch (Virtual Jaguar) | `retroarch -L virtualjaguar_libretro.so` |
| **Atari 800 / XL / XE** | RetroArch (Atari800) | `retroarch -L atari800_libretro.so` |
| **NEC PC Engine & SuperGrafx** | RetroArch (Beetle PCE Fast / SuperGrafx) | `retroarch -L mednafen_pce_fast_libretro.so` |
| **NEC PC-FX** | RetroArch (Mednafen PC-FX) | `retroarch -L mednafen_pcfx_libretro.so` |
| **SNK Neo Geo Pocket & Color** | RetroArch (Beetle NeoPop) | `retroarch -L mednafen_ngp_libretro.so` |
| **SNK Neo Geo CD** | RetroArch (NeoCD) | `retroarch -L neocd_libretro.so` |
| **Magnavox Odyssey 2 / Videopac** | RetroArch (O2EM) | `retroarch -L o2em_libretro.so` |
| **GCE Vectrex (Vector)** | RetroArch (VecX) | `retroarch -L vecx_libretro.so` |
| **Fairchild Channel F** | RetroArch (FreeChaF) | `retroarch -L freechaf_libretro.so` |
| **Watara Supervision & Mega Duck** | RetroArch (Potator / SameDuck) | `retroarch -L potator_libretro.so` |
| **Philips CD-i** | RetroArch (SAME CD-i) | `retroarch -L same_cdi_libretro.so` |

---

### H. Game Engines & Fantasy Consoles

| Platform | Recommended Backend | Sample Default Command-Line Parameters |
| :--- | :--- | :--- |
| **ScummVM Point & Click** | Standalone ScummVM / RetroArch | `scummvm -f -p` or `retroarch -L scummvm_libretro.so` |
| **Solarus ARPG Engine** | Standalone Solarus | `solarus-run -fullscreen=yes` |
| **RPG Maker (2000/2003)** | Standalone EasyRPG / RetroArch | `easyrpg-player` or `retroarch -L easyrpg_libretro.so` |
| **Adobe Flash SWF** | Standalone Ruffle | `ruffle` |
| **PICO-8 Fantasy Console** | RetroArch (Retro8 / Fake-08) | `retroarch -L retro8_libretro.so` |
| **TIC-80 Tiny Computer** | Standalone TIC-80 / RetroArch | `tic80` or `retroarch -L tic80_libretro.so` |
| **Uzebox 8-Bit Retro** | RetroArch (Uzem) | `retroarch -L uzem_libretro.so` |

