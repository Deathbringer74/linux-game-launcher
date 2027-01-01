# Console Enhancement Coprocessors, DSPs & Expansion Silicon

## 1. Super Nintendo Entertainment System (SNES) Coprocessor Matrix

The SNES architecture allowed game publishers to solder auxiliary microprocessors, graphics engines, and math coprocessors directly onto the cartridge PCB to extend the console's baseline capabilities.

```mermaid
graph TD
    subgraph "SNES Cartridge PCB"
        ROM["Cartridge ROM"]
        CoProc["Custom Coprocessor<br/>(Super FX / SA-1 / DSP-1 / S-DD1 / Cx4)"]
        BWRAM["Battery-Backed SRAM / BW-RAM"]
    end
    
    subgraph "SNES Main Console"
        CPU["Ricoh 5A22 CPU (@ 3.58 MHz)"]
        SPPU["S-PPU1 & S-PPU2 (Graphics)"]
        SMP["SPC700 Sound DSP"]
    end
    
    CPU <== "Cartridge Bus (A-Bus / B-Bus)" ==> CoProc
    CoProc <--> ROM
    CoProc <--> BWRAM
```

### 1.1 SNES Cartridge Coprocessor Master Inventory
| Coprocessor | Base Technology | Clock Speed | Primary Functions | Key Games | Emulation Engine |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Super FX (GSU-1)** | Argonaut MARIO RISC | 10.74 MHz | 3D flat-shaded polygon rasterizer, pixel cache | *Star Fox, Dirt Trax FX, Vortex* | `snes9x` / `bsnes` |
| **Super FX 2 (GSU-2)**| Argonaut MARIO RISC | 21.47 MHz | 3D texture mapping, 2D scaling/rotation sprite cache | *Yoshi's Island, Doom, Winter Gold* | `snes9x` / `bsnes` |
| **SA-1** | Custom 65C816 Core | 10.74 MHz | Concurrent secondary CPU, memory interleaving, math engine | *Super Mario RPG, Kirby Super Star, Kirby's Dream Land 3* | `snes9x` / `bsnes` |
| **DSP-1 / 1A / 1B** | NEC $\mu$PD77C25 Fixed-Point | 8.0 MHz | 3D affine perspective math, Mode 7 coordinate transforms | *Super Mario Kart, Pilotwings, Ace o Nerae!* | `snes9x` / `bsnes` |
| **DSP-2** | NEC $\mu$PD77C25 Fixed-Point | 8.0 MHz | Bitplane dynamic character conversion, scaling | *Dungeon Master* | `snes9x` / `bsnes` |
| **DSP-3** | NEC $\mu$PD77C25 Fixed-Point | 8.0 MHz | AI pathfinding and Japanese Shogi decision algorithms | *SD Gundam GX* | `snes9x` / `bsnes` |
| **DSP-4** | NEC $\mu$PD77C25 Fixed-Point | 8.0 MHz | Dynamic 3D track elevation and curve projection | *Top Gear 3000* | `snes9x` / `bsnes` |
| **S-DD1** | Custom ASIC Decompressor | Bus Speed | Real-time hardware Huffman/arithmetic bitstream decompression | *Star Ocean, Street Fighter Alpha 2* | `snes9x` / `bsnes` |
| **SPC7110** | MegaChips ASIC | 21.47 MHz | High-ratio data decompression + Real-Time Clock (RTC) | *Far East of Eden Zero, Momotaro Dentetsu Happy* | `snes9x` / `bsnes` |
| **Cx4** | Capcom Math Coprocessor | 20.0 MHz | Wireframe 3D object rotation, line drawing | *Mega Man X2, Mega Man X3* | `snes9x` / `bsnes` |
| **ST010 / ST011** | SETA DSP Coprocessor | 10.0 MHz | 3D racing vehicle physics, Shogi AI decision engine | *F1 Race of Champions, Hayazashi Nidan Morita Shogi* | `snes9x` / `bsnes` |
| **ST018** | Hitachi ARMv3 Core | 21.47 MHz | 32-bit high-speed AI logic processing | *Hayazashi Nidan Morita Shogi 2* | `snes9x` / `bsnes` |
| **OBC1** | Object Base Controller | Bus Speed | Sprite manipulation and offset management | *Metal Combat: Falcon's Revenge* | `snes9x` / `bsnes` |

---

## 2. Sega Genesis / Mega Drive Cartridge Coprocessors

### 2.1 Sega Virtua Processor (SVP)
- **Architecture**: Samsung **SSP1601 16-bit Fixed-Point DSP** running at **23.0 MHz**.
- **Performance**: Renders **9,000 flat-shaded polygons per second** directly into a 128KB Dual-Port Dynamic RAM (DRAM), which the Genesis VDP transfers to VRAM during V-Blank.
- **Game**: *Virtua Racing* (1994).
- **Emulation**: Handled natively in `genesis_plus_gx_libretro.so` and `picodrive_libretro.so` via SSP1601 JIT and interpreter engines.

### 2.2 Codemasters J-Cart
- Features **two standard 9-pin controller ports built directly into the front of the plastic cartridge housing**, allowing 4-player multiplayer without needing a Sega Team Player multitap adapter.
- Games: *Micro Machines 2: Turbo Tournament, Micro Machines '96, Pete Sampras Tennis, Super Skidmarks*.

---

## 3. NES & Famicom Expansion Audio Silicon

In Japan, the Famicom cartridge connector routed external analog audio lines through pins 45 and 46 directly into the console's sound mixer, allowing cartridge ASICs to generate custom audio synthesis alongside the Ricoh 2A03 APU.

```mermaid
graph LR
    subgraph "Cartridge Expansion Audio"
        VRC6["Konami VRC6 (2 Pulse + 1 Sawtooth)"]
        VRC7["Konami VRC7 (6-Channel YM2413 FM Synth)"]
        MMC5["Nintendo MMC5 (2 Pulse + 1 PCM Channel)"]
        Sunsoft5B["Sunsoft 5B (YM2149 SSG 3-Channel Audio)"]
        Namco163["Namco 163 (8-Channel Wavetable Audio)"]
    end
    
    subgraph "Famicom Hardware"
        APU["Ricoh 2A03 Built-in APU (5 Channels)"]
        Mixer["Analog Audio Mixer Circuit"]
    end
    
    VRC6 -- "Pin 45/46" --> Mixer
    VRC7 -- "Pin 45/46" --> Mixer
    MMC5 -- "Pin 45/46" --> Mixer
    Sunsoft5B -- "Pin 45/46" --> Mixer
    Namco163 -- "Pin 45/46" --> Mixer
    APU --> Mixer
    Mixer --> TV["TV Audio Output"]
```
