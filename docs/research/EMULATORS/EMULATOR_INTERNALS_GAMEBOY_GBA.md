# Game Boy, GBC & GBA Emulation Internals: Deep Architectural Specification

## 1. Game Boy & Game Boy Color (DMG / CGB)

The Game Boy architecture is built around a custom hybrid 8-bit core: the **Sharp LR35902**, paired with a dedicated tile-based LCD video controller.

```mermaid
graph TD
    subgraph "Game Boy (DMG / CGB) Hardware"
        CPU["Sharp LR35902 CPU<br/>(Z80/8080 Hybrid @ 4.19 / 8.38 MHz)"]
        PPU["LCD Video Controller<br/>(160x144 LCD @ 59.7 FPS)"]
        APU["DMG 4-Channel Sound Generator"]
        WRAM["8KB / 32KB Work RAM"]
        VRAM["8KB / 16KB Video RAM"]
        Cart["Cartridge (MBC1 - MBC5 + RTC)"]
    end
    
    CPU <--> WRAM
    CPU <--> APU
    CPU <--> Cart
    CPU -- "MMIO ($FF00-$FF7F)" --> PPU
    PPU <--> VRAM
    PPU -- "VBlank / STAT IRQ" --> CPU
```

### 1.1 Sharp LR35902 CPU Architecture
- **Instruction Set**: Hybrid between Intel 8080 and Zilog Z80.
  - Omits Z80 index registers (`IX`, `IY`), shadow register set (`AF'`, `BC'`, `DE'`, `HL'`), and I/O port instructions (`IN`, `OUT`).
  - Adds specialized 16-bit auto-increment/decrement instructions (`LD A, [HL+]`, `LD A, [HL-]`) and high-RAM access (`LDH A, [C]`, `LDH A, [$FF00+n]`).
- **Clock Speed**:
  - **DMG**: $4.194304\text{ MHz}$ ($1.048576\text{ MHz}$ machine cycle / 4 clock ticks per M-cycle).
  - **CGB (Game Boy Color)**: Supports software-switchable **Double Speed Mode** ($8.388608\text{ MHz}$) controlled via the `KEY1` register (`$FF4D`).

### 1.2 PPU Scanline Pipeline & LCD Controller
The display is $160 \times 144$ pixels refreshed at $59.73\text{ Hz}$ across **154 scanlines** (144 active + 10 VBlank):
```text
Scanline Execution Timeline (456 Dots / Clock Cycles per Scanline):
[ Mode 2: OAM Search ] -> [ Mode 3: Pixel Transfer ] -> [ Mode 0: HBlank ]
  (80 Dots)                 (172 - 289 Dots)               (87 - 204 Dots)
```
- **Mode 2 (OAM Search)**: CPU cannot access OAM memory (`$FE00-$FE9F`). Evaluates up to 10 sprites for the scanline.
- **Mode 3 (Pixel Transfer)**: PPU fetches background and sprite pixels via an internal **Pixel FIFO** queue. CPU cannot access VRAM or OAM.
- **Mode 0 (HBlank)**: CPU has free access to VRAM/OAM. HDMA (CGB) executes here.
- **Mode 1 (VBlank - Scanlines 144-153)**: VBlank interrupt fired; full memory access.
- **STAT Interrupt Bug**: Hardware glitch where changing STAT register configuration while certain interrupt conditions are asserted can trigger spurious false interrupts.

### 1.3 Memory Bank Controllers (MBC)
- **MBC1**: Up to 2 MB ROM / 32 KB RAM. Supports 16KB PRG banking and 8KB RAM banking with banking mode switching (2MB ROM vs 32KB RAM mode).
- **MBC2**: Up to 256 KB ROM with 512 $\times$ 4-bit integrated nibble RAM.
- **MBC3**: Supports up to 2 MB ROM, 32 KB RAM, and an integrated hardware **Real-Time Clock (RTC)** with second, minute, hour, day counters (*Pokémon Gold/Silver*).
- **MBC5**: Up to 8 MB ROM / 128 KB RAM. Allows 2-byte ROM bank switching without MBC1's mirroring quirks.

---

## 2. Game Boy Advance (GBA / AGB)

The Game Boy Advance is a 32-bit handheld featuring a high-performance RISC processor: the **ARM7TDMI**.

