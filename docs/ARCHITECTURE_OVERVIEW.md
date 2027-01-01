# Linux Game Launcher v1.0 — Architecture & Development Knowledge Base

## 1. Project Overview & Objective
**Linux Game Launcher** is a standalone, high-performance native Linux game launcher and frontend designed to execute retro and modern games via direct native Linux execution. It serves as a native, ultra-responsive replacement for LaunchBox / Couch Mode on Linux (Arch Linux).

- **Primary Executable**: `./linux-game-launcher` (or `./launch-linux-game-launcher.sh`)
- **Supported Library Scope**: 105+ supported gaming platforms (197 catalog entries) indexed locally in `~/.config/launchbox-linux/library.json`.
- **Supported Systems**: All systems from standard LaunchBox/RetroArch configurations including Microsoft Xbox (`xemu`), Microsoft Xbox 360 & Microsoft Xbox Live Arcade (`xenia-canary`), PS4 (`shadPS4`), PS3 (`RPCS3`), PS2 (`PCSX2`), PS1 (`DuckStation`), PSP (`PPSSPP`), PS Vita (`Vita3K`), Switch (`Ryujinx`), Wii U (`Cemu`), GameCube & Wii (`Dolphin`), 3DS (`Citra`/`Lime3DS`), Google Android (`Waydroid`/`scrcpy`), Arcade (`FBNeo`/`MAME`/Model 3/Hypseus), Sharp X68000, Visual Pinball X (`VPinballX`), Native Linux Source Ports (`GZDoom`, `vkQuake`, `OpenMW`, `Ship of Harkinian`, `OpenGOAL`), and full vintage computing ecosystems (Amiga, C64, MSX, ZX Spectrum, Acorn Archimedes, BBC Micro, TI-84+, Palm OS, DOS).

---

## 2. Core Architecture & Technology Stack

### A. Frontend Layer (`index.html`)
- **Single-File Architecture**: Self-contained HTML5, Tailwind CSS, Vanilla JavaScript.
- **Dual Display Modes**:
  1. **Desktop Mode**:
     - Sub-views: **Grid View** (responsive box art cards), **Wall View** (dense poster wall), **List View** (tabular metadata).
     - Fast Pagination: 60 games/page to maintain 60+ FPS rendering across 16,000+ entries.
     - Search & Filters: Real-time keyword search (title, developer, genre), platform filter sidebar, favorites, and play counters.
     - Interactive Game Details Sidebar: Cover art preview, Play button, metadata, ROM path, and AI Box Art Studio trigger.
  2. **Couch Mode (10-Foot UI)**:
     - Sub-views: **3D Wheel View** (curved vertical carousel) and **CoverFlow View** (3D stage with reflection).
     - Full Controller / Keyboard navigation (Gamepad API polling with directional D-Pad/analog, A=Launch, B=Back, X=Favorite, Y=Fullscreen toggle).
     - Dynamic background fanart cross-fading.
- **Web Audio SFX Engine**: Synthesized real-time retro sound effects (navigation blips, select chimes, launch whoosh, star sounds) with zero external audio assets.

### B. Host, Security Bridge & Subprocess Layer (`main.js` & `preload.js`)
- **Hardened Electron Host Process (`main.js`)**: Runs `BrowserWindow` with `nodeIntegration: false`, `contextIsolation: true`, and `webSecurity: true`, backed by `will-navigate` and `setWindowOpenHandler` external navigation locks, SSRF private/loopback IP guards, symlink/root path confinement (`resolveAndValidateSaveFilePath`), and zero `{ shell: true }` process spawns.
- **Context-Isolated Preload Bridge (`preload.js`)**: Exposes `window.electronAPI` via `contextBridge.exposeInMainWorld` with explicit `Set` allowlists (`103` `invoke`, `4` `send`, `14` event channels), stripping raw `IpcRendererEvent` objects and pinning in-flight cross-world promises (`activePreloadInvocations` & `activeRendererInvocations`) against V8 garbage collection.
- **Direct Native Emulator Spawning**: Uses Node.js `child_process.spawn` (`shell: false`) to directly launch native Linux binaries:
  - **RetroArch** (`/usr/bin/retroarch`): Dispatches core (`-L /usr/lib/libretro/<core>.so`) and windowed/fullscreen flags (`-f` vs `--windowed`).
  - **PCSX2** (`/usr/bin/pcsx2-qt`): `-batch -fullscreen` vs `-batch`.
  - **DuckStation** (`/usr/bin/duckstation-qt`): `-batch -fullscreen` vs `-batch`.
  - **Dolphin** (`/usr/bin/dolphin-emu`): `-b -e <rom>`.
  - **RPCS3** (`/usr/bin/rpcs3`): `--no-gui <rom>`.
  - **MAME** (`/usr/bin/mame`): `-nowindow` vs `-window`.
  - **xemu** (`~/.local/bin/xemu` / `~/Applications/xemu.AppImage`): `-dvd_path <rom>` with `-full-screen` (fullscreen) vs windowed; auto-provisions `xemu.toml`.
  - **xenia-canary** (`~/.local/bin/xenia-canary` / `~/Applications/xenia-canary.AppImage`): `--fullscreen <rom>` (fullscreen) vs `<rom>`.
