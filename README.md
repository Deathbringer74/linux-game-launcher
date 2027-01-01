# Linux Game Launcher v1.1

<p align="center">
  <img src="./assets/linux-game-launcher.svg" alt="Linux Game Launcher Logo" width="88" />
</p>

<p align="center">
  <strong>A standalone, native Linux game launcher &amp; 10-foot Couch Mode frontend for RetroArch/Libretro, standalone emulators, PC stores, and native Linux games — zero Wine required.</strong>
</p>

<p align="center">
  <a href="https://github.com/Deathbringer74/linux-game-launcher/actions"><img src="https://img.shields.io/github/actions/workflow/status/Deathbringer74/linux-game-launcher/ci.yml?branch=main&amp;label=CI" alt="CI Status" /></a>
  <a href="https://github.com/Deathbringer74/linux-game-launcher/releases"><img src="https://img.shields.io/badge/release-v1.1.0-blue" alt="Release v1.1.0" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-emerald" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/platform-Linux%20x86__64-informational" alt="Linux x86_64" />
  <img src="https://img.shields.io/badge/platforms-105%2B%20supported-purple" alt="105+ Platforms" />
</p>

<p align="center">
  <a href="./docs/USER_MANUAL.md"><strong>📖 Illustrated User Manual</strong></a> ·
  <a href="#what-sets-it-apart"><strong>⚔️ Comparison</strong></a> ·
  <a href="#complete-capabilities"><strong>✨ All Capabilities</strong></a> ·
  <a href="#quick-start"><strong>🚀 Quick Start</strong></a> ·
  <a href="#native-linux-packaging"><strong>📦 Packages</strong></a>
</p>

---

<p align="center">
  <img src="./docs/images/01-desktop-mode-grid.png" alt="Linux Game Launcher Desktop Mode" width="49%" />
  <img src="./docs/images/02-couch-mode-wheel.png" alt="Linux Game Launcher 10-Foot Couch Mode" width="49%" />
</p>
<p align="center">
  <em>Left: Clean v1.1 Desktop Mode with single header bar, blurred cover-art details pane (<code>Ctrl+T</code>), cover zoom slider, and 1G1R deduplication · Right: 10-Foot Couch Mode with 3D Wheel &amp; controller navigation (<code>F12</code>)</em>
</p>

> **What's New in v1.1 — Clean Native UI Overhaul:** Rebuilt from the ground up using lessons from LaunchBox Desktop, Playnite, GOG Galaxy 2.0, Heroic, and Cartridges GTK4. Collapsed 4 stacked toolbars into a single calm `52px` header bar (`Library`, `Tools`, centered search, `+ Add`, unified `Filter` popover, `Ctrl+T` details pane toggle, and Couch Mode), introduced a LaunchBox-style bottom cover-zoom slider, a blurred hero-backdrop game details pane with a single **Play** button + `⋯` action menu, and uncluttered default poster cards (optional badges remain 1 click away inside `Filter`). Every single studio, platform, and plugin hook stays intact.

---

## Why Linux Game Launcher?

Most Linux frontends force you to choose between a **desktop library manager**, a **living-room controller shell**, and **half a dozen separate setup tools** for emulators, drivers, Proton, BIOS checksums, saves, shaders, and Steam shortcuts.

**Linux Game Launcher brings everything together in one fast, hardened, zero-Wine native Linux desktop app** — with an instant `F12` switch between a full mouse-and-keyboard library manager and a living-room **Couch Mode**, plus a built-in **Vanilla-System, Driver, Proton & Console BIOS Doctor** that checks and helps configure a brand-new Linux install from scratch.

---

## What Sets It Apart

