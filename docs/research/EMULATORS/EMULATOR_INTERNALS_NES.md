# NES & Famicom Emulation Internals: Deep Architectural Specification

## 1. System Overview & Hardware Architecture

The Nintendo Entertainment System (NES) / Famicom is an 8-bit platform built on two primary custom chips manufactured by Ricoh: the **2A03 CPU/APU** and the **2C02 PPU**.

```mermaid
graph LR
    subgraph "NES Architecture"
        CPU["Ricoh 2A03 CPU<br/>(MOS 6502 Core @ 1.789773 MHz)"]
        APU["Audio Processing Unit<br/>(Integrated in 2A03)"]
        PPU["Ricoh 2C02 PPU<br/>(Pixel Processor @ 5.369318 MHz)"]
        RAM["2KB Internal SRAM<br/>($0000-$07FF)"]
        VRAM["2KB Internal VRAM<br/>(Nametables)"]
        Cart["Cartridge Board / Mapper<br/>(PRG-ROM, CHR-ROM/RAM)"]
    end
    
    CPU <--> RAM
    CPU <--> APU
    CPU <--> Cart
    CPU -- "MMIO ($2000-$2007)" --> PPU
    PPU <--> VRAM
    PPU <--> Cart
    PPU -- "NMI Line" --> CPU
    APU -- "IRQ Line" --> CPU
```

---

## 2. Central Processing Unit: Ricoh 2A03

### 2.1 CPU Core Specs & Quirks
- **Architecture**: Modified MOS Technology 6502 core clocked at $1.789773\text{ MHz}$ (NTSC) / $1.662607\text{ MHz}$ (PAL).
- **Decimal Mode Disabled**: The BCD (Binary Coded Decimal) arithmetic mode present in standard 6502 is physically disabled via cut silicon traces to avoid paying licensing royalties to MOS Technology. The `D` flag in the Status Register exists but does nothing during `ADC` / `SBC`.
- **Interrupts**:
  - `NMI` (Non-Maskable Interrupt): Triggered exclusively by the PPU during Vertical Blanking (VBlank) if enabled via `$2000` bit 7.
  - `IRQ` (Interrupt Request): Triggered by the APU frame counter or mapper hardware (e.g. MMC3 scanline counter).
  - `RESET`: System cold/warm boot vector.
- **Indirect JMP Bug**: A hardware bug in original 6502 silicon: `JMP ($xxFF)` fetches the target low byte from `$xxFF` and high byte from `$xx00` instead of `$xxFF + 1` (does not cross page boundary).

### 2.2 Memory Map
| Address Range | Size | Description |
| :--- | :--- | :--- |
| `$0000 - $07FF` | 2 KB | Internal Work RAM (Mirrored 3 times up to `$1FFF`) |
| `$2000 - $2007` | 8 Bytes | PPU MMIO Registers (Mirrored every 8 bytes up to `$3FFF`) |
| `$4000 - $4017` | 24 Bytes | APU & I/O Registers (Audio, OAM DMA `$4014`, Joypad ports) |
| `$4020 - $5FFF` | ~8 KB | Expansion ROM / Cartridge Board Registers (e.g. MMC5) |
| `$6000 - $7FFF` | 8 KB | Cartridge Save/Work PRG-RAM (Battery-backed) |
| `$8000 - $FFFF` | 32 KB | Cartridge PRG-ROM (Bankswitched via Mappers) |

---

## 3. Picture Processing Unit: Ricoh 2C02

The PPU generates composite video directly by reading tile patterns and nametables. It runs at exactly **3x the CPU clock** ($5.369318\text{ MHz}$ NTSC).

### 3.1 Rendering Timeline (Per-Scanline Mechanics)
A standard NTSC frame consists of **262 scanlines** of **341 PPU cycles (dots)** each:
- **Scanlines 0 - 239 (Active Display)**:
  - Cycles 1-256: Fetch 2 background tiles ahead into shift registers. Concurrently evaluates sprites for the *next* scanline.
  - Cycles 257-320: OAM fetches for up to 8 sprites visible on the next scanline.
  - Cycles 321-336: Prefetch first 2 tiles for the next scanline.
- **Scanline 240 (Post-Render)**: PPU rests; idle scanline.
- **Scanline 241 (VBlank Start)**:
  - Cycle 1: VBlank flag set in `$2002` bit 7. If NMI is enabled, NMI line pulled low.