- **Live HUD & Process Lifecycle**: Displays an animated floating stopwatch during gameplay, captures stdout/stderr, restores launcher focus on game exit, and increments play counters.

---

## 3. Key Systems & Why They Were Built

### A. Universal Game Title Normalization (All 34 Platforms)
- **Problem**: Raw XML and ROM filenames often contain ugly dump tags (e.g. `[!]`, `[b1]`, `(USA) (Proto)`), inverted articles (`Legend of Zelda, The`), file extensions (`.zip`, `.7z`), or generic placeholder titles (`Atari - 2600`).
- **Solution (`normalizeGameTitle`)**:
  - Automatically reverses inverted articles: `Texas Chainsaw Massacre, The` -> `The Texas Chainsaw Massacre`.
  - Strips dump codes, bracket tags, and regional parentheses for clean display.
  - Formats `snake_case` underscores to Title Case spaces.
  - Automatically persisted across all 16,646 games in `library.json`.

### B. Arcade / MAME 50,000+ ROM Database Engine
- **Problem**: Arcade ROMs use cryptic 8-character zip names (`tmnt.zip`, `20pacgalr0.zip`, `3countba.zip`, `sf2ce.zip`).
- **Solution (`initMameDatabase`, `resolveArcadeRom`)**:
  - Pre-loads all 50,369 MAME canonical definitions into memory on startup.
  - Strips revision and clone suffixes to resolve parent sets (`20pacgalr0` -> `Ms. Pac-Man/Galaga - 20th Anniversary Class of 1981 Reunion`, `3countba` -> `3 Count Bout / Fire Suplex`).
  - Shows real arcade names everywhere in the UI and adds an `Arcade ROM: <name>.zip` badge in the details sidebar.

### C. Multi-Tier Cover Art Studio & Local Image Upload
- **Problem**: Missing artwork, offline games, or users wanting to supply their own custom high-resolution box art scans and screenshots.
- **Solution**:
  1. **Tier 1 (Libretro Thumbnails CDN + Wikipedia)**: Queries the official high-resolution Libretro GitHub repository for authentic retail box art and title screens with fuzzy title variation matching. Zero API keys, zero rate limits.
  2. **Tier 2 (Generative AI Box Art Studio)**: Automatically constructs fine-tuned prompts based on the resolved game title, platform, and selected style preset (90s Retail Box, Anime, 3D CGI, Comic, Cyberpunk, 16-Bit Pixel Art). Implements candidate model rotation and error recovery.
  3. **Tier 3 (Procedural Canvas Engine — 100% Offline)**: Procedurally synthesizes high-res 3D retail box art on an HTML5 canvas with platform headers, typography, and rating stars. Saves output directly to `~/.config/launchbox-linux/art/` as a permanent PNG.
  4. **Tier 4 (Native Local File Upload & Drag-and-Drop)**: Allows users to click "Upload Local Picture" or drop any `.png`, `.jpg`, `.jpeg`, `.webp`, or `.bmp` file directly onto the cover art panel. Automatically copies and indexes the file to `~/.config/launchbox-linux/art/` with instant live preview.

### D. Direct In-App Game Search & Verified Downloader Engine
- **Problem**: Users previously had to manually search the web, download archives, extract ROMs with terminal commands, move them into platform directories, and scrape cover art manually.
- **Solution (`searchRemoteGames`, `downloadFileStreaming`, `download-remote-game`)**:
  - Direct integration with verified digital preservation vaults (Internet Archive No-Intro / Redump / RetroAchievements collections).
  - Fast memory & disk caching (`~/.config/launchbox-linux/ia_cache/`) with sub-millisecond keyword matching.
  - Multi-platform quick search pills (NES, SNES, N64, GBA, NDS, Genesis, PS1, PS2, PSP, Arcade, DOS, etc.).
  - Real-time HTTP chunk streaming with progress bars, live transfer speed (`MB/s`), and abort controllers.
  - Automatic extraction (`unzip` / `7z`) into `~/Games/ROMs/<Platform>/`, title normalization, Libretro CDN artwork scraping, and immediate addition to `library.json` with an instant `▶️ Play Now` launch button.

