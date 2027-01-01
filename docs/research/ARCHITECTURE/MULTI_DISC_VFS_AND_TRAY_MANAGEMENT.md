# Multi-Disc Virtual Filesystems, Optical Subchannels & CD Tray Management

## 1. Executive Summary & Architecture Overview

Multi-disc optical media emulation across classic platforms (Sony PlayStation 1/2, Sega Saturn, Sega CD, Neo Geo CD, 3DO, PC-Engine CD) requires accurate simulation of the physical CD-ROM drive mechanical subsystems. Unlike single-ROM cartridge systems, optical media architectures feature dynamic disc insertion/ejection mechanics, spindle motor spin-up/spin-down latency, subcode/subchannel P-Q timecode addressing, table of contents (TOC) parsing, and hardware interrupt-driven CD-ROM drive controllers.

```mermaid
graph TD
    subgraph "Frontend Disc & Playlist Management"
        M3U[".m3u Master Playlist / Unified Save Router"]
        VFS["Virtual Disc Streamer (.chd / .cue / .bin / .pbp)"]
        UI["In-Game Disc Swapping Pause Overlay"]
    end

    subgraph "Libretro Extended Disc Control Interface (V1)"
        CB_Ext["retro_disk_control_ext_callback"]
        Eject["set_eject_state(bool)"]
        SetIdx["set_image_index(unsigned)"]
        Labels["get_image_label() / get_image_path()"]
    end

    subgraph "Emulated CD-ROM Hardware Subsystem (Core)"
        Drive["CD-ROM Mechanism State Machine (Open/Closed/Seeking)"]
        Regs["CD-ROM Controller Registers (0x1F801800 - 0x1F801803)"]
        SubQ["Subchannel P-Q Decoder & LibCrypt Decryption"]
        TOC["TOC / Track Descriptor Table"]
    end

    M3U --> VFS
    UI --> CB_Ext
    CB_Ext --> Eject & SetIdx & Labels
    Eject & SetIdx --> Drive
    Drive --> Regs
    VFS --> SubQ --> TOC
```

---

## 2. Libretro Disc Control API Specification

The Libretro standard provides two generations of disc management callbacks: the legacy interface (`RETRO_ENVIRONMENT_SET_DISK_CONTROL_INTERFACE`) and the extended interface (`RETRO_ENVIRONMENT_SET_DISK_CONTROL_EXT_INTERFACE`). Frontends must negotiate and support the extended interface to enable label inspection, path resolution, and seamless multi-disc switching.

```c
/* Extended Disc Control Interface (v1 - Modern Standard) */
struct retro_disk_control_ext_callback {
   bool (*set_eject_state)(bool ejected);
   bool (*get_eject_state)(void);
   unsigned (*get_image_index)(void);
   bool (*set_image_index)(unsigned index);
   unsigned (*get_num_images)(void);
   bool (*replace_image_index)(unsigned index, const struct retro_game_info *info);
   bool (*add_image_index)(void);
   bool (*set_initial_image)(unsigned index, const char *path);
   bool (*get_image_path)(unsigned index, char *path, size_t len);
   bool (*get_image_label)(unsigned index, char *label, size_t len);
};
```

---

## 3. Optical Media Tray State Machines & CD-ROM Controller Emulation

When a game prompts the player to change discs (e.g., at the end of Disc 1), the software polling loop inspects the CD-ROM controller status registers (`0x1F801800` - `0x1F801803`).

```mermaid
sequenceDiagram
    participant User as Player / UI
    participant FE as Frontend Disc Control
    participant Core as Core CD-ROM Subsystem
    participant Game as Emulated Game Engine

    Game->>Core: Issues CdlGetstat (0x01)
    Core-->>Game: Returns Status (ShellOpen = 0, Motor = 1)
    
    User->>FE: Request Disc Swap to Disc 2
    FE->>Core: ext_cb.set_eject_state(true)
    Core->>Core: Set Status Bit 4 (ShellOpen = 1), Motor = 0
    Core->>Game: Generates INT5 (Disc Error / Tray Opened)
    
    Game->>Game: Detects Tray Open; displays "Insert Disc 2"
    
    FE->>Core: ext_cb.set_image_index(1) (Disc 2)
    Core->>Core: Remap VFS Stream to Disc 2 image
    
    FE->>Core: ext_cb.set_eject_state(false)
    Core->>Core: Set Status Bit 4 (ShellOpen = 0), Motor = 1
    Core->>Game: Generates INT3 (Acknowledge) + INT2 (Complete)
    
    Game->>Core: Issues CdlReadN (0x06) / CdlSetloc (0x02)
    Core->>Core: Reads Disc 2 Volume Descriptor & Subchannel Q TOC
    Core-->>Game: Delivers Disc 2 Data Sectors
    Game->>Game: Resumes Gameplay without CPU reboot
```

---

## 4. Subchannel P-Q Timecode Parsing & LibCrypt Copy Protection

Every $2352\text{-byte}$ physical audio/data frame on a CD contains $98\text{ EFM symbols}$ dedicated to subchannel channels designated **P, Q, R, S, T, U, V, W**.

```
Channel Q Structure (96 Bits Total):
┌───────────┬──────────┬───────────┬─────────────┬──────────────┬──────────┬──────────────┬───────────┐
│ CONTROL   │ ADR      │ TNO       │ INDEX       │ REL-TIME     │ ZERO     │ ABS-TIME     │ CRC-16    │
│ (4 bits)  │ (4 bits) │ (8 bits)  │ (8 bits)    │ (24 bits)    │ (8 bits) │ (24 bits)    │ (16 bits) │
└───────────┴──────────┴───────────┴─────────────┴──────────────┴──────────┴──────────────┴───────────┘
```

Sony's **LibCrypt** protection (*Final Fantasy VIII/IX, MediEvil, Vagrant Story*) deliberately encodes non-standard timecode pulses and corrupt CRCs in the Subchannel Q data. The emulator verifies `.sbi` sidecar records or CHD v5 subchannel blocks to pass copy protection and execute disc transitions cleanly.