| Capability | Linux Game Launcher | Lutris | Heroic | ES-DE | Pegasus | RetroArch |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Desktop Mode + 10-Foot 3D Couch Mode (`F12`)** | **✅ Free & Built-In** | ❌ Desktop only | ⚠️ Big Picture only | ⚠️ Couch only | ⚠️ Couch only | ⚠️ Couch only |
| **Vanilla-System Doctor (67 Checks: Vulkan, Multilib, Proton, Drivers, Emulators, BIOS)** | **✅ Built-In (`--doctor`)** | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Auto Cross-Distro Install Script Generator** (Arch, Debian/Ubuntu, Fedora, openSUSE) | **✅ Built-In** | ❌ | ❌ | ❌ | ❌ | ❌ |
| **MD5 Console BIOS Scanner, Case-Healer & Portable `.tar.gz` Export** | **✅ 20 Targets** | ❌ | ❌ | ❌ | ❌ | ⚠️ Basic info only |
| **105+ Platforms + 50,382-Title MAME/FBNeo Resolver** | **✅ Built-In** | ⚠️ Manual runners | ❌ PC stores | ✅ | ⚠️ Manual config | ✅ Libretro only |
| **Smart 1G1R Duplicate Merging & Multi-Region Filter** | **✅ Built-In** | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Visual 17-Button Gamepad Studio + `.rmp` Remap Export** | **✅ Built-In** | ❌ | ❌ | ❌ | ❌ | ⚠️ Text menus |
| **Built-In Save Hex Inspector (`.bak`-safe) & Cloud `rsync` Sync** | **✅ Built-In** | ❌ | ⚠️ Cloud only | ❌ | ❌ | ❌ |
| **3D Page-Flip Strategy Guide & User Manual Reader** | **✅ Built-In** | ❌ | ❌ | ⚠️ PDF viewer | ❌ | ❌ |
| **CRT Shaders Studio + FPS/Hardware Tuning Lab + In-Game QAM (`Shift+Tab`)** | **✅ Built-In** | ⚠️ Per-game env | ⚠️ Basic | ❌ | ❌ | ⚠️ Shaders only |
| **1-Click CHD / RVZ ROM Space Saver** | **✅ Built-In** | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Steam / Steam Deck Non-Steam Shortcut VDF Exporter** | **✅ Built-In** | ✅ | ✅ | ⚠️ Via SRM | ❌ | ❌ |
| **Hardened Electron IPC (`contextIsolation`, zero `shell: true`, SSRF/XSS guards)** | **✅ Audited** | N/A | ✅ | N/A | N/A | N/A |
| **Zero-Wine Native Frontend** | **✅ Native Linux** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Optional Traversal-Safe Plugin Architecture** | **✅ Built-In** | ⚠️ YAML scripts | ❌ | ❌ | ⚠️ Themes | ❌ |

> *Comparison reflects typical out-of-the-box capabilities of each frontend.*

---

## Complete Capabilities

### 1. Dual-Mode Frontend (Desktop + 10-Foot Couch Mode)
- **Desktop Mode**: Responsive Grid (with multi-line wrapped titles on window resize), Cover Wall, and Detailed List views; categorized top command bar; instant A–Z Scrubber; Favorites & Recently Played quick filters; live search; and Smart Dynamic Playlists.
- **10-Foot Couch Mode (`--couch-mode` / `F12`)**: Fullscreen controller UI featuring a curved **3D Wheel**, **3D CoverFlow**, dynamic fanart cross-fading, and full HTML5 Gamepad API + keyboard navigation.
- **Multi-Region & 1G1R Deduplication**: Filter by one or multiple regions (`USA`, `Europe`, `Japan`, `World`, etc.) and automatically collapse duplicate revisions/discs into a single clean game card while retaining alternate version switching.

### 2. Broad Emulation & Native PC Platform Support
- **105+ Supported Platforms (197 Catalog Entries)**: Out-of-the-box routing for RetroArch/Libretro cores **plus** native standalone emulators: PCSX2, DuckStation, Dolphin, RPCS3, xemu, xenia-canary, Ryujinx, Cemu, Vita3K, MAME/FBNeo, melonDS, PPSSPP, ScummVM, Waydroid/scrcpy, and native Linux source ports (GZDoom, Ship of Harkinian, OpenGOAL, OpenLara, RSDKv5).
- **50,382-Title MAME/FBNeo Arcade Database**: Built-in `arcade_database.json` short-name resolver with console short-code collision guards so `mslug.zip` or `sf2.zip` display clean full game titles automatically.
- **Automatic Multi-Drive ROM Discovery**: Scans user-configured folders, `~/Games/ROMs`, and mounted external/secondary drives under `/mnt`, `/media`, and `/run/media/$USER`.
- **Smart Process Management**: Descendant-PID-aware clean termination and automatic first-run config helpers (e.g., `xemu.toml`, DuckStation `ConfirmPowerOff = false`, PCSX2 Wayland-safe renderer, Saturn `yabause` HLE fallback).

