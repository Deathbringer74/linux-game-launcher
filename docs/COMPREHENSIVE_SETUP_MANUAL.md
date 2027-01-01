# LaunchBox 14 & Arch Linux: Comprehensive Operations & Setup Manual
## Native Emulation Architecture, Frontend Configuration, and ROM Management

---

## Table of Contents
1. [Architectural Overview & Bridge Mechanism](#1-architectural-overview--bridge-mechanism)
2. [Emulator Matrix & Command-Line Parameters](#2-emulator-matrix--command-line-parameters)
3. [Configuring Emulators in LaunchBox](#3-configuring-emulators-in-launchbox)
4. [BIOS & Firmware Management](#4-bios--firmware-management)
5. [ROM Organization, Formats & Auditing Standards](#5-rom-organization-formats--auditing-standards)
6. [Step-by-Step ROM Import Workflow in LaunchBox](#6-step-by-step-rom-import-workflow-in-launchbox)
7. [Controller Setup & Hotkeys](#7-controller-setup--hotkeys)
8. [Couch Mode & Gamescope Optimization](#8-couch-mode--gamescope-optimization)
9. [Troubleshooting & Diagnostics](#9-troubleshooting--diagnostics)

---

## 1. Architectural Overview & Bridge Mechanism

LaunchBox runs inside a dedicated 64-bit Wine prefix (`~/.launchbox-prefix`). Instead of running Windows versions of emulators inside Wine (which introduces latency and graphics overhead), this system uses a **Native Emulator Bridge** (`~/Games/launchbox-bridge/native-emulator-bridge.sh`).

```
┌──────────────────────────────────────────────────────────┐
│  LaunchBox 14 / Couch Mode (WPF / .NET 8 / Wine 11.x)       │
│  Path: ~/.launchbox-prefix/drive_c/LaunchBox             │
└───────────────────────────┬──────────────────────────────┘
                            │ Calls Z:\...\native-emulator-bridge.sh
                            ▼
┌──────────────────────────────────────────────────────────┐
│  native-emulator-bridge.sh (POSIX Shell Wrapper)         │
│  - Converts Windows paths (Z:\..., C:\...) via winepath  │
│  - Parses target binary and command flags                │
└───────────────────────────┬──────────────────────────────┘
                            │ exec <emulator> <flags> <posix-rom-path>
                            ▼
┌──────────────────────────────────────────────────────────┐
│  Bare-Metal Arch Linux Emulators (Mesa / RADV Vulkan)    │
│  RetroArch | Dolphin | DuckStation | PCSX2 | RPCS3 | MAME│
└──────────────────────────────────────────────────────────┘
```

### Core Paths Reference
- **Project Directory**: `~/Games/launchbox-bridge`
- **Native Bridge**: `~/Games/launchbox-bridge/native-emulator-bridge.sh`
- **Windows Path to Bridge**: `Z:\home\<user>\Games\launchbox-bridge\native-emulator-bridge.sh`
- **System Libretro Cores**: `/usr/lib/libretro/`
- **User Libretro Cores**: `~/.config/retroarch/cores/`
- **RetroArch System (BIOS)**: `~/.config/retroarch/system/`

---

## 2. Emulator Matrix & Command-Line Parameters

All emulators are called through `native-emulator-bridge.sh`. In LaunchBox, you set the bridge script as the executable and pass the emulator command and flags in the parameters.

### A. Nintendo Platforms

| Platform | Recommended Backend | Core / Binary Type | Command-Line Parameters | Recommended File Formats |
| :--- | :--- | :--- | :--- | :--- |
| **NES / Famicom** | RetroArch (Mesen) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/mesen_libretro.so` | `.nes`, `.7z`, `.zip` |
| **Super Nintendo (SNES)** | RetroArch (bsnes) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/bsnes_libretro.so` | `.sfc`, `.smc`, `.7z`, `.zip` |
| **Nintendo 64** | RetroArch (Mupen64Plus-Next) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/mupen64plus_next_libretro.so` | `.z64`, `.n64` |
| **Game Boy / Game Boy Color** | RetroArch (Gambatte) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/gambatte_libretro.so` | `.gb`, `.gbc`, `.7z`, `.zip` |
| **Game Boy Advance** | RetroArch (mGBA) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/mgba_libretro.so` | `.gba`, `.7z`, `.zip` |
| **Nintendo DS** | melonDS (Standalone) | Host Binary (`/usr/bin/melonDS`) | `melonDS` | `.nds` |
| **Nintendo GameCube** | Dolphin (Standalone) | Host Binary (`/usr/bin/dolphin-emu`) | `dolphin-emu -b -e` | `.rvz`, `.iso`, `.gcm` |
| **Nintendo Wii** | Dolphin (Standalone) | Host Binary (`/usr/bin/dolphin-emu`) | `dolphin-emu -b -e` | `.rvz`, `.wbfs`, `.iso` |
| **Virtual Boy** | RetroArch (Beetle VB) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/mednafen_vb_libretro.so` | `.vb`, `.7z`, `.zip` |

---

### B. Sega Platforms

| Platform | Recommended Backend | Core / Binary Type | Command-Line Parameters | Recommended File Formats |
| :--- | :--- | :--- | :--- | :--- |
| **Master System / Game Gear** | RetroArch (Genesis Plus GX) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` | `.sms`, `.gg`, `.7z`, `.zip` |
| **Sega Genesis / Mega Drive** | RetroArch (Genesis Plus GX) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` | `.md`, `.gen`, `.7z`, `.zip` |
| **Sega CD / Mega CD** | RetroArch (Genesis Plus GX) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/genesis_plus_gx_libretro.so` | `.chd`, `.cue`/`.bin` |
| **Sega 32X** | RetroArch (Picodrive) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/picodrive_libretro.so` | `.32x`, `.7z`, `.zip` |
| **Sega Saturn** | RetroArch (Kronos) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/kronos_libretro.so` | `.chd`, `.cue`/`.bin` |
| **Sega Dreamcast** | RetroArch (Flycast) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/flycast_libretro.so` | `.chd`, `.gdi`, `.cdi` |

---

### C. Sony PlayStation Platforms

| Platform | Recommended Backend | Core / Binary Type | Command-Line Parameters | Recommended File Formats |
| :--- | :--- | :--- | :--- | :--- |
| **PlayStation 1 (PS1)** | DuckStation (Standalone) | Host Binary (`/usr/bin/duckstation-qt`) | `duckstation-qt -batch -fullscreen` | `.chd`, `.cue`/`.bin`, `.pbp` |
| **PlayStation 2 (PS2)** | PCSX2 (Standalone) | Host Binary (`/usr/bin/pcsx2`) | `pcsx2 -batch -fullscreen` | `.chd`, `.iso`, `.gz` |
| **PlayStation 3 (PS3)** | RPCS3 (Standalone) | Host Binary (`/usr/bin/rpcs3`) | `rpcs3 --no-gui` | Decrypted Folder, `.pkg` |
| **PlayStation Portable (PSP)**| PPSSPP (Standalone) | Host Binary (`/usr/bin/PPSSPPSDL`) | `PPSSPPSDL --fullscreen` | `.iso`, `.cso`, `.chd` |

---

### D. Arcade, Microcomputers & Vintage Platforms

| Platform | Recommended Backend | Core / Binary Type | Command-Line Parameters | Recommended File Formats |
| :--- | :--- | :--- | :--- | :--- |
| **Arcade (Capcom CPS 1/2/3, Neo Geo)** | RetroArch (FBNeo) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/fbneo_libretro.so` | Non-merged / Merged `.zip` |
| **Arcade (MAME Complete)** | MAME (Standalone) | Host Binary (`/usr/bin/mame`) | `mame` | Verified MAME `.zip` / `.chd` |
| **MS-DOS** | RetroArch (DOSBox Pure) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/dosbox_pure_libretro.so` | `.zip`, `.dosz`, `.conf` |
| **ScummVM Adventures** | ScummVM (Standalone) | Host Binary (`/usr/bin/scummvm`) | `scummvm -f --auto-detect -p` | Game directories / `.svm` |
| **Atari 2600** | RetroArch (Stella) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/stella_libretro.so` | `.a26`, `.7z`, `.zip` |
| **Atari 5200 / 7800** | RetroArch (ProSystem) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/prosystem_libretro.so` | `.a52`, `.a78`, `.bin` |
| **Atari Lynx** | RetroArch (Handy) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/handy_libretro.so` | `.lnx`, `.7z`, `.zip` |
| **NEC PC Engine / TurboGrafx-16** | RetroArch (Beetle PCE Fast) | Arch System (`/usr/lib/libretro/`) | `retroarch -L /usr/lib/libretro/mednafen_pce_fast_libretro.so` | `.pce`, `.chd`, `.cue` |
| **Commodore 64** | RetroArch (VICE x64sc) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/vice_x64sc_libretro.so` | `.d64`, `.t64`, `.crt` |
| **Commodore Amiga** | RetroArch (PUAE) | User Core (`~/.config/retroarch/cores/`) | `retroarch -L ~/.config/retroarch/cores/puae_libretro.so` | `.adf`, `.hdf`, `.lha` |

---

## 3. Configuring Emulators in LaunchBox

To connect LaunchBox to the bridge, follow these setup steps inside the LaunchBox UI:

### Step 1: Open the Emulator Manager
1. Launch LaunchBox: `./launchbox.sh`
2. In the top menu bar, click **Tools > Manage > Emulators**.
3. Click **Add** to create an emulator profile.

```
┌──────────────────────────────────────────────────────────┐
│                   Add / Edit Emulator                    │
├──────────────────────────────────────────────────────────┤
│ Emulator Name: RetroArch (Native Bridge)                 │
│                                                          │
│ Application Path:                                        │
│ [ Z:\home\<user>\Games\launchbox-bridge\...            ] │
│                                                          │
│ Sample Command-Line Parameters (Platform Default):       │
│ [ retroarch -L /usr/lib/libretro/snes9x_libretro.so   ] │
│                                                          │
│ [ ] Don't use quotes                                    │
│ [ ] No space before ROM                                  │
│ [ ] Use Short Paths (8.3 DOS)                            │
└──────────────────────────────────────────────────────────┘
```

### Step 2: Configure Application Path
- Set **Emulator Application Path** to:
  ```text
  Z:\home\<user>\Games\launchbox-bridge\native-emulator-bridge.sh
  ```
- *Explanation*: Inside Wine, the `Z:\` drive maps directly to your Linux root `/`. The bridge receives whatever LaunchBox executes and hands off the ROM path to the native Linux executable.

### Step 3: Configure Associated Platforms
1. Click the **Associated Platforms** tab in the emulator window.
2. Add rows for each platform you want this emulator profile to handle.
3. In the **Default Command-Line Parameters** column, paste the exact string from the table in Section 2.
   - Example for **Super Nintendo Entertainment System**:
     ```text
     retroarch -L /usr/lib/libretro/bsnes_libretro.so
     ```
   - Example for **Nintendo Entertainment System**:
     ```text
     retroarch -L /usr/lib/libretro/mesen_libretro.so
     ```
   - Example for **Sony PlayStation**:
     ```text
     retroarch -L /usr/lib/libretro/mednafen_psx_hw_libretro.so
     ```
4. Set the checkbox for **Default Emulator** for the platforms you want this profile to manage by default.
5. Click **OK** to save.

### Step 4: Standalone Emulator Profiles (Dolphin, PCSX2, DuckStation)
Create separate profiles for standalone emulators with identical Application Path (`Z:\home\<user>\Games\launchbox-bridge\native-emulator-bridge.sh`) and individual flags:
- **Dolphin Profile**:
  - Name: `Dolphin (Native Bridge)`
  - Associated Platform `Nintendo GameCube`: `dolphin-emu -b -e`
  - Associated Platform `Nintendo Wii`: `dolphin-emu -b -e`
- **DuckStation Profile**:
  - Name: `DuckStation (Native Bridge)`
  - Associated Platform `Sony PlayStation`: `duckstation-qt -batch -fullscreen`
- **PCSX2 Profile**:
  - Name: `PCSX2 (Native Bridge)`
  - Associated Platform `Sony PlayStation 2`: `pcsx2 -batch -fullscreen`

---

## 4. BIOS & Firmware Management

Optical media and complex microarchitectures require proprietary BIOS/firmware files. Place these in their designated system locations before launching games:

### Directory Locations
| Target System | Firmware / BIOS Directory | Required Files |
| :--- | :--- | :--- |
| **RetroArch (All Cores)** | `~/.config/retroarch/system/` | See below |
| **DuckStation (PS1)** | `~/.local/share/duckstation/bios/` | `scph5501.bin` (US), `scph5500.bin` (JP), `scph5502.bin` (EU) |
| **PCSX2 (PS2)** | `~/.config/PCSX2/bios/` | `SCPH-70012.bin` / `SCPH-39001.bin` |
| **RPCS3 (PS3)** | RPCS3 GUI > File > Install Firmware | Official `PS3UPDAT.PUP` from Sony |
| **Dolphin (GameCube/Wii)**| Dolphin handles HLE BIOS automatically; DSP dumps optional in `~/.local/share/dolphin-emu/GC/` | Optional `dsp_coef.bin`, `dsp_rom.bin` |

### Critical RetroArch BIOS Checklist (`~/.config/retroarch/system/`)
- **Sega CD**: `bios_CD_U.bin` (US), `bios_CD_E.bin` (EU), `bios_CD_J.bin` (JP)
- **Sega Saturn**: `sega_101.bin` (JP), `mpr-17933.bin` (US/EU)
- **PlayStation 1 (Beetle / SwanStation)**: `scph5501.bin` (MD5: `924e392ed05558d214120e8d2e82b2a7`)
- **PC Engine CD / TurboGrafx CD**: `syscard3.pce` (MD5: `ff1a674273fe3540ccef576376407d1d`)
- **Game Boy Advance (Optional for bootscreen)**: `gba_bios.bin`
- **Neo Geo Arcade (FBNeo / MAME)**: `neogeo.zip` placed directly alongside arcade ROMs or in `system/`

---

## 5. ROM Organization, Formats & Auditing Standards

### Recommended Directory Structure
Store your ROM collection in `~/Games/ROMs/` or on a dedicated high-capacity drive (for example `/mnt/games/ROMs/`, accessible in Wine as `G:\ROMs\` or `Z:\mnt\games\ROMs\`):

```
/mnt/games/ROMs/  (or ~/Games/ROMs/)
├── Arcade/
│   ├── fbneo/            # FBNeo reference set (.zip) + neogeo.zip
│   └── mame/             # MAME ROMs (.zip) + CHD subfolders
├── Atari 2600/           # .a26 / .zip (No-Intro)
├── Nintendo Entertainment System/  # .nes / .zip (No-Intro)
├── Super Nintendo Entertainment System/ # .sfc / .zip (No-Intro)
├── Nintendo 64/          # .z64 (No-Intro)
├── Nintendo Game Boy/    # .gb / .zip (No-Intro)
├── Nintendo Game Boy Advance/ # .gba / .zip (No-Intro)
├── Nintendo GameCube/    # .rvz (Redump)
├── Nintendo Wii/         # .rvz / .wbfs (Redump)
├── Sega Genesis/         # .md / .zip (No-Intro)
├── Sega CD/              # .chd (Redump)
├── Sega Saturn/          # .chd (Redump)
├── Sega Dreamcast/       # .chd (Redump)
├── Sony PlayStation/     # .chd / .cue+.bin (Redump)
├── Sony PlayStation 2/   # .chd / .iso (Redump)
└── Sony PSP/             # .iso / .cso / .chd
```

### Optimal Formats by Media Type
1. **Cartridge Media (NES, SNES, Genesis, GBA, N64)**:
   - Use **No-Intro** verified dumps.
   - Files can remain raw (`.nes`, `.sfc`, `.gba`, `.z64`) or compressed in `.zip` / `.7z`. RetroArch decompresses them instantly in RAM.
2. **Optical Disc Media (PS1, PS2, Saturn, Sega CD, Dreamcast)**:
   - Use **CHD (Compressed Hunks of Data)** format.
   - *Why CHD?* Compresses multi-gigabyte `.bin`/`.cue` images into single, lossless, read-only container files without losing audio tracks or subchannel data. Supported natively by DuckStation, PCSX2, Flycast, and Beetle cores.
   - Convert `.cue`/`.bin` to `.chd` with:
     ```bash
     chdman createcd -i "game.cue" -o "game.chd"
     ```
3. **Nintendo Disc Media (GameCube & Wii)**:
   - Use **RVZ** format created via Dolphin's built-in compression. RVZ preserves full data integrity while stripping padding, reducing file size by 40-70%.

---

## 6. Step-by-Step ROM Import Workflow in LaunchBox

### Workflow Diagram
```
LaunchBox Menu (Tools > Import > ROM Files)
  │
  ├─ 1. Select Folder (e.g. ~/Games/ROMs/... or Z:\mnt\games\ROMs\...)
  │
  ├─ 2. Choose Platform (e.g. Super Nintendo Entertainment System)
  │
  ├─ 3. Select Emulator (Choose your configured Native Bridge profile)
  │
  ├─ 4. Choose Storage Strategy ("Use files in current location")
  │
  ├─ 5. Configure Metadata & Media Scraping (Box art, screenshots, logos)
  │
  └─ 6. Review & Finish (LaunchBox populates SQLite database)
```

### Detailed Walkthrough
1. **Start LaunchBox**:
   ```bash
   ./launchbox.sh
   ```
2. Click **Tools > Import > ROM Files** (or drag and drop a folder into LaunchBox).
3. The Import Wizard will open:
   - **Step 1 (Files/Folder)**: Click **Add Folder** and navigate to your ROM drive (e.g. `~/Games/ROMs/<Platform>` or `Z:\mnt\games\ROMs\<Platform>`).
   - **Step 2 (Platform)**: Select the matching platform name (e.g., *Super Nintendo Entertainment System*).
   - **Step 3 (Emulator)**: Choose `RetroArch (Native Bridge)` or the dedicated standalone profile you created in Section 3.
   - **Step 4 (File Location)**: Select **"Use the files in their current location"** to avoid duplicate file copies.
   - **Step 5 (Metadata & Images)**: Check all desired artwork types (Box - Front, Box - 3D, Clear Logo, Screenshot - Gameplay, Fanart - Background).
   - **Step 6 (Emumovies / Community Ratings)**: Configure optional scrapers if you have accounts, or click **Next**.
   - **Step 7 (Summary & Import)**: Click **Finish**. LaunchBox will parse hashes, download metadata/art, and index everything into `LaunchBox/Data/Platforms/<Platform>.xml` and the local SQLite database.

---

## 7. Controller Setup & Hotkeys

Because emulators run natively on Arch Linux, configure your gamepads (Xbox, PlayStation DualSense, Switch Pro, 8BitDo) directly in the Linux applications:

### RetroArch Controller Configuration
1. Open RetroArch natively:
   ```bash
   retroarch
   ```
2. Go to **Settings > Input > RetroPad Binds > Port 1 Controls**.
3. Map your controller buttons.
4. Go to **Settings > Input > Hotkeys**:
   - Set **Hotkey Enable**: `Guide / Home / Xbox Button` (or `Select`)
   - Set **Quit Controller Combo**: `Start + Select` or `L3 + R3`
   - Set **Menu Toggle**: `Hotkey + X` (opens Ozone quick menu mid-game)
   - Set **Fast Forward Toggle**: `Hotkey + Right D-Pad`
   - Set **Save State**: `Hotkey + R1`
   - Set **Load State**: `Hotkey + L1`
5. Go to **Main Menu > Configuration File > Save Current Configuration**.

### Standalone Emulators Hotkey Config
- **Dolphin**: Options > Hotkey Settings > Set "Exit" to your preferred combo.
- **DuckStation**: Settings > Controllers > Global Hotkeys > Set "Exit" to `Guide` or `Alt+F4`.
- **PCSX2**: Settings > Controllers > Hotkeys > Map "Shutdown VM" to gamepad combo.

---

## 8. Couch Mode & Gamescope Optimization

`couch-mode.sh` launches the 10-foot gamepad interface inside Valve's `gamescope` micro-compositor.

### Launching Couch Mode
```bash
./couch-mode.sh
```

### Customizing Resolution & Scaling
Open `couch-mode.sh` to adjust Gamescope display parameters for your display or TV:

```bash
# Example: Render at 1080p, display at 4K with FSR upscaling:
gamescope -w 1920 -h 1080 -W 3840 -H 2160 -F fsr --force-grab-cursor -f -- ./linux-game-launcher --couch-mode
```

- `-f`: Fullscreen mode
- `-w / -h`: Internal render resolution
- `-W / -H`: Output screen resolution
- `-F fsr`: FidelityFX Super Resolution upscaling
- `--force-grab-cursor`: Prevents mouse focus capture locks under Wayland

---

## 9. Troubleshooting & Diagnostics

### Issue 1: "The application could not be started" or Immediate Exit on Launch
- **Cause**: The emulator command or core path in LaunchBox has a typo, or the core file does not exist.
- **Fix**: Test the exact command in your Arch terminal with a ROM path:
  ```bash
  ~/Games/launchbox-bridge/native-emulator-bridge.sh retroarch -L /usr/lib/libretro/snes9x_libretro.so "~/Games/ROMs/Super Nintendo/game.sfc"
  ```
  Check the output for missing `.so` or binary errors.

### Issue 2: Path Not Found / File Missing on Bridge Launch
- **Cause**: Path conversion issue between Windows drive letters and Linux paths.
- **Fix**: The bridge automatically runs `winepath -u`. Ensure your ROM directory is mounted and accessible with standard read permissions (`chmod -R u+r ~/Games/ROMs`).

### Issue 3: PS1 / Saturn / Sega CD Loads to Black Screen
- **Cause**: Missing BIOS files in `~/.config/retroarch/system/` or `~/.local/share/duckstation/bios/`.
- **Fix**: Verify BIOS file names and checksums match the table in Section 4. Case sensitivity matters on Linux (e.g. `scph5501.bin` must be lowercase).

### Issue 4: LaunchBox UI Freezes on Video Snaps / Scraped Trailers
- **Cause**: Hardware decoding collision with CEF / DirectComposition under Wine.
- **Fix**: LaunchBox is configured to use the internal VLC engine. In LaunchBox, navigate to **Tools > Options > Visuals > Video Playback** and verify **VLC** is selected as the default video engine.
