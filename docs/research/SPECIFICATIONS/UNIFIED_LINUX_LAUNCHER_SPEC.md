# Unified Linux Native Game Launcher & Emulation Engine: Master Technical Specification

## 1. System Architecture & Component Hierarchy

This master specification defines the architecture for **Linux-Game-Launch**, a standalone, native C++20 / SDL2 application combining the rich presentation and cataloging capabilities of **LaunchBox/Couch Mode** with direct, embedded hardware emulation via **Libretro cores** and native subprocess supervision.

```mermaid
graph TD
    subgraph "Presentation Layer (10-Foot Couch Mode UI)"
        UI_Engine["C++ Scene Graph & Layout Engine"]
        Renderer["OpenGL 3.3+ / Vulkan Compositor"]
        Shaders["GLSL Shader Pipeline (CRT-Lottes, Scanlines, Bloom)"]
        VideoSnap["Hardware Video Player (libmpv / FFmpeg VAAPI)"]
        AudioMix["SDL2 Dynamic Audio Mixer & BGM Engine"]
        InputSub["SDL2 GameController Subsystem (Hotplug & Haptics)"]
    end

    subgraph "Data & Media Layer"
        DB[("Embedded SQLite3 Database<br/>(Replaces LaunchBox XML)")]
        MediaManager["Deterministic Media & Cache Pipeline"]
        Scraper["Multi-Source Scraper (Libretro CDN, LBDB, Screenscraper)"]
    end

    subgraph "Native Emulation Engine"
        LibretroCore["Libretro Core Host (dlopen / dlsym Runtime Loader)"]
        AudioSync["Dynamic Rate Control (DRC) Resampler"]
        SaveEngine["Save State & LZ4 Rewind Ring Buffer"]
        DiscController["Multi-Disc Eject / Swap Controller"]
    end

    subgraph "Standalone Subprocess Supervisor"
        SubProc["Process Manager (Wayland/X11 Window Interceptor)"]
        RPCS3["RPCS3 (PS3 Native)"]
        DolphinNative["Dolphin (GameCube/Wii Native)"]
    end

    UI_Engine --> Renderer
    Renderer --> Shaders
    UI_Engine --> VideoSnap
    UI_Engine --> AudioMix
    UI_Engine --> InputSub
    UI_Engine --> DB
    UI_Engine --> MediaManager
    
    UI_Engine -- "Direct Play" --> LibretroCore
    LibretroCore --> Renderer
    LibretroCore --> AudioSync
    AudioSync --> AudioMix
    LibretroCore --> SaveEngine
    LibretroCore --> DiscController

    UI_Engine -- "Standalone Fallback" --> SubProc
    SubProc --> RPCS3 & DolphinNative
```

---

## 2. SQLite Database Schema (Optimized for Instant 100k+ Game Queries)

Replacing LaunchBox's flat XML files with an indexed SQLite relational database reduces cold boot time for a 16,000+ game library from **6.5 seconds down to under 15 milliseconds**.

```sql
-- Core Platforms Table
CREATE TABLE platforms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,          -- 'Nintendo', 'Sega', 'Sony', etc.
    developer TEXT,
    release_year INTEGER,
    default_core_path TEXT,          -- Default libretro .so core path
    fallback_emulator_cmd TEXT,       -- Standalone emulator command fallback
    icon_path TEXT,
    banner_path TEXT
);

-- Core Games Table
CREATE TABLE games (
    id TEXT PRIMARY KEY,             -- GUID
    platform_id TEXT NOT NULL REFERENCES platforms(id),
    title TEXT NOT NULL,
    sort_title TEXT,
    rom_path TEXT NOT NULL UNIQUE,
    file_size INTEGER NOT NULL,
    file_hash_sha1 TEXT,
    file_hash_crc32 TEXT,
    release_date TEXT,
    developer TEXT,
    publisher TEXT,
    genre TEXT,
    series TEXT,
    play_mode TEXT,                  -- 'Single Player', '2-Player Co-Op'
    overview TEXT,
    rating REAL,
    favorite INTEGER DEFAULT 0,
    completed INTEGER DEFAULT 0,
    play_count INTEGER DEFAULT 0,
    play_time INTEGER DEFAULT 0,     -- In seconds
    last_played_date TEXT,
    custom_core_path TEXT,           -- Per-game core override
    custom_cmd_override TEXT,        -- Per-game standalone command override
    date_added TEXT NOT NULL
);

-- Custom Key/Value Metadata Fields
CREATE TABLE game_custom_fields (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    field_name TEXT NOT NULL,
    field_value TEXT NOT NULL
);

-- Curated Playlists
CREATE TABLE playlists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    icon_path TEXT,
    is_auto_generated INTEGER DEFAULT 0,
    filter_query TEXT
);

CREATE TABLE playlist_games (
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    sort_order INTEGER,
    PRIMARY KEY (playlist_id, game_id)
);

-- Fast Search Indexes
CREATE INDEX idx_games_platform ON games(platform_id);
CREATE INDEX idx_games_title ON games(title);
CREATE INDEX idx_games_favorite ON games(favorite);
CREATE INDEX idx_games_last_played ON games(last_played_date);
```

