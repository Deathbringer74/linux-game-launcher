# LaunchBox Architecture

## Core Technology
LaunchBox is developed using the .NET framework (C#) for Windows. It utilizes WPF (Windows Presentation Foundation) for its graphical user interface. This foundation gives it native access to Windows APIs and heavily influences its XAML-based theming engine in Couch Mode.

## Data Storage Model
LaunchBox employs a robust, local XML-based data model. Instead of relying on an SQL database (like SQLite), the entire library metadata, application configuration, and hardware bindings are stored in plain XML files.

When LaunchBox starts, it parses the XML files into internal memory (C# object models), manipulating these objects at runtime, and flushing changes back to XML.

### Directory Structure
A typical LaunchBox installation structure:
- **`LaunchBox.exe` / `Couch Mode.exe`**: Main executables
- **`Data/`**: Contains the core XML database (e.g. `Platforms/`, `Playlists/`, `Emulators.xml`, `Settings.xml`)
- **`Images/`**: Contains subfolders for each platform, and further subfolders for image types (`Box - Front`, `Clear Logo`, `Screenshot - Gameplay`).
- **`Videos/`**: Contains subfolders for each platform, and further subfolders for video types (`Gameplay`, `Trailer`, `Theme`).
- **`Manuals/`**: PDFs and text manuals stored per-platform.
- **`Music/`**: MP3s for background music.
- **`Plugins/`**: Contains third-party .NET `dll`s extending functionality via the LaunchBox Plugin API.
- **`Themes/` / `LBThemes/`**: WPF XAML based themes for Couch Mode and LaunchBox respectively.
- **`Emulators/`**: Default fallback installation directory for emulator binaries.
- **`ThirdParty/`**: Packaged dependencies like 7-Zip, VLC, or AutoHotkey binaries used by the frontend.

## Metadata Scraping Pipeline
LaunchBox uses a multi-faceted scraping engine:
1. **LaunchBox Games Database (LBDB):** Primary source. It connects via an API to download metadata (Title, Release Date, Publisher, Developer, Genres, Synopsis) and high-res media.
2. **EmuMovies:** Secondary source, heavily integrated for downloading video snaps and high-quality game manuals (requires premium EmuMovies account).
3. **Wikipedia / TheGamesDB:** Fallbacks for older data or alternative lookups.

The scraping pipeline matches ROM filenames or game titles against database aliases, prompting the user for disambiguation when exact matches aren't found. 

## ROM Scanning and Importing
LaunchBox features a wizard-driven import system:
- **Folder Scanning:** Recursively scans selected directories for specific file extensions.
- **Archive Handling:** By default, it imports `.zip`, `.7z`, `.rar` files directly as ROM entries without extracting them during import.
- **Steam/GOG/Epic Integration:** Uses specific local API checks or parses configuration files (like Steam's `appmanifest_*.acf`) to import modern PC games automatically.

## Relationship Between LaunchBox and Couch Mode
- **LaunchBox** is the desktop-oriented, mouse-and-keyboard management interface. It provides lists, grids, and sidebars meant for curating the collection, scraping data, and configuring emulators.
- **Couch Mode** is the premium "10-foot" couch gaming interface. It uses the exact same `Data/` XML backend and `Images/`/`Videos/` media as LaunchBox. It acts strictly as a fullscreen display layer on top of the existing database, emphasizing controller navigation, animations, and aesthetic presentation over data management.