- **Scanlines 242 - 260**: VBlank period (CPU uploads palettes, tile data, and OAM via DMA).
- **Scanline 261 (Pre-Render / Dummy)**:
  - Clears VBlank, Sprite 0 Hit, and Sprite Overflow flags.

### 3.2 Scrolling Architecture (`loopy_v` & `loopy_t`)
The PPU does not have simple X/Y scroll registers. Internally, it manages scrolling via two 15-bit registers (`v` = current VRAM address, `t` = temporary VRAM address) designed by reverse-engineer *loopy*:
```text
15-bit VRAM Address Structure:
yyy NN YYYYY XXXXX
||| || ||||| +++++-- Coarse X scroll (0-31 tiles)
||| || +++++-------- Coarse Y scroll (0-29 tiles)
||| ++-------------- Nametable select (0-3)
+++----------------- Fine Y scroll (0-7 pixels)
```
- `$2005` (1st write): Sets Coarse X and Fine X.
- `$2005` (2nd write): Sets Coarse Y and Fine Y.
- `$2006` (1st & 2nd writes): Loads 14-bit VRAM address directly into `t` and copies to `v`.

### 3.3 Sprite Evaluation & Sprite 0 Hit
- **Primary OAM**: 256 bytes (64 sprites $\times$ 4 bytes: Y, Tile Index, Attributes, X).
- **Secondary OAM**: 32 bytes (holds 8 sprites per scanline). If more than 8 sprites exist on a scanline, the **Sprite Overflow Flag** is set.
- **Sprite 0 Hit**: When non-transparent pixel of Sprite 0 overlaps a non-transparent background pixel, `$2002` bit 6 is set. Games use this for precise mid-screen raster splits (e.g. status bars in *Super Mario Bros.*).

---

## 4. Memory Mappers & Bank Switching

Cartridges house specialized discrete logic or ASICs called **Mappers** to overcome the 6502's 64KB address limit:

```mermaid
graph TD
    subgraph "MMC3 (Mapper 4) Architecture"
        IRQ_Counter[Scanline IRQ Counter]
        Bank_PRG[PRG-ROM Switcher: 8KB Banks]
        Bank_CHR[CHR-ROM Switcher: 1KB/2KB Banks]
        Mirror[Mirroring Selector: Horizontal / Vertical]
    end
    
    PPU_A12[PPU Address Line A12 Edge] --> IRQ_Counter
    IRQ_Counter -- "Counter == 0" --> TriggerIRQ[Pull CPU IRQ Low]
    CPU_Bus[CPU Writes to $8000-$FFFF] --> Bank_PRG & Bank_CHR & Mirror
```

1. **Mapper 0 (NROM)**: No mapper; direct 16KB/32KB PRG and 8KB CHR.
2. **Mapper 1 (MMC1)**: Serial shift register; configurable 16KB PRG banking, 4KB CHR banking, software mirroring.
3. **Mapper 4 (MMC3)**:
   - Uses PPU address line `A12` transitions to detect scanline boundaries.
   - Automatically decrements an internal 8-bit counter on every 0->1 transition of A12 (after $\ge 3$ PPU cycles low).
   - Generates CPU IRQs for rock-solid parallax scrolling and split-screen rendering.
4. **Mapper 5 (MMC5)**: High-end coprocessor; scanline hardware multiplier, 1MB PRG, expansion sound channels, per-tile palette selection.

---

## 5. Audio Processing Unit (APU)

Integrated directly into the 2A03, generating 5 native channels:
1. **Pulse 1 & Pulse 2**: 4 duty cycles (12.5%, 25%, 50%, 75%), volume envelope, pitch sweep unit.
2. **Triangle**: 32-step pseudo-sine wave (used for basslines and drums), linear counter.
3. **Noise**: 15-bit / 9-bit Linear Feedback Shift Register (LFSR) for white noise/percussion.
4. **DMC (Delta Modulation Channel)**: Reads 1-bit delta samples from PRG-ROM via DMA to modulate volume (used for voice samples and heavy percussion).

---

## 6. Implementation in High-Accuracy Cores (Mesen / FCEUmm)
- **Mesen**: Achieves cycle-level accuracy by interleaving CPU and PPU execution dot-by-dot. Features cycle-exact PPU sprite pipeline emulation, APU anti-aliasing resampling (blip-buf), and full support for over 250 NES mappers.
- **FCEUmm**: Fast, optimized scanline-based fallback core ideal for low-power ARM and embedded Linux devices.