### 3. Vanilla-System Readiness, Proton, Drivers & Console BIOS Doctor (`--doctor`)
- **67 Automated Checks Across 7 Categories**:
  1. **Core Utilities**: archive tools (`unzip`, `7z`, `tar`), `curl`, FUSE2, `rsync`, `poppler`, Python 3 + `uv`.
  2. **Graphics & Audio**: Display session (Wayland/X11/Xwayland), OpenGL/Vulkan ICDs, 32-bit multilib libraries, PipeWire/PulseAudio.
  3. **Steam, Proton & PC Stores**: Steam, Proton/GE-Proton, Wine, DXVK/VKD3D, Gamescope, Lutris, Heroic.
  4. **Controllers & Input**: Kernel drivers (`xpad`, `hid_playstation`, `hid_nintendo`), `udev` rules, `/dev/uinput`, SDL2/SDL3, Bluetooth stack.
  5. **Emulators & Libretro Cores**: Detects installed standalone emulators and Libretro `.so` cores with 1-click installs.
  6. **Performance & Space Tools**: GameMode, MangoHud, `chdman`, `dolphin-tool`, compression helpers.
  7. **Console BIOS & Firmware (20 Targets)**: MD5 verification, local `[BIOS]` archive scan/import, filename case-healing, cross-emulator BIOS syncing, official/open-source direct downloads (Sony PS3 `PS3UPDAT.PUP`, Libretro `blueMSX`, `PPSSPP`, `Dolphin`, `ScummVM`, `FBNeo`, Saturn `yabause` HLE), user-supplied backup URL import, and portable verified `.tar.gz` BIOS bundle export.
- **Cross-Distro Script Export**: Generates ready-to-run native install scripts for Arch/EndeavourOS/Manjaro/CachyOS (`pacman`), Debian/Ubuntu/Mint/Pop!_OS (`apt`), Fedora (`dnf`), and openSUSE (`zypper`).

### 4. Built-In Power-User Studios (14 Integrated Tools)
- **39-Tab Options Center**: Granular control over themes, fonts, grid density, audio, hotkeys, emulators, folders, privacy, and performance.
- **Visual 17-Button Gamepad Studio**: Interactive Xbox 360/XInput controller tester, profile manager, and Libretro `.rmp` remap exporter.
- **In-Game Quick Access Menu (`Shift+Tab`)**: Save/load state slot selector (0–9), fast-forward, screenshot, pause/resume, and clean exit overlay.
- **3D Page-Flip Strategy Guides & User Manuals**: Read walkthroughs, PDF manuals, and personal game notes inside an animated 3D book interface.
- **Cover Art Studio & Batch Media Scraper**: Drag-and-drop art uploader, canvas editor, Wikipedia/online artwork lookup, and cancellable batch scraping.
- **CRT Shaders & Visual FX Studio**: Preview and apply RetroArch Slang CRT/scanline/bloom shader presets with one click.
- **Live Theme Studio**: Customize color palettes and UI surfaces with instant live preview and persistence.
- **FPS & Hardware Tuning Lab**: Per-game and per-core performance profiles (resolution scale, run-ahead, frame pacing, VSync, threading).
- **Web Audio Chiptune Jukebox & SFX Soundboard**: Built-in synthesized UI audio feedback presets and retro chiptune player.
- **Save Backups & Multi-Device Cloud Sync**: Timestamped `.tar.gz` save archives, safe restore, and `rsync` multi-device save synchronization.
- **Save Memory Hex Inspector**: Browse and patch `.srm`/save bytes safely with automatic `.bak` backup creation and save-root confinement.
- **Online Cheats Manager (`.cht`)**: Search, edit, and merge RetroArch cheat files directly into your cheat library.
- **1-Click ROM Space Saver (CHD / RVZ)**: Scan uncompressed disc images and batch-convert to lossless space-saving `.chd` / `.rvz` with live progress.
- **Steam / Steam Deck Hub, Netplay, RetroAchievements & Discord RPC**: Export non-Steam shortcuts to VDF/Deck Grid, browse Netplay lobbies, scan RetroAchievements, launch voice chat apps, and broadcast rich presence via zero-dependency Unix sockets.

### 5. Security & Optional Plugin Architecture
- **Hardened Electron Host**: `nodeIntegration: false`, `contextIsolation: true`, `webSecurity: true`, external navigation lock, strict `Set`-allowlisted `preload.js` IPC bridge with dual-side V8 Promise GC pinning, full DOM XSS sanitization (`escapeHtml`, `escapeJsAttr`, `safeImgSrc`), symlink-safe save-root confinement, SSRF private/loopback/metadata IP blocking, and zero `{ shell: true }` process spawns.
- **Bring-Your-Own-Games Core + Optional Plugins**: Zero copyrighted ROMs, keys, or commercial ROM-archive identifiers ship in this repository. Optional user-installed plugins placed under `${XDG_CONFIG_HOME:-$HOME/.config}/launchbox-linux/plugins/<plugin-id>/plugin.json` are discovered securely (with `realpath` path-traversal blocking) to extend both catalog search (`"search"`) and automated console BIOS discovery (`"bios-finder"`).

