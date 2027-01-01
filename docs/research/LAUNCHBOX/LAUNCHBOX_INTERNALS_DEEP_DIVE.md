# LaunchBox Internals & Engine Architecture: Exhaustive Deep Dive

## 1. Core Architecture & Execution Model

LaunchBox is engineered as a .NET-based Windows desktop client written in C# and built upon Windows Presentation Foundation (WPF). Understanding its internal mechanics is essential for developing a high-performance native Linux counterpart.

```mermaid
graph TD
    UI[LaunchBox / Couch Mode WPF UI] --> DM[Data Management Engine]
    DM --> XML[(Data/*.xml Files)]
    DM --> Cache[In-Memory Entity Graphs]
    DM --> Scraper[Metadata & Media Pipeline]
    Scraper --> LBDB[LaunchBox Games DB API]
    Scraper --> EmuMovies[EmuMovies API]
    Scraper --> LocalMedia[(Images/ Videos/ Manuals/)]
    DM --> Launch[Execution & Process Supervisor]
    Launch --> Extractor[Archive Decompressor]
    Launch --> AHK[AHK Script Injector / Wrapper]
    Launch --> EmuProc[Emulator Child Process]
```

### 1.1 In-Memory Object Model vs XML Persistence
- **No SQL Database**: LaunchBox deliberately avoids relational databases (such as SQLite or Microsoft SQL Compact) in favor of a flat-file XML document model stored in `LaunchBox/Data/`.
- **Cold Boot Deserialization**:
  1. On startup, LaunchBox discovers all `.xml` files in `Data/Platforms/`, `Data/Playlists/`, `Data/Emulators.xml`, and `Data/Settings.xml`.
  2. Uses custom .NET XML serializers (historically `System.Xml.Serialization.XmlSerializer` and optimized `XmlReader` streaming parsers) to reconstruct an in-memory entity graph.
  3. Games are loaded into a collection of `Game` objects, indexed by in-memory hash sets (`Dictionary<string, Game>` by GUID, Platform + Title, and ApplicationPath).
- **Runtime State Mutation**:
  - Edits (play count increments, play time accumulation, custom fields, metadata edits) modify in-memory C# models.
  - Periodic background autosaves or clean shutdown events serialize dirty entity graphs back to XML files.
  - To prevent file corruption, serialization uses a double-buffering write pattern:
    `Platform.xml.tmp` is written -> flushed to disk -> atomic rename/move replaces `Platform.xml`.

---

## 2. ROM Matching & Metadata Identification Pipeline

When scanning ROM directories, LaunchBox resolves arbitrary filenames into canonical game titles using a multi-tiered heuristic pipeline.

```mermaid
flowchart TD
    RawFile["Raw File: 'Super Mario World (USA) [!].sfc'"] --> Cleaner[Filename Sanitizer Engine]
    Cleaner --> Stem["Stem: 'Super Mario World'"]
    Cleaner --> Tags["Extracted Metadata: Region=USA, DumpStatus=Verified"]
    
    Stem --> HashCalc[CRC32 / MD5 / SHA1 Calculation]
    HashCalc --> HashCheck{Hash match in LBDB / DAT?}
    
    HashCheck -- Yes --> ExactID[Direct Match: Game ID Assigned]
    HashCheck -- No --> FuzzyMatch[Fuzzy Title & Token Matcher]
    
    FuzzyMatch --> Tokenize[Tokenize & Strip Stopwords]
    Tokenize --> Levenshtein[Levenshtein Distance & N-Gram Score]
    Levenshtein --> ThresholdCheck{Score > Confidence Threshold?}
    
    ThresholdCheck -- Yes --> AutoAssign[Assign Metadata & Download Media]
    ThresholdCheck -- No --> AmbiguousQueue[Queue for User Disambiguation]
```

### 2.1 Filename Cleaning & Regex Stripping
LaunchBox strips No-Intro, TOSEC, and GoodTools metadata tags using regular expression tokenizers:
- **Region Tags**: `(USA)`, `(Europe)`, `(Japan)`, `(World)`, `(En,Fr,De,Es,It)`, `(Proto)`
- **Dump & Revision Tags**: `[!]`, `[b1]`, `[a1]`, `[o1]`, `(Rev 1)`, `(v1.0)`, `(v1.2)`
- **Disc/Media Identifiers**: `(Disc 1)`, `(Disc 2)`, `(Side A)`, `(Track 01)`
- **Multi-Part / Archive Stripping**: `.part1.rar`, `.7z.001`

### 2.2 Hash Calculation and DAT Matching
- **Headered ROM Handling**: For systems like NES (`.nes` with 16-byte INES header) or SNES (`.smc` with 512-byte copier header), headers are skipped or evaluated against known No-Intro headerless hash catalogs.
- **Direct Hashes**:
  - `CRC32` (Fast, 32-bit checksum for cartridge ROMs)
  - `MD5` (128-bit hash for accurate unique validation)
  - `SHA-1` (Primary key for Redump optical disc tracks)
- Matches are looked up in local caches of the LaunchBox Games Database metadata catalog.

