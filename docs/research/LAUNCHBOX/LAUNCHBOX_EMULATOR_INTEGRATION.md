# LaunchBox Emulator Integration

LaunchBox is designed to act as an abstraction layer over dozens of disparate emulators. It achieves seamless launching primarily through command-line string building.

## Command-Line Parameter Templates
When LaunchBox launches a game, it executes a process via the OS (e.g., `Process.Start()` in C#).
The final command executed is typically built as:
`[Emulator ApplicationPath] [EmulatorPlatform CommandLine] "[Game ApplicationPath]"`

**Example:**
- Emulator Path: `C:\Emulators\RetroArch\retroarch.exe`
- Platform Command Line: `-L "cores\snes9x_libretro.dll" -f`
- Game Path: `D:\ROMs\SNES\Super Mario World.zip`

Resulting execution:
`C:\Emulators\RetroArch\retroarch.exe -L "cores\snes9x_libretro.dll" -f "D:\ROMs\SNES\Super Mario World.zip"`

## Hierarchy of Overrides
LaunchBox resolves which emulator to use in this order:
1. **Per-Game Custom Command-Line:** If checked in the game's Edit > Emulation tab, this overrides the platform defaults.
2. **Per-Game Emulator Selection:** A specific game can be assigned to a non-default emulator (e.g., forcing DuckStation for one specific PS1 game, while using RetroArch for the rest).
3. **Platform Default:** Defined in `Emulators.xml` via the `<EmulatorPlatform>` node, setting the default emulator and core parameter for the entire console.

## RetroArch Integration
RetroArch is heavily integrated into LaunchBox:
- LaunchBox provides a built-in GUI to download and update RetroArch cores.
- LaunchBox automatically formats the `-L` (load core) parameter based on the platform selected.
- LaunchBox uses RetroArch's network API to facilitate the "Pause Screen" feature, sending a command to suspend the libretro core while Couch Mode displays the pause menu.

## Extract ROM Archive Before Run
A core feature of the integration is handling zipped ROMs for emulators that don't support archives natively (like older versions of PCSX2 or stand-alone DuckStation).
- When enabled in `Emulators.xml` (`<AutoExtract>true</AutoExtract>`), LaunchBox halts the launch process.
- It uses a 7-Zip library to unpack the archive to a temporary cache folder (`LaunchBox\ThirdParty\7-Zip\Temp\`).
- It scans the extracted contents for the expected file extension (e.g., `.iso`, `.cue`).
- It passes the *temporary path* to the emulator instead of the zip path.
- Upon emulator exit, LaunchBox purges the temporary folder.

## AutoHotKey (AHK) Integration
For complex scenarios (e.g., an emulator requires you to mount an ISO to a virtual drive, or an emulator cannot be closed via Alt+F4), LaunchBox utilizes AutoHotKey.

In the Emulator settings, there is a **"Running Script"** tab. 
- LaunchBox dynamically compiles and executes this AHK script *alongside* the emulator process.
- It is commonly used to remap keys on the fly, hide annoying console windows, or enforce forced shutdown (e.g., detecting the Escape key and sending a raw `Process, Close` command to the emulator executable).

## DOSBox and ScummVM Native Handling
LaunchBox handles DOSBox and ScummVM without requiring them to be set up as standard "Emulators" in `Emulators.xml`.
- For **DOSBox**, LaunchBox writes a temporary `.conf` file based on the game's mount paths and custom settings, then launches the DOSBox binary pointing to that config.
- For **ScummVM**, LaunchBox passes the short-name ID of the game directly to the ScummVM executable, bypassing standard path logic.