---

## Visual Tour

<p align="center">
  <img src="./docs/images/03-system-bios-doctor.png" alt="System & BIOS Doctor" width="49%" />
  <img src="./docs/images/04-emulators-cores-manager.png" alt="Emulators & Libretro Cores Manager" width="49%" />
</p>
<p align="center"><em>System, Driver, Proton &amp; BIOS Doctor (67 checks) · Platforms &amp; Libretro Cores Manager</em></p>

<p align="center">
  <img src="./docs/images/05-gamepad-studio.png" alt="Visual 17-Button Gamepad Studio" width="49%" />
  <img src="./docs/images/06-options-39-tabs.png" alt="39-Tab Options Center" width="49%" />
</p>
<p align="center"><em>17-Button Visual Gamepad Studio · 39-Tab Options Center</em></p>

<p align="center">
  <img src="./docs/images/07-shader-studio.png" alt="CRT Shaders & Visual FX Studio" width="49%" />
  <img src="./docs/images/09-strategy-guide-3d.png" alt="3D Strategy Guide Reader" width="49%" />
</p>
<p align="center"><em>CRT Shaders &amp; Visual FX Studio · 3D Strategy Guide Book Reader</em></p>

👉 **Read the full step-by-step guide with all 12 screenshots:** **[Illustrated User Manual (`docs/USER_MANUAL.md`)](./docs/USER_MANUAL.md)**

---

## Quick Start

```bash
git clone https://github.com/Deathbringer74/linux-game-launcher.git
cd linux-game-launcher
npm install

# Audit a vanilla Linux system for missing software, drivers, Proton & BIOS targets
./launch-linux-game-launcher.sh --doctor
# Or automatically fetch official/open-source assets & scan local [BIOS] archives:
./launch-linux-game-launcher.sh --provision-bios

# Launch Desktop Mode
./launch-linux-game-launcher.sh

# Launch 10-Foot Couch Mode
./launch-linux-game-launcher.sh --couch-mode

# Build standalone native Linux binary
npm run build:native
./linux-game-launcher

# Optional: install desktop menu entry & scalable SVG icon
./install-desktop-entry.sh
```

---

## Native Linux Packaging

Pre-built release packages are published under [**GitHub Releases**](https://github.com/Deathbringer74/linux-game-launcher/releases), or you can build all formats locally into `dist/packages/`:

```bash
# Build all three: Universal .AppImage, Debian/Ubuntu .deb, and Portable .tar.gz
npm run package:linux

# Or build an individual target
npm run package:appimage
npm run package:deb
npm run package:tarball
```

Distro packaging manifests are included under [`packaging/`](./packaging):
- **Arch / EndeavourOS / Manjaro / CachyOS**: `packaging/arch/PKGBUILD` (`makepkg -si`)
- **Fedora / RHEL / openSUSE**: `packaging/rpm/linux-game-launcher.spec` (`rpmbuild`)
- **Flatpak / Steam Deck Discover**: `packaging/flatpak/io.github.Deathbringer74.LinuxGameLauncher.yml`

---

## Documentation

| Guide | Description |
| --- | --- |
| [**Illustrated User Manual**](./docs/USER_MANUAL.md) | 15-chapter step-by-step manual with real screenshots for every major feature |
| [**Architecture Overview**](./docs/ARCHITECTURE_OVERVIEW.md) | Internal engineering architecture, security model, plugin spec & test coverage |
| [**Research Corpus**](./docs/research) | 50+ technical reference documents covering emulators, shaders, netplay & audio DSP |
| [**Legacy Setup Manual**](./docs/COMPREHENSIVE_SETUP_MANUAL.md) | Historical Arch Linux / LaunchBox Wine bridge reference |

---

## Testing

```bash
# Run the 5-tier E2E & security regression suite
npm test

# Run CI portable subset (Tier 3 integration + Tier 5 security)
npm run test:ci

# Run System & BIOS Doctor + Packaging suite
node tests/test_system_doctor_and_packaging.js

# Run Optional Plugin Architecture & Compliance suite
node tests/test_plugin_architecture_and_compliance.js
```

---

## License

MIT — see [LICENSE](./LICENSE). Users are responsible for supplying their own legally owned game backups and system firmware/BIOS files.