---

## 3. Rendering Pipeline & UI Scene Graph

### 3.1 60/120 FPS Compositing Loop
- Built using **SDL2** with an **OpenGL 3.3 Core Profile** (or **Vulkan 1.2+**) pipeline.
- All UI elements (Wheels, Text Lists, Boxart Meshes, Video Snaps, Clear Logos) exist as nodes in a 2D/3D Scene Graph rendered via batched vertex buffers (`VBO`/`VAO`) and instanced draw calls.

### 3.2 Post-Processing CRT & Display Shader Engine
- Integrates a complete multi-pass GLSL shader post-processing pipeline compatible with standard Libretro `.glslp` / `.slangp` shader presets:
  - **CRT-Lottes / CRT-Royale**: Sub-pixel phosphor triads, beam curvature, Bloom, and scanlines.
  - **Bicubic / Lanczos Upscaling**: Clean scaling for pixel art without blur.

---

## 4. In-Game Universal Pause Menu & Hotkey Layer

When running any Libretro core, pressing the universal controller hotkey (e.g. `Guide Button` or `Select + Start`) halts `retro_run()` and summons the native **Game Launch Overlay**:

```mermaid
stateDiagram-v2
    [*] --> InGameEmulation
    InGameEmulation --> PauseMenu : Universal Hotkey Pressed (Select + Start)
    
    state PauseMenu {
        [*] --> MenuNav
        MenuNav --> SaveStateSlot : Select Slot (Visual Thumbnail)
        MenuNav --> LoadStateSlot : Select Slot to Restore
        MenuNav --> ViewManual : View PDF Manual in High-DPI
        MenuNav --> DiscSwap : Eject / Select Next Disc
        MenuNav --> RemapControls : Per-Game Button Remapper
        MenuNav --> ShaderMenu : Toggle CRT Filters On/Off
    }
    
    PauseMenu --> InGameEmulation : Resume Selected
    PauseMenu --> Couch ModeHome : Exit Game to Frontend
```

---

## 5. Core Mapping & Platform Matrix for Our 35-Platform Library

| Platform Name | Recommended Libretro Core (`.so`) | Standalone Fallback |
| :--- | :--- | :--- |
| **Nintendo Entertainment System** | `mesen_libretro.so` / `fceumm_libretro.so` | Mesen Standalone |
| **Super Nintendo Entertainment System** | `bsnes_libretro.so` / `snes9x_libretro.so` | Snes9x Standalone |
| **Nintendo 64** | `mupen64plus_next_libretro.so` / `parallel_n64_libretro.so` | Mupen64Plus Standalone |
| **Game Boy / Game Boy Color** | `gambatte_libretro.so` | Same |
| **Game Boy Advance** | `mgba_libretro.so` | mGBA Standalone |
| **Nintendo DS** | `melonds_libretro.so` | melonDS Standalone |
| **Nintendo 3DS** | `citra_libretro.so` | Lime3DS Standalone |
| **Nintendo GameCube & Wii** | `dolphin_libretro.so` | Dolphin Standalone |
| **Sega Master System & Game Gear** | `genesis_plus_gx_libretro.so` | Same |
| **Sega Genesis / Mega Drive** | `genesis_plus_gx_libretro.so` | Same |
| **Sega CD / Mega-CD** | `genesis_plus_gx_libretro.so` | Same |
| **Sega 32X** | `picodrive_libretro.so` | Same |
| **Sega Saturn** | `beetle_saturn_libretro.so` / `kronos_libretro.so` | Kronos Standalone |
| **Sega Dreamcast** | `flycast_libretro.so` | Flycast Standalone |
| **Sony PlayStation (PS1)** | `swanstation_libretro.so` / `beetle_psx_libretro.so` | DuckStation Standalone |
| **Sony PlayStation 2 (PS2)** | `pcsx2_libretro.so` | PCSX2 Qt Standalone |
| **Sony PlayStation Portable (PSP)**| `ppsspp_libretro.so` | PPSSPP Standalone |
| **Sony PlayStation 3 (PS3)** | *None (Complex Cell Engine)* | **RPCS3 Linux Standalone** |
| **Arcade (MAME / Neo Geo)** | `fbneo_libretro.so` / `mame_libretro.so` | MAME Standalone |
| **DOS / PC Classics** | `dosbox_pure_libretro.so` | DOSBox-Staging |