### E. Native Emulator Health Audit & 1-Click Zero-Sudo Auto-Installer
- **Problem**: Missing Libretro cores or standalone emulators resulted in silent launch failures or confused users on what engine was needed.
- **Solution (`checkEmulatorForPlatform`, `installLibretroCoreHelper`, `PLATFORM_EMULATOR_CATALOG`)**:
  - Real-time audit of all 34 platforms checking both user-space (`~/.config/retroarch/cores/`) and system paths (`/usr/lib/libretro/`, `/usr/bin/`).
  - Pre-flight launch guard: intercept missing emulators and present a 1-Click modal.
  - 1-Click zero-sudo core downloader fetching directly from Libretro Nightly Buildbot (`https://buildbot.libretro.com/nightly/linux/x86_64/latest/<core>.so.zip`), unzipping straight into user cores, and automatically launching the game upon finish.
  - "1-Click Install All Missing Cores" batch installer in the Emulator Hub.

### F. Steam Integration & Steam Deck Non-Steam Shortcut Exporter
- **Problem**: Users want to import their local Steam library with official CDN media and export non-Steam retro games into Steam Big Picture & Steam Deck without manually configuring shortcuts.
- **Solution (`scanInstalledSteamGames`, `importSteamGames`, `writeBinaryVdfShortcuts`)**:
  - Automatically parses Steam `libraryfolders.vdf` and `appmanifest_*.acf` across standard and Flatpak paths.
  - Downloads official Steam CDN posters (`library_600x900.jpg`), headers (`header.jpg`), and hero backgrounds (`library_hero.jpg`).
  - Reads and writes Valve's binary `shortcuts.vdf` with CRC32 AppID generation.
  - 1-Click "Add Linux Game Launcher (Couch Mode)" to Steam.
  - Exports individual retro games or whole platforms with custom vertical posters and heroes in `userdata/<user_id>/config/grid/`.

### G. Emulator Performance, Refresh Rate & FPS Tuning Lab
- **Problem**: Older games (Atari 2600/7800/5200, Arcade boards, DOS, PAL 50Hz consoles) run too fast or suffer micro-stutter when forced to 60 FPS on modern displays.
- **Solution (`PERFORMANCE_PROFILES_DATABASE`, `applyPerformanceProfile`, `researchEmulatorSettings`)**:
  - Hardware clock timing calibration for all 39 platforms.
  - Slaves CPU stepping to audio Dynamic Rate Control (`audio_sync = "true"`), Stella TIA auto-framerate (`stella_framerate = "auto"`), and 1-frame run-ahead for zero-latency Atari 2600.
  - Dynamic clock matching for Arcade quartz oscillators (Midway 53.20 Hz, CPS-2 59.58 Hz, Neo Geo 59.18 Hz).
  - DOSBox cycle limiting presets (3,000 for XT, 12,000 for 386, 25,000 for 486, Max for Pentium).
  - 1-Click Profile Applier writing `.opt` and `.cfg` config files directly into `~/.config/retroarch/config/<Core>/`.
  - In-app Deep Research Lab for looking up hardware formulas and auto-generating solutions.

### H. Save States & Cloud Saves Manager
- **Problem**: Save files and memory cards are fragmented across different emulator directories.
- **Solution (`create-saves-backup`, `restore-saves-backup`)**:
  - 1-Click compressed snapshot archiving of RetroArch `.srm` battery saves, savestates, PCSX2 memory cards, and Dolphin GC data to `~/.config/launchbox-linux/backups/`.
  - Full restore functionality with timestamped archive history.

### I. Game User Manuals & 3D Realistic Strategy Guide Books Engine
- **Problem**: Players need quick access to official instruction manuals and detailed walkthrough guides without leaving the 10-foot Couch or Desktop interface.
- **Solution (`getGameManual`, `getGameWalkthrough`, `modal-strategy-book`)**:
  - Automatically locates local instruction manual PDFs in `~/.config/launchbox-linux/manuals/` and LaunchBox directories, or generates authentic digital instruction booklets.
  - Curates and algorithmically synthesizes rich multi-chapter Strategy Guide Books (tactical walkthroughs, controller execution physics, enemy counter charts, boss dossiers, and secret codes).
  - Implements realistic CSS 3D page-turning animations (`perspective: 2200px`, `rotateY(-180deg)`), two-page open hardcover spread, and procedural Web Audio paper-turn sound effects.
  - Supports keyboard (`←` / `→`), gamepad (`LB` / `RB` / `Y`), chapter jumping, and personal notes persistence.