### 2.3 Fuzzy Matching Algorithm
When hash lookup fails (e.g. translated ROMs, hacks, renamed files), LaunchBox computes string similarity:
1. **Normalization**: Lowercase conversion, replacement of roman numerals (`II` -> `2`), punctuation stripping (`&` -> `and`).
2. **Levenshtein Distance / Damerau-Levenshtein Metric**:
   $$\text{similarity} = 1.0 - \frac{\text{LevenshteinDistance}(S_1, S_2)}{\max(\text{len}(S_1), \text{len}(S_2))}$$
3. Matches above a ~0.85 similarity threshold are automatically linked; matches between 0.60 and 0.84 trigger interactive user disambiguation prompts.

---

## 3. Media Resolution & Deterministic Asset Hierarchy

LaunchBox does **not** store explicit file paths for individual images within `<Game>` XML tags. Instead, it relies on a **Deterministic Asset Hierarchy** that minimizes database bloat and allows mass asset importing.

### 3.1 Folder Structure per Platform
Under `LaunchBox/Images/<Platform Name>/`:
- `Box - Front/`
- `Box - Back/`
- `Box - 3D/`
- `Clear Logo/` (transparent PNG vector/raster logos for wheels)
- `Screenshot - Gameplay/`
- `Screenshot - Title Screen/`
- `Screenshot - Game Select/`
- `Fanart - Background/` (1080p/4K wallpapers)
- `Banner/`
- `Cart - Front/` / `Disc/`

### 3.2 File Matching Waterfall Logic
To display an asset (e.g. `Box - Front`) for game `Super Mario World` with ID `49593c3d-0333-4b49-8dde-a50fb5c64797`:
1. Check `Images/<Platform>/Box - Front/<Title>.png` (e.g., `Super Mario World.png` / `.jpg`)
2. Check `Images/<Platform>/Box - Front/<Title>-01.png` (Multi-image index fallback)
3. Check `Images/<Platform>/Box - Front/<CleanROMFilename>.png` (Filename fallback)
4. Check `Images/<Platform>/Box - Front/<ID>.png` (Unique GUID fallback)
5. Check Region-Specific Subfolders: `Images/<Platform>/Box - Front/North America/<Title>.png`
6. Fallback to default platform fallback image (or placeholder).

---

## 4. LaunchBox Plugin API Architecture

LaunchBox exposes a managed C#/.NET assembly interface (`Unbroken.LaunchBox.Plugins.dll`) allowing developers to extend functionality.

### 4.1 Key Interfaces
- `ILaunchBoxPlugin`: Lifecycle hooks for application initialization and shutdown.
- `ISystemMenuItemPlugin`: Adds actions to the main desktop application menu bar.
- `IGameMenuItemPlugin`: Injects context menu options on right-clicked game entries.
- `IGameLaunchingPlugin`: Intercepts game launches:
  - `OnGameLaunching(IGameLaunchingEventArgs args)`: Allows modifying command-line parameters, unpacking virtual discs, or canceling the launch.
  - `OnGameExited(IGameExitedEventArgs args)`: Captures play duration, triggers cloud saves, or restores display resolutions.
- `ILeaderboardPlugin`: Connects custom achievement/score backends.

---

## 5. Emulator Execution Harness & Process Supervision

LaunchBox delegates emulation to external binaries through a robust process management layer.

### 5.1 Command Construction Pipeline
The execution string is assembled dynamically from three levels of configuration:
$$\text{ExecCmd} = \text{Emulator.AppPath} + \text{" "} + \text{EmulatorPlatform.CommandLine} + \text{" "} + \text{Game.CustomCommandLine} + \text{" "} + \text{"\"" + ResolvedGamePath + "\""}$$

### 5.2 Archive Extraction Pipeline
1. If `<AutoExtract>true</AutoExtract>`, LaunchBox intercepts archive formats (`.zip`, `.7z`, `.rar`).
2. Invokes internal 7-Zip decompression to `LaunchBox/ThirdParty/7-Zip/Temp/<GameGUID>/`.
3. Detects valid image files based on extension filters (`.cue`, `.iso`, `.chd`, `.gdi`, `.bin`).
4. Launches the emulator pointing to the temporary extracted file.
5. Monitors the child process handle.
6. Upon process termination, cleans up the temporary extraction directory to conserve disk space.

### 5.3 AutoHotkey (AHK) Process Wrapping
LaunchBox compiles or interprets AHK scripts embedded in `Emulators.xml`:
- **Startup Script**: Executed immediately prior to emulator launch (e.g., switching desktop resolution to 640x480 for 15kHz CRT displays).
- **Running Script (Hook)**: Runs concurrently with the emulator process:
  - Listens for controller button combos (e.g. `Joy1 + Joy2` -> triggers `WinClose, ahk_pid %EmulatorPID%`).
  - Intercepts escape keys or modal error dialogues and cleanly terminates the child process.
- **Exit Script**: Restores resolution, unmounts virtual drive images, and unpauses background Couch Mode media.
