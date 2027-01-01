# Atari 2600 & 7800 Bankswitching Architectures & Coprocessor Hardware

## 1. Atari 2600 Architecture Limitations & Memory Map

The Atari 2600 (VCS) has a 13-bit address bus provided by the **MOS Technology 6507 CPU**, limiting direct physical memory addressing to **4 KB ($4096\text{ bytes}$)** mapped from `$1000` to `$1FFF`.

```mermaid
graph TD
    subgraph "6507 Physical Address Space (4 KB)"
        TIA_RAM["$0000 - $007F: TIA Registers (128 B)"]
        RIOT_RAM["$0080 - $00FF: 6532 RIOT RAM (128 B)"]
        RIOT_IO["$0280 - $029F: 6532 RIOT I/O & Timers"]
        ROM_SPACE["$1000 - $1FFF: Cartridge ROM Space (4 KB)"]
    end
```

To run larger games ($8\text{ KB}, 16\text{ KB}, 32\text{ KB}, 64\text{ KB}, 512\text{ KB}$), cartridge manufacturers engineered custom **Bankswitching hardware**. The emulator core must accurately detect and simulate the exact bankswitching logic for each title.

---

## 2. Master Bankswitching Schemes & Register Hotspots

### 2.1 Standard Atari Bankswitching Formats
| Scheme Name | Typical Size | Bank Size | Bank Count | Switch Trigger / Hotspots | Notable Games |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **2K (Linear)** | 2 KB | 2 KB | 1 | Direct Mirror across `$1000-$1FFF` | *Combat, Air-Sea Battle, Pong* |
| **4K (Linear)** | 4 KB | 4 KB | 1 | Flat single-bank addressing | *Donkey Kong, Pac-Man, Space Invaders* |
| **F8** | 8 KB | 4 KB | 2 | Accessing `$1FF8` (Bank 0) or `$1FF9` (Bank 1) | *Asteroids, Centipede, Missile Command* |
| **F6** | 16 KB | 4 KB | 4 | Accessing `$1FF6` - `$1FF9` (Banks 0 to 3) | *Pitfall II (graphics), Mario Bros., Q*bert* |
| **F4** | 32 KB | 4 KB | 8 | Accessing `$1FF4` - `$1FFB` (Banks 0 to 7) | *Fatal Run, Secret Quest* |
| **FE** | 8 KB | 4 KB | 2 | Monitored writes to `$01FE` / stack accesses | *Decathlon, Robot Tank* |
| **E0** | 8 KB | 1 KB | 8 | 3 sliceable 1KB windows via `$1FE0-$1FE7` | *Parker Brothers games (Frogger II, Star Wars)* |
| **3E / 3F** | Up to 512 KB | 2 KB | Up to 256 | Tigervision scheme with bank select byte at `$3E` / `$3F` | *Miner 2049er, Espial, Threshold* |
| **CV (Commavid)**| 2 KB + 1KB RAM| 2 KB | 1 | Built-in 1KB RAM mapped at `$1400-$17FF` | *Magicard, Video Life* |
| **UA** | 8 KB | 4 KB | 2 | Accessing `$0220` (Bank 0) / `$0240` (Bank 1) | *Grecian Formula games (Funky Fish)* |

---

## 3. Special Enhancement Coprocessors

### 3.1 DPC & DPC+ (David Crane / Activision Coprocessor)
Designed by David Crane for **Pitfall II: Lost Caverns**:
- **Hardware Music Synthesizer**: 3-channel square-wave music generator with independent pitch and waveform frequency counters, operating completely independent of the TIA.
- **Fast Display Fetchers**: Automatically calculates vertical sprite position offsets and graphics tables, reducing CPU overhead during scanline display.
- **DPC+ Extension**: Adds ARM Cortex-M0 processor simulation, 32KB ROM, and 4KB RAM, used in modern homebrew (*Stay Frosty 2, Circus Convoy*).

### 3.2 SuperCharger (AR - Arcadia / Starpath)
The SuperCharger plugged into the cartridge slot and connected to an external standard cassette tape player:
- **Hardware**: 6 KB of Fast High-Speed SRAM + custom BIOS ROM.
- **Multi-Load Pipeline**: Games (*Dragonstomper, Escape from the Mindmaster, Communist Mutants from Space*) loaded individual 6KB phases into RAM successively via audio tape signals.
- **Emulation Requirement**: The emulator core must provide Starpath BIOS firmware emulation (`bios_AR.bin`) and interpret `.wav` / multi-part ROM chunks.

---

## 4. Atari 7800 ProSystem Architecture & Maria GPU

```mermaid
graph TD
    subgraph "Atari 7800 ProSystem"
        Sally["Sally CPU (Modified 6502 @ 1.79 MHz)"]
        Maria["MARIA GPU / DMA Display Processor (@ 7.16 MHz)"]
        TIA["TIA Sound & Retro Compatibility Unit"]
        RAM["4 KB Main RAM"]
        ROM["Cartridge Space (Up to 512 KB with Bankswitching)"]
    end
    
    Sally <--> RAM
    Sally -- "Display Lists" --> Maria
    Maria -- "Direct Video Signal (RGB)" --> Display["Color Composite / RF"]
    Sally <--> TIA
```

### 4.1 MARIA DMA Display Lists
- Unlike the 2600 where the CPU races the electron beam every scanline, the Atari 7800 **MARIA GPU halts the CPU via DMA** and processes **Display List Headers (DLHs)** directly from memory.
- Renders up to 100 hardware sprites per frame in $160 \times 240$ or $320 \times 240$ resolution across 256 colors.
- **Encryption Security**: Original 7800 hardware executed a RSA-like digital signature check during boot. The `prosystem_libretro.so` core bypasses the hardware lock or executes the verified 7800 BIOS ROM (`7800_bios.bin`).
