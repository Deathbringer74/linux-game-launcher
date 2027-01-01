# Next-Gen Consoles, Obscure Hardware, Digital Pinball & Native Source Engine Recreations

---

## 1. Executive Summary & Research Scope

This comprehensive research document blueprints the technical architectures, emulator backends, source engines, file formats, and launch parameters for expanding Linux Game Launcher beyond standard retro consoles into **Next-Gen Emulation (PS4/iOS/Symbian)**, **Obscure Vintage Consoles (1977–1994)**, **British & Educational Microcomputers**, **Graphing Calculators & Palm OS PDAs**, **Physics-Accurate Digital Pinball (VPX/PinMAME)**, and **Native Linux Source Ports & Engine Recreations**.

---

## 2. Category 1: Next-Generation Consoles & Mobile Smart Platforms

### Sony PlayStation 4 (8th Generation)
- **Primary Emulator**: **`shadPS4`** (Native Linux x86_64, Vulkan backend)
- **Alternative / Experimental**: `fpPS4`, `Kyty`
- **Current Status**: Rapidly evolving, booting 3D commercial titles (*Bloodborne, Persona 5, Gravity Rush Remastered*) and 50+ 2D indie titles.
- **Binary Path**: `/usr/bin/shadps4` (or `~/Applications/shadps4.AppImage`, `~/.local/bin/shadps4`)
- **CLI Launch Command**: `shadps4 -g "<PATH_TO_EBOOT.BIN_OR_PKG>"`
- **File Extensions**: `.pkg`, `.elf`, `eboot.bin`
- **Arch Packages**: `yay -S shadps4-git` / `shadps4-bin`

### Early 32-Bit Apple iOS & iPod Touch (iOS 2.x / 3.x)
- **Primary Emulator**: **`touchHLE`** (High-Level Emulator written in Rust for Linux)
- **Target Games**: Early App Store touch classics (*Super Monkey Ball, Doom Classic, Rolando, Resident Evil 4 Mobile, Crash Bandicoot Nitro Kart 3D, Wolfenstein 3D Classic*).
- **Binary Path**: `/usr/bin/touchHLE` (or `~/.local/bin/touchHLE`)
- **CLI Launch Command**: `touchHLE --fullscreen "<PATH_TO_APP_OR_IPA>"`
- **File Extensions**: `.ipa`, `.app`, `.zip`
- **Arch Packages**: `yay -S touchhle-bin`

### Nokia N-Gage & Symbian OS (Series 60 v1 / v2)
- **Primary Emulator**: **`EKA2L1`** (Symbian OS device emulator written in C++)
- **Target Systems**: Nokia N-Gage, N-Gage QD, S60v1 (Nokia 7650, 3650), S60v2 (Nokia 6600, N70).
- **Key Games**: *Sonic N, Asphalt Urban GT 1/2, Pathway to Glory, Pocket Kingdom, Tony Hawk's Pro Skater N-Gage, Elder Scrolls Travels: Shadowkey*.
- **Binary Path**: `/usr/bin/eka2l1` (or `~/.local/bin/eka2l1`)
- **CLI Launch Command**: `eka2l1 --run "<PATH_TO_APP_OR_SIS>"`
- **File Extensions**: `.sis`, `.app`, `.zip`
- **Arch Packages**: `yay -S eka2l1-git` / `eka2l1-bin`

---

## 3. Category 2: Obscure Vintage Consoles (1977–1994)

