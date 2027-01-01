# LaunchBox Database Schema

LaunchBox relies entirely on standard XML files stored in the `Data/` directory.

## Core Files
- `Emulators.xml`: Defines installed emulators and their configurations.
- `Platforms.xml`: Defines the platforms (consoles/systems) available.
- `Settings.xml`: Global application settings.
- `Data/Platforms/<PlatformName>.xml`: The core metadata files. One file per platform containing all games for that platform.
- `Data/Playlists/<PlaylistName>.xml`: Defines curated lists of games.

## Game Entry Schema (`Data/Platforms/*.xml`)
The `<Game>` node is the fundamental unit of the LaunchBox library.

```xml
<Game>
  <!-- Identification -->
  <ID>49593c3d-0333-4b49-8dde-a50fb5c64797</ID> <!-- Unique GUID used for media matching -->
  
  <!-- Core Metadata -->
  <Title>Super Mario World</Title>
  <SortTitle>Super Mario World</SortTitle>
  <Platform>Super Nintendo Entertainment System</Platform>
  <ReleaseDate>1990-11-21T00:00:00</ReleaseDate>
  <ReleaseYear>1990</ReleaseYear>
  <Developer>Nintendo EAD</Developer>
  <Publisher>Nintendo</Publisher>
  <Genre>Platform</Genre>
  <Series>Mario</Series>
  <Region>North America</Region>
  
  <!-- Execution Data -->
  <ApplicationPath>Games\SNES\Super Mario World.zip</ApplicationPath>
  <Emulator>64f26b52-b883-4a11-b935-715b3c588e14</Emulator> <!-- GUID mapped to Emulators.xml -->
  <CommandLine/> <!-- Custom override -->
  <UseDosBox>false</UseDosBox>
  <UseScummVm>false</UseScummVm>
  
  <!-- Tracking -->
  <Favorite>true</Favorite>
  <Completed>false</Completed>
  <PlayCount>42</PlayCount>
  <PlayTime>3600</PlayTime> <!-- In seconds -->
  <LastPlayedDate>2023-10-01T15:30:00</LastPlayedDate>
  <DateAdded>2021-05-12T10:00:00</DateAdded>
</Game>
```

## Emulator Schema (`Data/Emulators.xml`)
The `<Emulator>` and `<EmulatorPlatform>` nodes dictate how games are launched.

```xml
<Emulator>
  <ID>64f26b52-b883-4a11-b935-715b3c588e14</ID>
  <Title>RetroArch</Title>
  <ApplicationPath>Emulators\RetroArch\retroarch.exe</ApplicationPath>
  <HideConsole>true</HideConsole>
  <AutoExtract>false</AutoExtract>
  <UseStartupScreen>true</UseStartupScreen>
</Emulator>

<!-- Maps an emulator to a platform with specific parameters -->
<EmulatorPlatform>
  <Emulator>64f26b52-b883-4a11-b935-715b3c588e14</Emulator>
  <Platform>Super Nintendo Entertainment System</Platform>
  <CommandLine>-L "cores\bsnes_libretro.dll"</CommandLine>
  <IsDefault>true</IsDefault>
</EmulatorPlatform>
```

## Media Referencing Strategy
Notice that the `<Game>` XML node does **not** contain paths to Box Art or Videos. 
LaunchBox uses a deterministic naming convention and ID matching system:
1. It looks in `Images\<Platform>\<Image Type>\`
2. It attempts to find an image named exactly as the `<Title>`. (e.g. `Images\SNES\Box - Front\Super Mario World.png`)
3. It falls back to checking `<SortTitle>` or ROM filename.
4. If a file is named with the Game's `<ID>` (e.g., `49593c3d-0333-4b49-8dde-a50fb5c64797-01.png`), it will map it directly.

## Custom Fields
User-defined fields are stored at the end of the game file using a nested structure:
```xml
<CustomField>
  <GameId>49593c3d-0333-4b49-8dde-a50fb5c64797</GameId>
  <Name>Translation</Name>
  <Value>English v1.2</Value>
</CustomField>
```