```mermaid
graph TD
    subgraph "Game Boy Advance (AGB) Hardware"
        ARM["ARM7TDMI 32-bit RISC CPU<br/>(@ 16.777216 MHz)"]
        IWRAM["32KB Internal Work RAM<br/>(32-bit wide, 0 waitstates)"]
        EWRAM["256KB External Work RAM<br/>(16-bit wide, 2+1 waitstates)"]
        VRAM["96KB Video RAM"]
        OAM["1KB Object Attribute Memory"]
        PPU["2D Matrix Video Controller<br/>(240x160 @ 59.73 Hz)"]
        SOUND["DirectSound DMA Engine<br/>+ Legacy DMG APU"]
        ROM["Game Pak ROM<br/>(Up to 32MB, 16-bit bus)"]
    end
    
    ARM <--> IWRAM
    ARM <--> EWRAM
    ARM <--> ROM
    ARM -- "DMA / MMIO" --> PPU
    PPU <--> VRAM
    PPU <--> OAM
    ARM -- "DMA FIFO" --> SOUND
```

### 2.1 ARM7TDMI Processor & Memory Hierarchy
- **Architecture**: 32-bit RISC with a 3-stage instruction pipeline (Fetch, Decode, Execute). Clocked at $16.777216\text{ MHz}$.
- **Dual Instruction Sets**:
  - **ARM State (32-bit instructions)**: Full access to 16 32-bit registers (`R0-R15`), conditional execution on all opcodes.
  - **Thumb State (16-bit compressed instructions)**: High code density; decodes into ARM instructions internally with minimal execution penalty.
- **Memory Waitstates & Bus Widths**:
  - **IWRAM (`$03000000`)**: 32 KB on a 32-bit internal data bus with **0 waitstates** (1 cycle access for 32-bit words). Critical routines and interrupt handlers are copied here.
  - **EWRAM (`$02000000`)**: 256 KB on a 16-bit external bus with **$2+1$ waitstates** (3 cycles for 16-bit, 6 cycles for 32-bit).
  - **Game Pak ROM (`$08000000`)**: 16-bit bus with configurable waitstates ($4+2$, $3+1$, etc.) and prefetch buffer acceleration.

### 2.2 GBA Picture Processing Unit (PPU)
Outputs $240 \times 160$ pixels at $59.73\text{ Hz}$ across **228 scanlines** (160 active + 68 VBlank).

#### Video Modes:
- **Tiled Background Modes (0 - 2)**:
  - **Mode 0**: 4 text background layers (`BG0-BG3`).
  - **Mode 1**: 2 text layers (`BG0-BG1`) + 1 affine rotation/scaling layer (`BG2`).
  - **Mode 2**: 2 affine rotation/scaling layers (`BG2-BG3`).
- **Bitmap Framebuffer Modes (3 - 5)**:
  - **Mode 3**: $240 \times 160$ 16-bit direct RGB555 single buffer.
  - **Mode 4**: $240 \times 160$ 8-bit palette indexed dual buffer (page flipping).
  - **Mode 5**: $160 \times 128$ 16-bit direct RGB555 dual buffer.

#### Affine Sprite Transformations:
- **128 Hardware Sprites (OAM)**: Sprites can be normal or affine.
- Affine sprites utilize 4 16-bit matrix parameters ($P_A, P_B, P_C, P_D$) stored in OAM to perform real-time arbitrary rotation and non-uniform 2D scaling on each object.

### 2.3 Audio Subsystem: DirectSound & DMG Sound
- **Legacy DMG APU**: Complete 4-channel sound chip for backwards compatibility.
- **DirectSound Channels (A & B)**:
  - 8-bit signed PCM DMA playback.
  - Fed by automated hardware DMA channels (DMA1 / DMA2) connected to ring buffers (FIFOs) triggered by hardware Timers (Timer 0 / Timer 1).
  - Outputs directly to digital PWM audio mix.

### 2.4 Cartridge Save Hardware Protocols
- **SRAM (32 KB)**: Standard memory-mapped byte access (`$0E000000`).
- **EEPROM (512 Bytes / 8 KB)**: Serial bit-stream protocol over DMA/MMIO with read/write command framing.
- **Flash ROM (64 KB / 128 KB)**: Serial bankswitched command state machines (Panasonic/Macronix/SST command sequences: `$AA` -> `$55` -> Command Byte).
- **RTC (Real Time Clock)**: Seiko S-35180 bit-serial protocol via GPIO pins for daily in-game events (*Pokémon Ruby/Sapphire/Emerald*).

---

## 3. Implementation in Cores: mGBA & Gambatte
- **mGBA**: Highly accurate C-based emulator. Uses an event-scheduler timing engine to synchronize CPU instructions with PPU cycles, DMA transfers, and audio FIFOs down to single clock ticks. Implements complete ARM/Thumb cycle counts and memory bus waitstate penalties.
- **Gambatte**: Cycle-exact Game Boy / GBC emulator. Emulates accurate pixel FIFO timings, PPU STAT bugs, and audio bandlimited synthesis.