| Platform | Year | Architecture / CPU | Emulator / Core Backend | Launch Arguments | Extensions | Archive Identifier |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Bally Astrocade** | 1977 | Z80 @ 1.789 MHz + Custom Magic Video | MAME (`astrocde`) / `mame_libretro.so` | `retroarch -L mame_libretro.so astrocde -cart` | `.bin`, `.7z`, `.zip` | `bally_astrocade_romset` |
| **Emerson Arcadia 2001** | 1982 | Signetics 2650 @ 3.58 MHz | MAME (`arcadia`) / `mame_libretro.so` | `retroarch -L mame_libretro.so arcadia -cart` | `.bin`, `.7z`, `.zip` | `arcadia-2001-collection` |
| **Casio PV-1000** | 1983 | Z80A @ 3.579 MHz + D777C GPU | MAME (`pv1000`) | `mame pv1000 -cart` | `.bin`, `.zip` | `casio-pv1000-romset` |
| **Entex Adventure Vision** | 1982 | Intel 8048 + 40-LED Spinning Mirror | MAME (`advision`) / `mame_libretro.so` | `retroarch -L mame_libretro.so advision -cart` | `.bin`, `.zip` | `adventure-vision-collection` |
| **Bandai Playdia** | 1994 | Toshiba TMP87C800F + Asahi Kasei CD-ROM | MAME (`playdia`) | `mame playdia -cdrom` | `.chd`, `.iso`, `.cue` | `bandai-playdia-cd-collection` |
| **Pioneer LaserActive** | 1993 | Dual 68000 + LD-ROM2 / Mega-LD Laserdisc | MAME / Genesis Plus GX | `mame laseract -cdrom` | `.chd`, `.iso`, `.cue` | `pioneer-laseractive-mega-ld` |
| **Epoch Super Cassette Vision** | 1984 | NEC uPD7801G @ 4 MHz | MAME (`scv`) | `mame scv -cart` | `.bin`, `.zip` | `epoch-scv-collection` |
| **RCA Studio II** | 1977 | RCA CDP1802 COSMAC @ 1.76 MHz | MAME (`studio2`) | `mame studio2 -cart` | `.st2`, `.bin`, `.zip` | `rca-studio-ii-romset` |
| **APF-MP1000** | 1978 | Motorola 6800 @ 3.579 MHz | MAME (`apf_m1000`) | `mame apfm1000 -cart` | `.bin`, `.zip` | `apf-imagination-collection` |
| **VTech CreatiVision** | 1981 | Rockwell 6502 + TMS9918 + SN76489 | MAME (`crvision`) | `mame crvision -cart` | `.rom`, `.bin`, `.zip` | `vtech-creativision-collection` |
| **Action Max** | 1987 | HD404019 MCU + VHS Light Gun Video | Hypseus Singe (`/usr/bin/hypseus`) | `hypseus singe vldp -framefile` | `.singe`, `.m2v`, `.txt` | `action-max-laserdisc-pack` |

---

## 4. Category 3: Historic British, European & Educational Microcomputers

### Acorn Archimedes / RISC OS (1987)
- **Significance**: The birthplace of the ARM processor architecture (ARM2, ARM3, ARM610).
- **Key Software**: *Zarch, Conqueror, Chocks Away, Elite (Archimedes version), Star Fighter 3000*.
- **Emulators**: **`Arculator`** (Accurate Archimedes emulator) / **`RPCEmu`** (RiscPC/A7000 emulator).
- **Binary**: `/usr/bin/arculator` or `/usr/bin/rpcemu`
- **File Extensions**: `.adf`, `.apd`, `.hda`, `.zip`

### BBC Micro & Acorn Electron (1981)
- **Significance**: The bedrock of British 1980s computing education; original platform of *Elite* (David Braben & Ian Bell).
- **Emulators**: **`b-em`** (Freeware BBC Micro/Master emulator) / **`BeebEm`** / Libretro MAME.
- **Binary / Core**: `/usr/bin/b-em` or `mame_libretro.so` (`bbcb`, `bbcm`)
- **File Extensions**: `.ssd`, `.dsd`, `.uef`, `.zip`

### Texas Instruments TI-99/4A (1981)
- **Significance**: The first consumer 16-bit computer (TMS9900 CPU @ 3 MHz).
- **Key Games**: *Parsec, TI Invaders, Munch Man, Alpiner, Tombstone City, Hunt the Wumpus*.
- **Emulator / Core**: MAME (`ti99_4a`) / `mame_libretro.so` (`ti99_4a`)
- **File Extensions**: `.rpk`, `.ctg`, `.bin`, `.dsk`, `.zip`

### Tandy TRS-80 Model I, III, 4 & Model 100 (1977)
- **Significance**: Part of the 1977 "1977 Trinity" (Apple II, Commodore PET, TRS-80).
- **Key Games**: *Dancing Demon, Dungeons of Daggorath, Android NIM, Cosmic Fighter*.
- **Emulators**: **`sdltrs`** / **`trs80gp`** / MAME (`trs80`)
- **File Extensions**: `.dsk`, `.cmd`, `.cas`, `.zip`

### SAM Coupé (1989)
- **Significance**: High-end 8-bit British computer intended as the official successor to the ZX Spectrum.
- **Key Games**: *Prince of Persia, Manic Miner (enhanced), Defenders of the Earth, Lemmings*.
- **Emulator**: **`SimCoupe`** (`/usr/bin/simcoupe`)
- **File Extensions**: `.dsk`, `.mgt`, `.sbt`, `.zip`