### J. Deep Wikipedia & Wikimedia Commons Arcade Art Scraper Engine
- **Problem**: Obscure and classic coin-op arcade titles often lack standardized box art on gaming CDNs, but possess rich photographic archives of original cabinet marquees, side art, and promotional flyers on Wikipedia and Wikimedia Commons.
- **Solution (`searchWikipediaGameArt`, `search-wikipedia-art`, `download-and-cache-art`)**:
  - MediaWiki REST API & Infobox metadata scraper pulling high-resolution original artwork (`originalimage`).
  - Deep Wikimedia Commons image search for authentic arcade flyer scans and cabinet photos.
  - Automatic ROM code translation (`sf2` $\to$ `Street Fighter II`, `dkong` $\to$ `Donkey Kong`) before querying.
  - Interactive candidate gallery in the Art Studio modal with 1-click apply and auto-downloader fallback.

---

## 4. Advanced Subsystems & Feature Implementations (Session 2026-09-11)

### A. Full-Spectrum 65+ Gaming Platform Architecture
- **Complete System Support**: Over 65+ supported platforms across modern 3D consoles (Switch, Wii U, PS Vita, Xbox, Xbox 360, PS3, PS2, GC, Wii, 3DS), vintage consoles (SuperGrafx, Neo Geo Pocket/Color/CD, Jaguar/CD, Atari 800, Amiga CD32, CD-i, Odyssey 2, Vectrex, Channel F, Virtual Boy), microcomputers (MS-DOS, C64, Amiga, VIC-20, C128, Plus/4, Amstrad CPC, CoCo/Dragon 32, Apple II, FM Towns, PC-98, PC-88, X68000, ZX Spectrum, MSX), arcade architectures (Naomi, Model 3, CPS1/2/3, Hypseus Laserdisc, Neo Geo), and fantasy/scripting engines (PICO-8, TIC-80, Solarus, EasyRPG, ScummVM, Flash/Ruffle, Uzebox).
- **Subprocess Dispatcher**: Dedicated native standalone argument constructors for Ryujinx, Cemu, Vita3K, xemu, Xenia, Supermodel, Hypseus Singe, ScummVM, Solarus, and Ruffle alongside universal Libretro RetroArch core routing.
- **Archive Ingestion**: Direct 1-click integration with verified Internet Archive repositories for every platform in `IA_PLATFORM_CONFIG`.

### B. Gamer Voice Chat Hub & Discord Rich Presence Engine
- **Voice Platform Detection**: Scans native system paths, Flatpak registries, and running processes for Discord, Vesktop, Mumble, TeamSpeak 3/5, WebCord, and Steam Voice.
- **1-Click Installation & Setup**: Real-time streaming terminal log installer supporting Arch `pacman`, `yay`, and `flatpak`.
- **Zero-Dependency Discord RPC**: Native Unix domain socket client (`$XDG_RUNTIME_DIR/discord-ipc-0` and `/tmp/discord-ipc-0`) broadcasting active game title, platform, box art, and playtime.
- **Web Audio Mic Check**: Dynamic canvas oscilloscope, Decibel VU meter, and zero-latency audio monitor.

### C. Online Cheats Engine & Save Game Hex Inspector
- **Libretro Online Cheats Downloader**: Master online `.cht` repository query with toggle switches and 1-click export to `~/.config/retroarch/cheats/<Platform>/<Title>.cht`.
- **Save Game Hex Inspector & Patcher**: Real-time 16-byte hex dump and ASCII viewer for `.srm` and `.state` save files with offset search, live byte patching, and automated timestamped `.bak` backups.

### D. In-Game Quick Access Menu (QAM), Video Snaps & CRT Shaders
- **In-Game QAM Overlay**: Hotkey listener (`Shift+Tab` / Gamepad Guide), live HUD telemetry, 1-click multi-disc swapper, 10 savestate memory slots (0–9), fast-forward speed toggle, and graceful exit.
- **Video Snaps Player**: Automated video trailer scanner and responsive HTML5 preview player.
- **CRT Shader Studio**: Live `<canvas>` CRT curvature, scanline beam dynamics, RGB aperture grille mask, bloom, and VHS noise with direct `.cfg` export.

### E. Gamepad Lab, Netplay Lobby & Storage Tools
- **Visual Gamepad Studio**: Real-time stick deflection crosshairs ($X, Y$), trigger pressure bars, radial deadzone sliders, and vibration pulse tester.
- **Dual-Mode Per-Game Controller Configuration**: Individual remap profiles in `~/.config/launchbox-linux/controllers/<gameId>.json` and auto-generated RetroArch `.rmp` files.
- **Netplay Room Matchmaker**: Live browser connected to `lobbies.libretro.com` with ping indicators, player badges, 1-click join, and room hosting.
- **ROM Space Saver (CHD/RVZ)**: Automated disc image compressor with estimated 40%–70% disk savings.
- **Arcade High Score Podium**: Hall of Fame scoreboard with player initials, point ranking, and speedrun splits.
- **Chiptune Jukebox & Soundboard**: Procedural Web Audio API synthesizer emulating Ricoh 2A03, Yamaha YM2612, and Sony SPC700 chips with 60 FPS FFT spectrum visualizer.

