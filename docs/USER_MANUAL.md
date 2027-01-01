# Linux Game Launcher v1.1 — Illustrated User Manual

Welcome to the complete step-by-step guide for **Linux Game Launcher v1.1**, a standalone native Linux game launcher and 10-foot **Couch Mode** frontend for RetroArch/Libretro cores, standalone emulators, PC stores, and native Linux games.

> **Bring-Your-Own-Games Notice:** Linux Game Launcher does not include copyrighted ROMs, game images, or proprietary console BIOS files. You are responsible for supplying your own legally owned backups and firmware.

---

## Table of Contents

1. [Installation & Packaging](#1-installation--packaging)
2. [First-Run System, Proton, Driver & Console BIOS Doctor](#2-first-run-system-proton-driver--console-bios-doctor)
3. [Desktop Mode Walkthrough](#3-desktop-mode-walkthrough)
4. [10-Foot Couch Mode (`F12`)](#4-10-foot-couch-mode-f12)
5. [Importing Your Games & Multi-Drive ROM Discovery](#5-importing-your-games--multi-drive-rom-discovery)
6. [Emulators, Libretro Cores & Per-Platform Routing](#6-emulators-libretro-cores--per-platform-routing)
7. [Visual 17-Button Gamepad Studio & `.rmp` Remaps](#7-visual-17-button-gamepad-studio--rmp-remaps)
8. [39-Tab Options Center & Live Theme Studio](#8-39-tab-options-center--live-theme-studio)
9. [CRT Shaders & FPS Performance Tuning Lab](#9-crt-shaders--fps-performance-tuning-lab)
10. [In-Game Quick Access Menu, 3D Strategy Guides & Cover Art](#10-in-game-quick-access-menu-3d-strategy-guides--cover-art)
11. [Save Backups, Cloud Sync, Save Hex Inspector & Cheats](#11-save-backups-cloud-sync-save-hex-inspector--cheats)
12. [1-Click ROM Space Saver (CHD & RVZ)](#12-1-click-rom-space-saver-chd--rvz)
13. [Steam / Steam Deck Hub, PC Stores, Netplay & Discord RPC](#13-steam--steam-deck-hub-pc-stores-netplay--discord-rpc)
14. [Optional Plugin Architecture](#14-optional-plugin-architecture)
15. [CLI Flags, Keyboard Shortcuts & Troubleshooting](#15-cli-flags-keyboard-shortcuts--troubleshooting)

---

## 1. Installation & Packaging

Choose whichever installation format best matches your Linux distribution.

### Option A: Universal `.AppImage` (Any x86_64 Distro)
```bash
chmod +x Linux-Game-Launcher-1.1.0-x86_64.AppImage
./Linux-Game-Launcher-1.1.0-x86_64.AppImage
```
*Tip: If Ubuntu 24.04+ blocks Electron's sandbox via AppArmor, `launch-linux-game-launcher.sh` detects this automatically and passes `--no-sandbox`.*

### Option B: Debian / Ubuntu / Linux Mint / Pop!_OS (`.deb`)
```bash
sudo apt install ./linux-game-launcher_1.1.0_amd64.deb
linux-game-launcher
```

### Option C: Portable Archive (`.tar.gz`)
```bash
tar -xzf linux-game-launcher-1.0.0-linux-x64.tar.gz
cd linux-game-launcher-1.0.0-linux-x64
./launch-linux-game-launcher.sh
./install-desktop-entry.sh   # Optional: adds desktop menu icon
```

### Option D: Arch / Fedora / Flatpak Manifests
Native packaging recipes live inside `packaging/`:
- **Arch / EndeavourOS / Manjaro / CachyOS**: `packaging/arch/PKGBUILD` (`makepkg -si`)
- **Fedora / RHEL / openSUSE**: `packaging/rpm/linux-game-launcher.spec` (`rpmbuild`)
- **Flatpak / Steam Deck**: `packaging/flatpak/io.github.Deathbringer74.LinuxGameLauncher.yml`

### Option E: Run or Build from Source
```bash
git clone https://github.com/Deathbringer74/linux-game-launcher.git
cd linux-game-launcher
npm install
./launch-linux-game-launcher.sh

# Build standalone executable or all packages locally:
npm run build:native
npm run package:linux
```

Verify downloaded release binaries with:
```bash
sha256sum -c SHA256SUMS.txt
```

---

## 2. First-Run System, Proton, Driver & Console BIOS Doctor

![System, Driver, Proton & Console BIOS Doctor](./images/03-system-bios-doctor.png)

On a fresh ("vanilla") Linux PC, missing Vulkan ICDs, 32-bit multilib packages, controller `udev` rules, Proton runtimes, or console BIOS files are the #1 cause of games failing to launch. The built-in **System & BIOS Doctor** audits **67 checks across 7 categories** in seconds.

### How to Open It
- **GUI**: Open **HELP → System & BIOS Doctor**, or click the startup dependency alert banner if anything required is missing.
- **Terminal**:
  ```bash
  ./launch-linux-game-launcher.sh --doctor
  ./launch-linux-game-launcher.sh --doctor --json   # Machine-readable output
  ./launch-linux-game-launcher.sh --provision-bios  # Fetch official assets & scan local BIOS archives
  ```

### The 7 Audited Categories
1. **Core Utilities**: `unzip`, `7z`, `tar`, `curl`, FUSE2, `rsync`, `poppler`, Python 3 + `uv`.
2. **Graphics, Display & Audio**: Wayland/X11/Xwayland, OpenGL, Vulkan, 32-bit multilib libs, PipeWire/PulseAudio.
3. **Steam, Proton & PC Stores**: Steam, Proton/GE-Proton, Wine, DXVK/VKD3D, Gamescope, Lutris, Heroic.
4. **Controllers & Input**: Kernel drivers (`xpad`, `hid_playstation`, `hid_nintendo`), `udev` rules, `/dev/uinput`, SDL2/SDL3, Bluetooth.
5. **Emulators & Libretro Cores**: Standalone emulator binaries and RetroArch `.so` cores.
6. **Tuning & Compression Tools**: GameMode, MangoHud, `chdman`, `dolphin-tool`.
7. **Console BIOS & Firmware (20 Targets)**: MD5 checksum verification for every major console.

### Key Doctor Actions
- **Export Distro Install Script**: Generates a ready-to-run install script tailored to your detected package manager (`pacman`, `apt`, `dnf`, or `zypper`).
- **1-Click Official / Open-Source Assets**: Directly fetches freely distributable firmware/system bundles (Sony PS3 `PS3UPDAT.PUP`, Libretro `blueMSX`, `PPSSPP`, `Dolphin`, `ScummVM`, `FBNeo`, plus Saturn `yabause` HLE fallback).
- **Local `[BIOS]` Scan & Auto-Heal**: Point it at your own backup folder or archive to verify MD5 checksums, fix filename casing, and cross-sync BIOS files between RetroArch, DuckStation, PCSX2, and xemu automatically.
- **Backup Bundle Export**: Export your verified BIOS set into a portable `.tar.gz` bundle to move to a Steam Deck or second PC.

---

## 3. Desktop Mode Walkthrough

![Linux Game Launcher Desktop Mode Grid](./images/01-desktop-mode-grid.png)

Desktop Mode is built for fast browsing, curation, and power-user management across libraries from 10 games to 15,000+.

### Interface Layout
1. **Top Menu Bar**: `MENU`, `TOOLS`, `VIEW`, `ARRANGE BY`, `IMAGE GROUP`, `BADGES`, `HELP`, live **Search box**, `F11` Fullscreen toggle, **Options**, and the red **`COUCH MODE`** button.
2. **Categorized Command Bar**: Quick dropdowns for **Download & Import**, **Emulation & Controls**, **Media & Guides**, and **Saves, Online & Tools**.
3. **Filter Bar**:
   - **Regions**: Multi-select region filter (`All`, `USA`, `Europe`, `Japan`, `World`, or custom presets).
   - **Hide Duplicates (1G1R)**: Automatically collapses duplicate revisions, region variants, and multi-disc entries into one clean card (alternate versions remain selectable).
   - **Audio / View Switchers**: Toggle background chiptune playback, fullscreen/windowed launch mode, and **Grid / Cover Wall / List** views.
4. **Left Sidebar (`PLATFORMS & SYSTEMS`)**: Filterable platform list with dynamic badge counts, plus **All Games**, **Favorites**, and **Recently Played** quick filters.
5. **Main Library Grid**: Automatically wraps long game titles cleanly across multiple lines when you resize the window — no truncated unreadable titles! Toggle **Compact / Standard / Large** density and sort by Title, Year, Rating, Developer, or Play Count.
6. **Right Details Inspector**: Full cover preview, platform & region badges, **Upload Picture** / **Art Studio**, large **PLAY NATIVE LINUX** CTA, and quick buttons for **FPS & Tuning**, **To Steam Deck**, **Strategy Guide**, **User Manual**, **Video Preview**, and **Cheats Manager**.

---

## 4. 10-Foot Couch Mode (`F12`)

![10-Foot Couch Mode 3D Wheel](./images/02-couch-mode-wheel.png)

Press **`F12`** (or click **`COUCH MODE`** in the top-right corner, or launch with `--couch-mode`) to enter the fullscreen living-room interface designed for TVs, HTPCs, and handhelds.

### Features
- **Curved 3D Wheel & 3D CoverFlow**: Smooth GPU-accelerated browsing with dynamic fanart cross-fading and active game metadata HUD.
- **Full Gamepad Navigation**: Built on the HTML5 Gamepad API — plug in an Xbox, DualSense/DS4, 8BitDo, or Steam Deck controller and browse immediately.
  - **D-Pad / Left Stick**: Move through games or platforms
  - **A / Cross**: Launch selected game
  - **B / Circle**: Back / return to platform wheel
  - **Y / Triangle**: Toggle Favorite
  - **X / Square**: Random game picker
  - **Menu / Start / `Esc` / `F12`**: Exit back to Desktop Mode
- **Auto-Start in Couch Mode**: Toggle **Start in Couch Mode** inside the 39-tab Options Center to boot directly into the 10-foot UI on dedicated living-room rigs.

---

## 5. Importing Your Games & Multi-Drive ROM Discovery

You can populate your library in four ways from **Download & Import**:

1. **Add Game Manually (`Insert`)**: Pick a single ROM, ISO, AppImage, or native executable, assign a platform, artwork, and notes.
2. **Scan ROM & Prefix Folders**: Bulk-scan any directory recursively. Duplicate `.bin` tracks paired with `.cue` sheets are automatically suppressed.
3. **Import LaunchBox XML**: Migrate existing LaunchBox platform XML files directly (XML entities and legacy Windows drive paths are normalized cleanly to Linux paths).
4. **Steam & PC Stores Hub**: Scan native Steam, Heroic, GOG, and Lutris installs alongside your emulated library.

### Automatic Multi-Drive Discovery
Linux Game Launcher automatically discovers ROM folders in:
- Your configured directory (`~/.config/launchbox-linux/settings.json` or `LGL_ROM_DIR`)
- `~/Games/ROMs/`
- Secondary/external drives mounted under `/mnt/*/Games/ROMs`, `/media/*/Games/ROMs`, and `/run/media/$USER/*/Games/ROMs`

### 50,382-Title Arcade Resolver
For **Arcade / MAME / FBNeo** platforms, the built-in `arcade_database.json` dictionary translates short ZIP names (such as `sf2.zip` or `mslug.zip`) into their clean full titles while guarding against short-code collisions on console platforms.

---

## 6. Emulators, Libretro Cores & Per-Platform Routing

![Platforms & Libretro Cores Manager](./images/04-emulators-cores-manager.png)

Open **TOOLS → Platforms & Libretro Cores** to inspect every supported system, verify detected binaries/cores, and install missing Libretro cores with one click.

- **Hybrid Routing**: Seamlessly routes retro systems to RetroArch/Libretro cores while dispatching demanding or specialized systems directly to native standalone emulators (**PCSX2**, **DuckStation**, **Dolphin**, **RPCS3**, **xemu**, **xenia-canary**, **Ryujinx**, **Cemu**, **Vita3K**, **MAME**, **melonDS**, **PPSSPP**, **ScummVM**, **GZDoom**, **Waydroid/scrcpy**).
- **Per-Platform Status**: Clear green/amber readiness indicators show exactly which emulators or cores are ready and where each binary lives.
- **Zero-Root AppImage Support**: Standalone AppImages placed in `~/Applications/` or `~/.local/bin/` are detected automatically without requiring `sudo`.
- **Automatic First-Run Fixes**: Bootstraps key emulator settings (e.g., `xemu.toml` with `show_welcome = false`, DuckStation `ConfirmPowerOff = false` for clean exits, PCSX2 Wayland-safe renderer, and Sega Saturn `yabause` HLE fallback when hardware BIOS files are absent).

---

## 7. Visual 17-Button Gamepad Studio & `.rmp` Remaps

![Visual 17-Button Gamepad Studio](./images/05-gamepad-studio.png)

Open **TOOLS → Controller Configuration & Gamepad Lab** to test, diagnose, and remap controllers visually without editing text files.

- **Live 17-Button Tester**: Press buttons or move sticks on your connected XInput/Xbox, DualSense, or Switch Pro controller to highlight inputs in real time.
- **Deadzone & Analog Diagnostics**: Inspect raw axis drift and calibrate comfortable deadzones.
- **Saved Profiles**: Store named controller profiles per game or platform.
- **1-Click Libretro `.rmp` Export**: Generates clean RetroArch remap files directly into your Libretro config directory so your mappings work immediately in-game.

---

## 8. 39-Tab Options Center & Live Theme Studio

![39-Tab Options Center](./images/06-options-39-tabs.png)

Click **`Options`** in the top-right header to open the **39-Tab Options Center**, organizing every desktop, Couch Mode, emulator, audio, display, scraper, hotkey, save, and security preference in one searchable hub.

- **Appearance & Theme Studio**: Switch built-in presets or customize accent colors, card spacing, corner radius, borders, and font styling with instant live preview.
- **Library & Deduplication Rules**: Tune region priority order, 1G1R hiding rules, pagination size, and default sort order.
- **Audio & Chiptune Preferences**: Control UI sound effects volume, presets, and optional background chiptune music.
- **Folders & Persistence**: All user data lives cleanly under `~/.config/launchbox-linux/` (`library.json`, `settings.json`, `art/`, `high_scores.json`, `downloads_ledger.json`).

---

## 9. CRT Shaders & FPS Performance Tuning Lab

<p align="center">
  <img src="./images/07-shader-studio.png" alt="CRT Shaders & Visual FX Studio" width="49%" />
  <img src="./images/08-performance-tuner.png" alt="FPS & Hardware Tuning Lab" width="49%" />
</p>

### CRT Shaders & Visual FX Studio
Open **Media & Guides → CRT Shaders & Visual FX Studio** to preview and apply authentic RetroArch Slang shader presets (scanlines, aperture grille, CRT curvature, bloom, sharp bilinear, and handheld LCD grids) globally or per core.

### FPS & Hardware Tuning Lab
Click **FPS & Tuning** on any game (or **TOOLS → FPS & Hardware Tuning Lab**) to configure:
- Internal resolution scaling and aspect ratio
- Run-ahead latency reduction & frame pacing
- GameMode, MangoHud FPS overlay, and Vulkan/OpenGL backend overrides
- Per-core RetroArch override `.cfg` generation written cleanly into the core's override subdirectory

---

## 10. In-Game Quick Access Menu, 3D Strategy Guides & Cover Art

![3D Strategy Guide Reader](./images/09-strategy-guide-3d.png)

### 3D Strategy Guides & User Manuals
Click **Strategy Guide** or **User Manual** on any game's detail panel to open the animated **3D Page-Flip Book Reader**. Read local PDF manuals, embedded markdown walkthroughs, and save your own personal boss tips or passwords right next to the game.

### In-Game Quick Access Menu (`Shift+Tab`)
While a game is running, press **`Shift+Tab`** to open the compact Quick Access Menu for:
- Save State & Load State (slots `0`–`9`)
- Pause / Resume, Screenshot, Fast-Forward toggle
- Clean game termination (descendant-PID-aware so wrapper AppImages never leave orphaned processes)

### Cover Art Studio & Batch Scraper
- **Upload Picture / Art Studio**: Drag-and-drop PNG/JPG/WebP artwork, crop/adjust directly on canvas, or browse online artwork sources safely.
- **Download Box Art & Media (Batch Scraper)**: Scrape missing covers across your library with a live progress bar and instant **Cancel** button.

---

## 11. Save Backups, Cloud Sync, Save Hex Inspector & Cheats

![Save Memory Hex Inspector](./images/10-save-hex-inspector.png)

Open **Saves, Online & Tools** to protect and tweak your progress:

- **Timestamped Save Backups**: Create compressed `.tar.gz` snapshots of your emulator save directories and restore safely (with path-traversal protection).
- **Cloud & Multi-Device Save Sync**: Configure `rsync`-based synchronization between your desktop, laptop, HTPC, or Steam Deck.
- **Save Memory Hex Inspector**: Inspect and patch individual bytes in `.srm` and emulator save files. Every write is strictly confined to allowed save directories and automatically creates a safety `.bak` backup file before modifying a single byte.
- **Online Cheats Manager (`.cht`)**: Search, edit, toggle, and merge RetroArch cheat codes cleanly into `~/.config/retroarch/cheats/<Platform>/<Title>.cht`.

---

## 12. 1-Click ROM Space Saver (CHD & RVZ)

![1-Click ROM Space Saver (CHD/RVZ)](./images/11-chd-space-saver.png)

Uncompressed optical disc images (`.bin/.cue`, `.iso`, `.gdi`) waste hundreds of gigabytes. Open **Saves, Online & Tools → 1-Click ROM Space Saver (CHD/RVZ)** to:

1. Scan your library for compressible PS1, PS2, Sega CD, Saturn, Dreamcast, PSP, GameCube, and Wii disc images.
2. Review estimated disk space savings per platform and per game.
3. Convert discs in batch to lossless **`.chd`** (`chdman`) or **`.rvz`** (`dolphin-tool`) with live progress updates.

---

## 13. Steam / Steam Deck Hub, PC Stores, Netplay & Discord RPC

![Steam & Steam Deck Integration Hub](./images/12-steam-pc-hub.png)

- **Steam & Steam Deck Hub**: Scan your installed Steam library and export emulated or native games directly into Steam's non-Steam shortcuts (`shortcuts.vdf`) complete with custom grid artwork.
- **PC Stores Scanner**: Detect and launch games installed via **Heroic**, **GOG**, and **Lutris** alongside your console library.
- **Netplay Lobby Browser**: Browse active RetroArch netplay lobbies and launch synchronized multiplayer sessions.
- **RetroAchievements**: Connect your RetroAchievements account to track unlocked achievements across supported retro platforms.
- **Voice Chat & Discord Rich Presence**: Quick-launch voice chat apps and broadcast the game you're currently playing to Discord via a zero-dependency native Unix socket (no heavy third-party RPC library required).

---

## 14. Optional Plugin Architecture

Linux Game Launcher ships strictly **bring-your-own-games (BYO)** with zero bundled commercial ROM links or archive vault IDs. Power users can install optional companion plugins under:

```text
${XDG_CONFIG_HOME:-$HOME/.config}/launchbox-linux/plugins/<plugin-id>/
```

### How Discovery Works
1. On startup, the launcher scans each subdirectory for a `plugin.json` manifest:
   ```json
   {
     "id": "my-search-plugin",
     "name": "My Search Plugin",
     "version": "1.0.0",
     "entry": "plugin-entry.js",
     "capabilities": ["search"],
     "providers": [
       { "id": "all", "label": "All Providers" }
     ]
   }
   ```
2. **Security Validation**: Every plugin's `entry` path is verified via `path.resolve()` + `fs.realpathSync()` to reside strictly inside its own plugin folder — blocking `../` path traversal and escaping symlinks.
3. **Dynamic UI Activation**: Optional search controls and BIOS-finder buttons remain completely hidden in the UI unless a valid plugin declaring `"capabilities": ["search"]` or `"capabilities": ["bios-finder"]` is installed.
4. **Uninstall Anytime**: Delete the plugin directory from `~/.config/launchbox-linux/plugins/` and restart the launcher.

---

## 15. CLI Flags, Keyboard Shortcuts & Troubleshooting

### CLI Flags (`./launch-linux-game-launcher.sh` or `.AppImage`)
| Flag | Description |
| --- | --- |
| `--doctor` / `--check-system` / `--check-deps` | Run the 67-check Vanilla-System, Driver, Proton & BIOS audit |
| `--provision-bios` | Automatically fetch official/open-source assets & scan local `[BIOS]` folders |
| `--json` | Output audit results as clean JSON (for scripting/CI) |
| `--couch-mode` | Launch directly into the 10-foot controller UI |
| `--fullscreen` / `--windowed` | Force initial window mode |
| `--help` | Show CLI usage information |

### Key Keyboard Shortcuts
| Shortcut | Action |
| --- | --- |
| `F11` | Toggle Fullscreen |
| `F12` | Toggle 10-Foot **Couch Mode** |
| `Ctrl+R` | Select Random Game |
| `Insert` | Add Game Manually |
| `Shift+Tab` | Open In-Game Quick Access Menu (while playing) |
| `Ctrl+Shift+R` | Restart Launcher |

### Quick Troubleshooting
- **AppImage won't start on Ubuntu 24.04+**: Run with `--no-sandbox` (handled automatically by `launch-linux-game-launcher.sh`) or check that FUSE2 (`libfuse2t64`) is installed.
- **Game exits immediately on launch**: Run **HELP → System & BIOS Doctor** (`--doctor`) to verify GPU Vulkan/OpenGL ICDs, 32-bit multilib libs, and required console BIOS checksums.
- **Controller not responding in Couch Mode**: Check **System & BIOS Doctor → Controllers** for `udev` rules / `/dev/uinput` permissions, then test inputs in **Visual Gamepad Studio**.
- **Resetting UI / Library Data**: All state is safely stored in `~/.config/launchbox-linux/`. Back up `library.json` and `settings.json` before troubleshooting.
- **Reporting Bugs**: Open an issue at [github.com/Deathbringer74/linux-game-launcher/issues](https://github.com/Deathbringer74/linux-game-launcher/issues) with the output of `--doctor` (remember to remove any personal folder names if present).