### Oric-1 / Oric Atmos / Telestrat (1983)
- **Significance**: British/French 6502 home computer line.
- **Key Games**: *Harrier Attack, Xenon 1, Defence Force, Rat Splat, Skool Daze*.
- **Emulator**: **`Oricutron`** (`/usr/bin/oricutron`)
- **File Extensions**: `.dsk`, `.tap`, `.ort`, `.zip`

### Soviet / Eastern Bloc Microcomputers (BK-0010, Vector-06C, Elektronika)
- **Significance**: Iconic Soviet home computers produced in the USSR during the 1980s.
- **Key Games**: *Tetris (original Electronika 60 version), Lode Runner, Paratrooper, Desantnik*.
- **Emulators**: **`GZBK`** / MAME (`bk0010`, `vector06`)
- **File Extensions**: `.bin`, `.dsk`, `.cas`, `.fdd`

---

## 5. Category 4: Graphing Calculators, PDAs & Virtual Pets

### Texas Instruments Graphing Calculators (TI-83 Plus, TI-84 Plus, TI-89)
- **Hardware**: Zilog Z80 @ 6–15 MHz / eZ80 @ 48 MHz / Motorola 68000 @ 12 MHz with monochrome/color LCDs.
- **Iconic Calculator Games**: *Phoenix, Block Dude, Drug Wars, Super Mario Bros, TI-Doom, TI-Pokemon, Pegs*.
- **Emulators**: **`CEmu`** (TI-84 Plus CE emulator) / **`TilEm`** (TI-82/83/85/86) / **`TiEmu`** (TI-89/92/Voyage 200).
- **Binary**: `/usr/bin/cemu` (Calculator CEmu) or `/usr/bin/tilem`
- **File Extensions**: `.83g`, `.8xp`, `.83p`, `.89z`, `.rom`, `.clc`

### Palm OS PDAs (Palm Pilot, Handspring Visor, Sony CLIÉ)
- **Hardware**: Motorola 68328 DragonBall CPU / ARM running Palm OS 3.0–5.4.
- **Classic PDA Games**: *Dope Wars, Kyle's Quest, Zap!2000, Bejeweled, Space Trader, Vexed, Warfare Incorporated*.
- **Emulators**: **`Mu`** (Palm OS emulator) / **`Cloudpilot`** / **`POEmS`**.
- **File Extensions**: `.prc`, `.pdb`, `.pqa`, `.zip`

### Tiger Game.com (1997)
- **Hardware**: Sharp SM8521 8-bit CPU + Stylus Touchscreen with dual cartridge slots.
- **Key Games**: *Resident Evil 2, Sonic Jam, Duke Nukem 3D, Lights Out, Mortal Kombat Trilogy, Batman & Robin*.
- **Emulator**: MAME (`gamecom`) / `mame_libretro.so`
- **File Extensions**: `.bin`, `.tgc`, `.zip`

### Sony PocketStation & Sega VMU
- **PocketStation (1999)**: 32-bit ARM7T memory card PDA for PS1 (*Doko Demo Issho, Final Fantasy VIII Chocobo World, Crash Bandicoot 3*). Supported via DuckStation sub-window or `pocketstation_libretro.so`.
- **Sega Visual Memory Unit (VMU)**: Sanyo LC8670 CPU with LCD screen. Supported via Flycast or standalone `vemu`.

---

## 6. Category 5: Digital Pinball Simulation & Advanced Arcade Systems

### Visual Pinball X (VPX / VPinballX)
- **Architecture**: Physics-accurate 3D simulation of mechanical and solid-state pinball tables.
- **Linux Engine**: **`VPinballX` (Native Linux Standalone Standalone with Vulkan & OpenGL)**.
- **Integrated Subsystems**: PinMAME (for running real machine CPU ROMs), B2S Server (backglass video display), FlexDMD (Dot Matrix Displays).
- **Binary**: `/usr/bin/vpinballx` or `~/.local/bin/vpinballx`
- **CLI Launch Command**: `vpinballx -play "<PATH_TO_TABLE.vpx>"`
- **File Extensions**: `.vpx`, `.vpt`, `.directb2s`
- **Arch Packages**: `yay -S vpinballx-git`

