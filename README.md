# Linux Game Launcher v1.0

A standalone, high-performance native Linux game launcher and 10-foot **Couch Mode** frontend for RetroArch/Libretro cores, standalone emulators, and native Linux games — zero Wine required.

## Highlights

- **Desktop Mode & 10-Foot Couch Mode (`--couch-mode` / `F12`)**:
  - **Desktop Mode**: Responsive Grid (with multi-line wrapped titles on resize), Cover Wall, and Detailed List views, categorized command bar, A–Z Scrubber, Multi-Region filter, and smart 1G1R duplicate merging.
  - **Couch Mode**: Fullscreen 10-foot controller UI featuring a curved 3D Wheel, 3D CoverFlow, dynamic fanart cross-fading, and full HTML5 Gamepad API navigation.
- **105+ Supported Platforms (197 Catalog Entries)**:
  - RetroArch/Libretro cores plus native standalone routing for PCSX2, DuckStation, Dolphin, RPCS3, xemu, xenia-canary, Ryujinx, Cemu, Vita3K, MAME/FBNeo, ScummVM, Waydroid/scrcpy, and native Linux source ports.
  - Built-in **50,382-title MAME/FBNeo arcade resolver** (`arcade_database.json`) with console short-code collision guards.
- **Optional Plugin Architecture (`~/.config/launchbox-linux/plugins/`)**:
  - Core launcher ships strictly for **bring-your-own-games (BYO)** local ROM management, artwork scraping, and emulator launching — zero commercial ROM site links or archive vault IDs are bundled.
  - Extensible plugin loader automatically discovers optional plugins placed under `${XDG_CONFIG_HOME:-$HOME/.config}/launchbox-linux/plugins/<plugin-id>/plugin.json` (with realpath traversal protection). Optional search plugins dynamically unlock external catalog search controls and provider filters on startup.
- **Advanced Built-In Studios**:
  - 39-tab Options Center, 17-button Xbox 360/XInput Visual Gamepad Studio (with Libretro `.rmp` remap export), In-Game Quick Access Menu (`Shift+Tab`), 3D Strategy Guide & User Manual reader, CRT Shaders & Visual FX Studio, Theme Studio, Web Audio Chiptune Jukebox & SFX Soundboard, Cloud & Multi-Device Save Sync, Save Memory Hex Inspector (`.bak`-safe byte patching), Online Cheats Manager (`.cht`), Netplay Lobby Browser, CHD/RVZ Space Saver, Steam/Deck VDF Exporter, and Discord Rich Presence (zero-dependency Unix socket).
- **Vanilla-System Readiness, Drivers & Console BIOS Doctor (`--doctor`)**:
  - Audits **67 checks across 7 categories**: core archive/FUSE2 utilities, graphics/Vulkan/32-bit multilib/PipeWire, **Steam/Proton/GE-Proton/Wine/Gamescope/PC Stores**, **controller kernel drivers/`udev`/SDL/Bluetooth**, RetroArch & standalone emulators, compression/GameMode/MangoHud tools, and **20 console BIOS & official firmware targets**.
  - Supports 1-click downloads for official/open-source firmware & system assets (Sony PS3 `PS3UPDAT.PUP`, Libretro `blueMSX`, `PPSSPP`, `Dolphin`, `ScummVM`, `FBNeo`, Saturn `yabause` HLE fallback), MD5-verified local `[BIOS]` archive scanning, user-supplied backup URL import, cross-emulator BIOS syncing, and portable verified BIOS bundle export (`.tar.gz`).
- **Hardened Electron Security Architecture**:
  - `nodeIntegration: false`, `contextIsolation: true`, `webSecurity: true`, external navigation lock, strict `Set`-allowlisted `preload.js` bridge with dual-side V8 cross-world Promise GC pinning, full DOM XSS sanitization (`escapeHtml`, `escapeJsAttr`, `safeImgSrc`), symlink-safe save-root confinement, SSRF private/loopback IP blocking, and zero `{ shell: true }` process spawns.

## Quick Start

```bash
git clone https://github.com/Deathbringer74/linux-game-launcher.git
cd linux-game-launcher
npm install

# Check a vanilla Linux system for missing software, drivers, Proton, & BIOS files
./launch-linux-game-launcher.sh --doctor
# Or automatically fetch official assets & scan local [BIOS] archives:
./launch-linux-game-launcher.sh --provision-bios

# Launch Desktop Mode
./launch-linux-game-launcher.sh

# Launch 10-Foot Couch Mode
./launch-linux-game-launcher.sh --couch-mode

# Build standalone native Linux package
npm run build:native
./linux-game-launcher

# Optional: install desktop menu shortcuts & scalable SVG icon
./install-desktop-entry.sh
```

## Native Linux Packaging

Build real distributable packages into `dist/packages/` (beyond just a shell script):

```bash
# Build all three: Universal .AppImage, Debian/Ubuntu .deb, and Portable .tar.gz
npm run package:linux

# Or build an individual target
npm run package:appimage
npm run package:deb
npm run package:tarball
```

Distro packaging manifests are also included under [`packaging/`](./packaging):
- **Arch / EndeavourOS / Manjaro / CachyOS**: `packaging/arch/PKGBUILD` (`makepkg -si`)
- **Fedora / RHEL / openSUSE**: `packaging/rpm/linux-game-launcher.spec` (`rpmbuild`)
- **Flatpak / Steam Deck Discover**: `packaging/flatpak/io.github.Deathbringer74.LinuxGameLauncher.yml`

## Testing

```bash
# Run the 5-tier E2E & security regression suite (185 tests)
npm test

# Run the System & BIOS Doctor + Packaging verification suite
node tests/test_system_doctor_and_packaging.js

# Run standalone adversarial hardening suites
node tests/test_tier5_adversarial_m6_1.js
node tests/test_tier5_adversarial_m6_2.js
```

## License

MIT — see [LICENSE](./LICENSE). Users are responsible for supplying their own legally owned game backups and system firmware/BIOS files.