### F. Verified Preservation Downloader & "Game Requests" Batch Engine
- **Direct Preservation Downloader**: Streams anonymous, unauthenticated game disc images and ROMs across 197 catalog configurations from verified preservation collections (Archive.org No-Intro and Redump sets).
- **Persistent Interruption Resumption**: Survives socket drops and app crashes via `~/.config/launchbox-linux/downloads_ledger.json` and HTTP Range byte offset resume (`Range: bytes=${existingBytes}-`).
- **"Game Requests" Automated Batch Ingestion Engine**:
  - Ingests arbitrary user wishlists, Wikipedia tables, or external files (`.txt`, `.pdf`, `.csv`, `.json`, `.md`).
  - Automated PDF text and title extraction via `pdftotext` with footnote/rank stripping.
  - 1-Click presets: Top 127 PS1 Bestsellers (`RESEARCH/playstation_bestsellers_list.txt`) and Sample 5-Game Batch.
  - Multi-threaded batch matching against remote collections with regional priority resolution and local library cross-referencing.
  - Interactive queue dashboard with multi-select checkboxes, batch progress telemetry, automated background archive extraction (`7z`/`unzip`), retail artwork scraping, and JSON report export for academic verification.

### G. Categorized Top Bar, Multi-Region Filtering, 1G1R Deduplication & PS2/PS1 BIOS Auto-Configuration
- **Zero-Scroll Categorized Top Action Bar (`Tier 2` in `index.html`)**:
  - Organizes all 27 launcher tools into 4 clean dropdown menus (`Download & Import`, `Emulation & Controls`, `Media & Guides`, `Saves, Online & Tools`) plus a direct `+ Get Games` CTA.
- **Multi-Select Region Filter (`#dropdown-bar-regions`)**:
  - Interactive multi-region selector (`USA`, `World`, `Europe`, `Japan`, `Asia`, `Brazil / LatAm`, `Australia`) with live game counts per region, `USA + World` / `All Regions` presets, and per-region `Only` quick-select.
- **1G1R (`Hide Duplicates`) Engine & "Versions & Regions on Disk" Switcher**:
  - Collapses regional/revision/clone duplicates into a single card per title prioritized by active region selection (`deduplicateGameList()`), with fine-grained toggles to hide Prototypes/Betas, Anthology Reissues, and Alternate/Clone sets.
  - Displays a `2v`/`3v` version count badge on cards and an interactive **Versions & Regions on Disk** switcher inside the right-hand Game Details Sidebar (`renderGameDetails()`).
- **Automated Library Sanitizer & MAME Short-Code Guard (`sanitizeAndEnrichLibrary()` in `main.js`)**:
  - Prevents single-word non-arcade console games (`Stampede`, `StarMaster`, `Stargunner`, `Stronghold`, `Lasercade`, `Astroblast`, `Alien`, `Ghostbusters`, `Zoop`, `Zool`) from colliding with 2–5 letter MAME short codes (`st`, `laser`, `zoo`), strips whole-system `.7z` packs and redundant `.bin` tracks, and enriches every entry with `regions`, `primaryRegion`, and `variantTag`.
- **"Couch Mode" Controller UI**:
  - User-facing 10-foot controller UI renamed from `"Couch Mode"` to **`"Couch Mode"`** (`--couch-mode`), accompanied by an A–Z Quick Jump Scrubber (`#alphabet-scrubber`), Left Sidebar Platform Search (`#platform-search-input`), and Card Density toggles (`Compact` / `Standard` / `Large`).
- **Multi-Region PS2 & PS1 BIOS Suite & `ensurePcsx2Configured()`**:
  - Pre-installed and MD5-verified 6 regional PS2 BIOS images (`SCPH-39001` USA, `SCPH-70012` USA Slim, `SCPH-39004` / `SCPH-70004` Europe, `SCPH-30000` / `SCPH-77000` Japan) in `~/.config/PCSX2/bios/` and `~/.config/retroarch/system/pcsx2/bios/`, plus PS1 BIOS (`scph5500.bin`, `scph5501.bin`, `scph5502.bin`) in `~/.config/retroarch/system/` and `~/.local/share/duckstation/bios/`.
  - `ensurePcsx2Configured()` in `main.js` automatically enforces `SetupWizardIncomplete = false`, `ConfirmShutdown = false`, `BIOS = SCPH-39001_BIOS_V7_USA_160.BIN`, and dual `SDL-0` gamepad + `Keyboard` bindings on `[Pad1]` in `~/.config/PCSX2/inis/PCSX2.ini`.

