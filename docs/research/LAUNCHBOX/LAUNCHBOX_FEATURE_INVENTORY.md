# LaunchBox & Couch Mode Feature Inventory

This is a comprehensive list of capabilities provided by the LaunchBox ecosystem.

## Library Management
- **ROM Importing:** Wizard-driven scanning for recursive directory structures.
- **Steam Integration:** Native import of Steam libraries, parsing installed games and handling Steam URI launching.
- **GOG/Epic/Origin Integration:** Similar importing wizards for other major PC storefronts.
- **MS-DOS Integration:** Built-in DOSBox support. Ability to toggle DOSBox per-game, mount specific directories, and parse `.conf` files.
- **ScummVM Integration:** Native support for launching ScummVM titles by pointing to the game directory.
- **Playlists:** Auto-populated (e.g., "All Mario Games") or manually curated custom lists.
- **Custom Fields:** Users can define arbitrary key/value metadata fields for games.
- **Backup System:** Automatic backup of XML database files upon application close or update.

## Metadata and Media
- **Metadata Scraping:** Connects to LaunchBox Games Database and Wikipedia.
- **Media Downloading:** Downloads Box Art (Front, Back, 3D), Screenshots, Clear Logos, Carts/Discs, Banners, and Fanart.
- **EmuMovies Integration:** Direct API link to download Video Snaps, Music, and high-quality PDF Manuals.
- **Audit Tool:** Scans the library to show which games are missing media, metadata, or ROM files.
- **PDF Manual Viewer:** Built-in viewer for game manuals directly inside the frontend.
- **Music Playback:** Plays MP3s associated with games or platforms automatically when navigating.

## Emulation Integration
- **Emulator Auto-Configuration:** Pre-configured command lines for popular emulators (RetroArch, Dolphin, PCSX2, etc.).
- **Per-Game Overrides:** Ability to assign a specific emulator or custom command-line arguments to a single game, overriding platform defaults.
- **RetroArch Core Management:** LaunchBox can download and manage RetroArch cores directly from its UI.
- **Extract Before Play:** Automatically extracts `.zip`/`.7z`/`.rar` to a temporary directory before passing the ROM path to the emulator.

## Gameplay and Execution
- **Startup / Shutdown Screens:** Premium feature. Displays a custom loading screen (often with the game's box art and logo) to mask the transition between the frontend and the emulator launching.
- **Pause Themes:** Premium feature. Pressing a hotkey in-game brings up a LaunchBox-driven overlay to view manuals, save states (via RetroArch API), or view controls, suspending the emulator process.
- **Play Time Tracking:** Tracks total time played and last played date per game.
- **Play Count Tracking:** Tracks number of times a game has been launched.
- **Additional Apps:** Ability to launch secondary applications (e.g., a setup config tool or an alternate version of a game) from a game's right-click menu.

## Customization and Community
- **Community Themes:** Hundreds of user-created themes for both LaunchBox (Desktop) and Couch Mode.
- **Plugin API (C#):** A robust .NET API allowing developers to create plugins that intercept game launches, modify UI, or trigger external hardware (like LED blinky controllers).
- **AutoHotKey (AHK) Scripts:** Built-in ability to run custom AHK scripts before launching a game and after exiting, useful for mounting ISOs, changing display resolutions, or mapping complex controls.

## Hardware and Controls
- **Controller Mapping:** Extensive mapping for navigating Couch Mode with DirectInput/XInput controllers.
- **Controller Automation:** Hotkey combinations (e.g., Select + Start) to force-close active emulators and return to Couch Mode.
- **Media Packs:** Dynamic on-screen button prompts that change whether an Xbox, PlayStation, or Switch controller is connected.