### Sega Chihiro & Sega Hikaru
- **Hikaru (1999)**: High-end custom 3D hardware derived from NAOMI (*Planet Harriers, Star Wars Racer Arcade, Cyber Troopers Virtual-On Force*). Emulator: MAME / Demul.
- **Chihiro (2002)**: Xbox-derived arcade hardware (*OutRun 2 SP, Wangan Midnight Maximum Tune 2, Ghost Squad, Virtua Cop 3*). Emulator: Cxbx-Reloaded / MAME.

---

## 7. Category 6: Native Linux Source Ports & Engine Recreations

Unlike standard emulators, native source ports recompile original C/C++ engine code for 64-bit Linux with modern OpenGL/Vulkan rendering, 4K/144Hz support, widescreen FOV, and low-latency input:

| Game / Franchise | Native Source Engine | Binary Executable | Target Assets / Data Files | Key Features |
| :--- | :--- | :--- | :--- | :--- |
| **Doom / Doom II / Heretic / Hexen** | `GZDoom` / `PrBoom+` / `DSDA-Doom` | `/usr/bin/gzdoom` | `.wad`, `.pk3`, `.iwad` | 3D models, Vulkan renderer, dynamic lighting |
| **Quake I / Quake II / Quake III** | `vkQuake` / `Ironwail` / `ioquake3` | `/usr/bin/vkquake` | `pak0.pak`, `pak1.pak`, `.pk3` | Vulkan API, high-tickrate physics, HDR |
| **Duke Nukem 3D / Blood / Shadow Warrior**| `Raze` / `EDuke32` / `BuildGDX` | `/usr/bin/raze` | `duke3d.grp`, `blood.rff`, `.def` | Polymer/Polymost 3D renderer, voxel support |
| **The Elder Scrolls III: Morrowind** | `OpenMW` | `/usr/bin/openmw` | `Morrowind.esm`, `Data Files/` | Modern physics engine, distant land, navmesh |
| **The Elder Scrolls II: Daggerfall** | `Daggerfall Unity` | `/usr/bin/daggerfallunity`| `DAGGER/` game assets | Full 3D lighting, smooth mouse-look, mod support |
| **Command & Conquer / Red Alert / Dune 2000**| `OpenRA` | `/usr/bin/openra` | `.mix`, `.dat` asset packages | Modern RTS UI, multiplayer netcode, zoom |
| **RollerCoaster Tycoon 2** | `OpenRCT2` | `/usr/bin/openrct2` | `Data/` & `Tracks/` | 1080p/4K UI scaling, fast-forward, multiplayer |
| **Transport Tycoon Deluxe** | `OpenTTD` | `/usr/bin/openttd` | `baseset/` graphics & sounds | Massive maps, AI pathfinding, online servers |
| **Zelda: Ocarina of Time / Majora's Mask** | `Ship of Harkinian` (2Ship2Harkinian) | `/usr/bin/soh` | `oot.otr`, `mm.otr` (extracted ROM) | 60 FPS, widescreen, free camera, gyro aiming |
| **Jak and Daxter: The Precursor Legacy**| `OpenGOAL` | `/usr/bin/opengoal` | PS2 ISO extracted GOAL assets | Native PC port compiled from reconstructed GOAL |
| **Tomb Raider I – V** | `OpenLara` | `/usr/bin/openlara` | `data/` level files & audio | Modernized camera, split-screen, water shaders |
| **Sonic Mania / Sonic 1 & 2 Decomp** | `RSDKv5` / `RSDKv4` / `RSDKv3` | `/usr/bin/rsdkv5` | `Data.rsdk` | Native 60 FPS pixel-perfect retro Sonic engine |

---

## 8. Implementation Blueprint for Linux Game Launcher

When expanding the application in future phases, the following steps will integrate these new platforms:
1. **Catalog Registration**: Add entries into `PLATFORM_EMULATOR_CATALOG` in `main.js`.
2. **Subprocess Routing**: Add switch-case blocks in `launch-game` for standalone binaries (`shadps4`, `touchhle`, `eka2l1`, `vpinballx`, `gzdoom`, `openmw`, `openra`, `soh`).
3. **Repository Mappings**: Add Internet Archive and Open Source Game Archive collection identifiers into `IA_PLATFORM_CONFIG`.
4. **UI Updates**: Add icons to `PLATFORM_ICONS`, update `#downloader-platform-select`, and update `populateDatalists()` in `index.html`.