### H. Microsoft Xbox Family Integration (Xbox, Xbox 360, Xbox Live Arcade)
- **Three First-Class Platforms**:
  - `Microsoft Xbox`: Original Xbox emulation via `xemu` AppImage.
  - `Microsoft Xbox 360`: Xbox 360 emulation via `xenia-canary` AppImage.
  - `Microsoft Xbox Live Arcade`: XBLA digital releases via `xenia-canary` AppImage.
- **Permanent Left Sidebar Visibility**:
  - All three platforms render in `#platform-list` permanently with dynamic badge counts even with 0 installed local games.
  - Selecting an empty Xbox platform presents a direct 1-click CTA button opening the "Get Games" downloader pre-filtered (`openDownloaderForPlatform`).
- **Emulator Binaries & Pre-Flight Readiness**:
  - `xemu.AppImage` (v0.8.138) installed in `~/Applications/xemu.AppImage` and symlinked to `~/.local/bin/xemu`.
  - `xenia-canary.AppImage` installed in `~/Applications/xenia-canary.AppImage` and symlinked to `~/.local/bin/xenia-canary`.
  - Both executables require zero root/sudo access and report `isReady: true` in `checkEmulatorForPlatform()`.
  - Launch arguments: `xemu -dvd_path <rom>` (passing `-full-screen` when fullscreen is selected) and `xenia-canary <rom>` (passing `--fullscreen` when fullscreen is selected).
- **Firmware, BIOS & Virtual Storage Paths**:
  - MCPX 1.0 Boot ROM: `~/.local/share/xemu/xemu/bios/mcpx_1.0.bin` (512 bytes, MD5: `d49c52a4102f6df7bcf8d0617ac475ed`).
  - Complex 4627 Flash BIOS: `~/.local/share/xemu/xemu/bios/Complex_4627.bin` (1,048,576 bytes, MD5: `ec00e31e746de2473acfe7903c5a4cb7`).
  - Formatted Xbox Virtual HDD: `~/.local/share/xemu/xemu/hdd/xbox_hdd.qcow2` (4,521,984 bytes, MD5: `8cd18e1748114b3b019aed171cac2ee0`).
  - Mirrored in `~/.config/retroarch/system/` and `~/.config/retroarch/system/xbox/`.
  - Automated `ensureXemuConfigured()` in `main.js` bootstraps `xemu.toml` with `show_welcome = false` and exact file paths to bypass all first-run wizards.
- **Platform Metadata Registry (Plugin-Extensible)**:
  - `IA_PLATFORM_CONFIG` in `main.js` stores strictly platform metadata (`{ name, folder, exts }`) with zero bundled commercial ROM archive collection identifiers. Optional user-installed search plugins under `~/.config/launchbox-linux/plugins/` supply external provider catalogs dynamically at runtime.

### I. Multi-Drive ROM Discovery, SSD Staging & Vanilla System Readiness Doctor
- **Automatic Multi-Drive ROM Discovery**:
  - Dynamically discovers user-configured directories (`settings.json` / `LGL_ROM_DIR`), `~/Games/ROMs`, and mounted external/secondary drives under `/mnt/*/Games/ROMs`, `/media/*/Games/ROMs`, and `/run/media/$USER/*/Games/ROMs`.
  - Routes new downloads to the writable drive with the most available space (`>= 512 MB` free) and auto-heals relocated ROM paths across drives.
- **Non-Blocking SSD Staging & Segmented Transfers**:
  - Stages active HTTP downloads on fast local storage (`~/.cache/`) with segmented HTTP `Range` streaming (`curl -f`) and cross-filesystem (`EXDEV`) atomic moves into target platform folders.
- **Vanilla-System Readiness, Drivers & BIOS Doctor (`src/system-doctor.js`)**:
  - Audits 7 categories on vanilla Linux installs (`core` archive/FUSE utilities, `graphics`/Vulkan/32-bit multilib/audio, `proton`/Wine/Steam/PC store runners, `controllers`/kernel drivers/`udev`/Bluetooth, `emulators`/Libretro cores, `tools` compression/GameMode/MangoHud, and 18 console `bios`/firmware targets).
  - Supports 1-click official firmware/asset downloads (Sony PS3 `PS3UPDAT.PUP`, Libretro `blueMSX`, `PPSSPP`, `Dolphin`, `ScummVM`, `FBNeo`, Saturn `yabause` HLE), MD5-verified local `[BIOS]` archive scanning, user-supplied backup bundle URL downloads, and portable verified BIOS bundle export (`.tar.gz`).
- **Multi-Format Native Linux Packaging (`scripts/package-linux.js` & `packaging/`)**:
  - Builds universal `.AppImage`, Debian/Ubuntu `.deb`, and portable `.tar.gz` packages, plus native packaging definitions for Arch `PKGBUILD`, Fedora/openSUSE RPM `.spec`, and Flatpak.

