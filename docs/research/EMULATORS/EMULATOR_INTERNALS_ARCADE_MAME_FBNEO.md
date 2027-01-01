# Arcade Hardware & Emulation Internals (MAME & FinalBurn Neo): Deep Architectural Specification

## 1. Arcade Emulation Philosophy & Architecture

Arcade hardware differs fundamentally from home consoles. Rather than a single standardized console design, arcade games span **thousands of custom, bespoke printed circuit boards (PCBs)** utilizing wildly disparate CPU architectures, discrete transistor logic, custom graphics ASICs, sound chips, and analog vector generators.

```mermaid
graph TD
    subgraph "Arcade PCB Hardware Families"
        Discrete["70s Discrete Logic & Early 8-Bit<br/>(Intel 8080, Z80, 6502)"]
        Golden["80s/90s Custom ASICs & Multi-CPU<br/>(Capcom CPS-1/2/3, SNK Neo Geo MVS, Sega System 16/32)"]
        Arcade3D["Mid-90s/2000s 3D Hardware<br/>(Sega Model 2/3, Namco System 11/12/23, Raw Thrills)"]
        Vector["Vector Displays<br/>(Atari Asteroids, Tempest, Battlezone)"]
    end

    subgraph "Arcade Emulation Engines"
        MAME["MAME (Multiple Arcade Machine Emulator)<br/>Focus: Historical Accuracy, Discrete IC Simulation, Schematic Level"]
        FBNeo["FinalBurn Neo (FBNeo)<br/>Focus: Real-Time Performance, Libretro Integration, Low Latency, Netplay"]
    end

    Discrete & Golden & Arcade3D & Vector --> MAME
    Golden --> FBNeo
```

---

## 2. ROM Set Topologies & Parent-Clone Hierarchies

Arcade games share PCB boards and ROM chips. To prevent downloading identical ROM chips dozens of times, arcade emulators organize ROMs into standardized **topologies**:

```mermaid
graph TD
    subgraph "Merged ROM Set (Single .zip with Parent + All Clones)"
        MergedZip["sf2.zip (Contains Parent 'World' + US + Japan + Hack ROMs)"]
    end

    subgraph "Split ROM Set (Storage Efficient / Standard)"
        ParentZip["sf2.zip (Master Parent: Contains Shared Common ROMs)"]
        CloneZip1["sf2ua.zip (Clone: USA Version - Only Diffs)"]
        CloneZip2["sf2j.zip (Clone: Japan Version - Only Diffs)"]
        BIOSZip["neogeo.zip (System BIOS: Common Across All Neo Geo Games)"]
        
        CloneZip1 -.-> ParentZip
        CloneZip2 -.-> ParentZip
    end

    subgraph "Non-Merged ROM Set (Completely Standalone)"
        Stand1["sf2.zip (100% Self-Contained)"]
        Stand2["sf2ua.zip (100% Self-Contained with All Parent ROMs Copied)"]
    end
```

### 2.1 Topology Comparison Table
| Set Type | Storage Efficiency | LaunchBox Integration Ease | Missing File Risk | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Non-Merged** | Low (Higher disk usage) | **Highest** | **Zero** | Every single `.zip` contains all BIOS, parent, and clone ROM chips. Any game launches independently. |
| **Split Set** | **High** (Standard MAME) | Medium | Medium (If parent missing) | Clones only store files that differ from the parent. Requires `parent.zip` to be present in the same directory. |
| **Merged Set** | **Highest** | High | Low | Parent and all its regional clones are packed inside one single `.zip` archive. |

### 2.2 System BIOS Dependencies
Certain arcade hardware boards require standalone BIOS ROM archives in the ROM directory:
- **`neogeo.zip`**: SNK Neo Geo MVS / AES system BIOS (UniBIOS, Japanese MVS, Asia AES).
- **`cpzn2.zip`**: Capcom Sony ZN-2 arcade BIOS.
- **`pgm.zip`**: IGS PolyGame Master BIOS (*Knights of Valour*, *Martial Masters*).
- **`taitofx.zip`**: Taito FX-1 System BIOS.
- **`namcoc70.zip` / `namco50.zip`**: Namco custom I/O microcontrollers.

### 2.3 Compressed Hunks of Data (CHD)
For laserdisc games (*Dragon's Lair*), CD-ROM arcade boards (Capcom CPS-3 *Street Fighter III*), and hard drive games (*Killer Instinct*, *San Francisco Rush*), raw disc images are stored in **CHD (Compressed Hunks of Data)** format.
- CHDs use FLAC for audio tracks and Deflate/LZMA for CD data sectors, delivering up to $60\%$ compression without quality loss.
- Must reside in a subfolder named identically to the parent ROM (e.g. `ROMs/Arcade/sfiii3/sfiii3.chd`).

---

## 3. Video Architecture: Raster CRT Timing & Vector Generators

### 3.1 Raster Scanning & Aspect Ratios
- **Horizontal Aspect (4:3)**: Standard landscape orientation (e.g. *Street Fighter II*, *Metal Slug*).
- **Vertical Orientation ("TATE" Mode - 3:4)**: The entire arcade CRT monitor was physically rotated 90 degrees in the wooden cabinet to maximize vertical playfield area (*Pac-Man*, *DonPachi*, *Galaga*, *Ikaruga*).
  - Emulators must provide hardware **rotation matrix transformations** ($90^\circ / 270^\circ$) to render TATE games on standard horizontal monitors with bezel art fill.

### 3.2 Vector Graphics Emulation
Early arcade classics (*Asteroids*, *Tempest*, *Star Wars Arcade*, *Battlezone*) did not use raster pixels or framebuffers. They used **Analog Vector Generators (AVG / DVG)**:
- Electron beams were steered directly across the CRT screen like an oscilloscope by modulating X/Y deflection amplifiers.
- Emulators simulate vector drawing by generating anti-aliased dynamic line segments in OpenGL/Vulkan with simulated phosphor persistence, beam bloom, and electron point intensity.

---

## 4. Arcade Controls & Input Mechanics

Arcade cabinets feature unique control interfaces that require specialized input mapping in software:

```mermaid
graph TD
    InputTypes["Arcade Input Types"] --> Digital["Digital Joysticks (4-Way vs 8-Way Restrictor Gates)"]
    InputTypes --> AnalogRotary["Optical Spinners & Trackballs (Arkanoid, Marble Madness)"]
    InputTypes --> Lightguns["Optical Lightguns (Area 51, Point Blank)"]
    InputTypes --> Mahjong["Matrix Keyboards (48-Key Japanese Mahjong Panels)"]
    
    Digital --> MapPad["Mapped to Modern D-Pad / Analog Sticks"]
    AnalogRotary --> MapMouse["Mapped to High-DPI Mouse Coordinates (Relative Delta)"]
    Lightguns --> MapAbsolute["Mapped to Screen Absolute Pointer / Wiimote / Sinden Gun"]
```

- **4-Way vs 8-Way Joysticks**: Games like *Pac-Man* or *Donkey Kong* fail if diagonal inputs are triggered. Emulators must implement a **Software 4-Way Restrictor Gate** that filters out simultaneous multi-axis states.
- **DIP Switches**: Physical micro-switches on the PCB configured via in-game menus to adjust coin pricing (1 coin = 1 credit), bonus lives thresholds, game difficulty ($1-8$), blood/violence toggles, and demo attract sounds.