### J. 259-Test Opaque-Box E2E / Adversarial + Live-GUI CDP Verification Suite (`tests/`)
- **5-Tier E2E & Security Regression Suite (`185/185 PASS` via `bash tests/run_e2e_tests.sh`)**:
  - **Tier 1 (`tier1_feature_coverage.test.js`)**: 75 feature coverage tests across all 15 platform, emulator, BIOS, downloader, and packaging features.
  - **Tier 2 (`tier2_boundary_corner.test.js`)**: 75 boundary, stress, and defensive validation tests.
  - **Tier 3 (`tier3_cross_feature.test.js`)**: 12 pairwise cross-feature integration tests.
  - **Tier 4 (`tier4_real_world.test.js`)**: 8 end-to-end real-world workflow and live HTTP 206 byte-range tests.
  - **Tier 5 Security & Audit Regression (`tier5_security_and_audit_regression.test.js`)**: 15 tests verifying `contextIsolation: true`, `preload.js` channel allowlisting, SSRF blocking, symlink/save-root confinement, DOM XSS sanitization, responsive title wrapping, and CLI flag decoupling.
- **Standalone Tier 5 Adversarial Hardening (`74/74 PASS`)**:
  - `tests/test_tier5_adversarial_m6_1.js` (31 tests) and `tests/test_tier5_adversarial_m6_2.js` (43 tests) verifying HTML single-quote escaping in search result `onclick` handlers, null/non-string platform safety in `sanitizeAndEnrichLibrary()`, `.xiso`/`.xex` compound extension stripping, and `< 50ms` fast-exit guards for unknown platforms in `searchRemoteGames()`.
- **Sandboxed Live-GUI CDP Suite (`15/15 PASS`)**:
  - Physically launches `./linux-game-launcher` in isolated `HOME`/`XDG_*` sandboxes over Chrome DevTools Protocol (`DISPLAY=:1`), verifying `nodeIntegration: false`, local `file://` artwork rendering, zero XSS executions, responsive wrapped card titles, all 39 Options tabs, Theme/Shader studios, Web Audio oscillator stop, `.srm` Hex patching, `.cht` merge, Cloud Sync, Smart Playlists, Gamepad Studio, and Netplay.

### K. 55-Document Technical Research & Specification Corpus (`RESEARCH/`)
- **`RESEARCH/ARCHITECTURE/` (20 files)**: Deep engineering specs for Multi-Disc VFS & Tray Management, Lightgun (`evdev`/Sinden) Subsystems, Haptics/Force Feedback, GGPO Rollback Netplay, Couch Mode XAML Theme Translation, Cloud Save Vector-Clock Sync, Audio DSP Hermite Resampling, Frame Pacing & Run-Ahead, HLE BIOS Embedding, GameControllerDB Input Mapping, Libretro C API (`libretro.h`), Online Cheats & Save Hex Patching, RetroAchievements, Slang CRT Shaders, and Voice Chat / Discord RPC.
- **`RESEARCH/EMULATORS/` (24 files)**: Cycle-level hardware & emulator architecture internals for NES, SNES, GB/GBA, N64, PS1, PS2, PSP/3DS/Vita/Switch, Sega (Genesis/Saturn/Dreamcast), GameCube/Wii, Arcade (MAME/FBNeo), Atari (2600/7800), Vintage Computers (DOS/Amiga/C64), Special Coprocessors, 65+ Systems Full Spectrum Research, Next-Gen/Obscure Hardware/Pinball/Source Ports, and Exhaustive BIOS Checksum Database.
- **`RESEARCH/LAUNCHBOX/` (7 files)** & **`RESEARCH/SPECIFICATIONS/` (3 files)**: LaunchBox/Couch Mode engine internals, XML-to-SQLite migration engine (`LAUNCHBOX_TO_SQLITE_MIGRATION_ENGINE.py`, `games_library.db`), and `UNIFIED_LINUX_LAUNCHER_SPEC.md`.

---

## 5. Directory Structure

```
linux-game-launcher/
├── index.html                   # Single-file frontend UI (Desktop, Couch Mode, Studios & System/BIOS Doctor)
├── main.js                      # Hardened Electron host, IPC dispatcher, emulator routing & RPC
├── preload.js                   # Context-isolated IPC allowlist bridge
├── src/
│   └── system-doctor.js         # Vanilla-system dependency, driver & console BIOS doctor/provisioner
├── scripts/
│   └── package-linux.js         # Builder for .AppImage, .deb, and portable .tar.gz releases
├── packaging/
│   ├── arch/PKGBUILD            # Arch / EndeavourOS / Manjaro / CachyOS package recipe
│   ├── rpm/linux-game-launcher.spec # Fedora / RHEL / openSUSE RPM spec
│   └── flatpak/io.github.Deathbringer74.LinuxGameLauncher.yml # Flatpak manifest
├── assets/
│   └── linux-game-launcher.svg  # Scalable desktop application icon
├── arcade_database.json         # Pre-compiled 50,382 MAME/FBNeo arcade title dictionary
├── package.json                 # Node package configuration & npm scripts
├── package-lock.json            # Lockfile
├── launch-linux-game-launcher.sh# Native launch & CLI --doctor wrapper script
├── build-native.js              # Standalone native package builder script
├── install-desktop-entry.sh     # Installs .desktop entries & scalable icon
├── LinuxGameLauncher.desktop.in # Desktop entry template
├── tests/                       # Automated E2E, security regression & adversarial verification suites
└── docs/                        # Illustrated USER_MANUAL.md, architecture overview & research docs
```

---

## 6. Instructions for Resuming Development

1. **Launch the Application**:
   ```bash
   ./linux-game-launcher               # Desktop Mode
   ./linux-game-launcher --couch-mode  # Couch Mode (10-Foot Controller UI)
   ./linux-game-launcher --fullscreen
   ```
2. **Run the 244-Test E2E & Adversarial Verification Suite**:
   ```bash
   bash tests/run_e2e_tests.sh
   node tests/test_tier5_adversarial_m6_1.js
   node tests/test_tier5_adversarial_m6_2.js
   ```
3. **Rebuilding Standalone Binaries after changes**:
   ```bash
   node build-native.js
   ```
4. **Data & BIOS Files Location**:
   - Persisted Library: `~/.config/launchbox-linux/library.json`
   - Settings: `~/.config/launchbox-linux/settings.json`
   - Persistent Partial Downloads: `~/.config/launchbox-linux/downloads_temp/`
   - Atomic Downloads Ledger: `~/.config/launchbox-linux/downloads_ledger.json`
   - Cached Box Art: `~/.config/launchbox-linux/art/`
   - High Scores: `~/.config/launchbox-linux/high_scores.json`
   - PCSX2 BIOS & Config: `~/.config/PCSX2/bios/` and `~/.config/PCSX2/inis/PCSX2.ini`
   - RetroArch BIOS & Autoconfigs: `~/.config/retroarch/system/` and `~/.config/retroarch/autoconfig/`
   - DuckStation BIOS: `~/.local/share/duckstation/bios/`
   - RetroArch Cheats: `~/.config/retroarch/cheats/<Platform>/<Title>.cht`
   - LaunchBox XML Source: `~/.launchbox-prefix/drive_c/LaunchBox/Data/Platforms/`
   - Local Artwork Source: `~/.launchbox-prefix/drive_c/LaunchBox/Images/<Platform>/Box - Front/`
   - Xbox Firmware & BIOS: `~/.local/share/xemu/xemu/bios/` (`mcpx_1.0.bin`, `Complex_4627.bin`)
   - Xbox Virtual HDD: `~/.local/share/xemu/xemu/hdd/` (`xbox_hdd.qcow2`)
   - xemu Runtime Config: `~/.local/share/xemu/xemu/xemu.toml` & `~/.config/xemu/xemu.toml`
   - Standalone Emulators: `~/Applications/` (`xemu.AppImage`, `xenia-canary.AppImage`) & `~/.local/bin/`

---

## Optional Plugin Architecture (`~/.config/launchbox-linux/plugins/`)
- **Overview**: Linux Game Launcher keeps its core repository strictly BYO-games (local library management, emulator routing, BIOS doctor, and artwork scraping). External catalog search and batch-list matching are decoupled into an optional plugin API.
- **Discovery & Security**:
  - At startup, `discoverInstalledPlugins()` scans `${LGL_PLUGINS_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/launchbox-linux/plugins}` for `<dir>/plugin.json` manifests.
  - Every plugin `entry` path is verified via `path.resolve()` + `fs.realpathSync()` to reside strictly inside its own plugin directory (blocking path traversal and escaping symlinks).
  - The renderer queries `get-installed-plugins` (allowlisted in `preload.js`). Search UI controls (`.lgl-plugin-search-only`) and provider dropdown options remain hidden unless a plugin declaring `"capabilities": ["search"]` is installed.
- **Manifest Schema (`plugin.json`)**:
  - Required fields: `id`, `entry` (relative JS file inside the plugin directory).
  - Optional fields: `name`, `version`, `description`, `capabilities` (e.g. `["search", "probe-mirrors", "batch-match"]`), `providers` (`[{ "id", "label", "isRescue"? }]`).
  - Search plugin entries export `{ manifest, platformVaults, launcherSearch, mirrorRanker, libraryAuditor?, scanner?, iaAuth?, externalProviders? }`.


