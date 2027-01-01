# Atari Hardware & Early Console Emulation Internals (2600, 7800, Lynx & Jaguar)

## 1. Atari 2600 (VCS): "Racing the Beam" Architecture

The Atari 2600 (1977) represents one of the most minimalist computer architectures ever conceived. It has **no video framebuffer**, **no VRAM**, and only **128 bytes of RAM**.

```mermaid
graph TD
    subgraph "Atari 2600 Minimal Hardware"
        CPU["MOS 6507 CPU (@ 1.19 MHz)<br/>(6502 with 13 Address Lines = 8KB Max)"]
        RIOT["MOS 6532 (RIOT: 128 Bytes RAM + Timer + I/O Ports)"]
        TIA["Television Interface Adaptor (TIA)<br/>(Video Generator + Audio + Collision Registers)"]
        Cart["Cartridge ROM (2KB - 4KB / Bankswitched)"]
    end
    
    CPU <--> RIOT
    CPU <--> Cart
    CPU -- "Cycle-Exact Register Writes" --> TIA
    TIA --> CRTBeam["Direct Electron Beam Modulation"]
```

### 1.1 "Racing the Beam" Mechanics
- **No Framebuffer**: Because there is no video memory, the 6507 CPU must compute and write graphical data to the TIA registers **in real-time while the CRT electron beam is physically traveling across each scanline**.
- **Timing Constraints**:
  - One scanline takes **228 TIA color clocks** ($76\text{ CPU cycles}$).
  - The CPU writes to the `WSYNC` (Wait for Sync) register to halt execution until the electron beam reaches the horizontal blanking period (HBlank), then has exactly $76$ cycles to update the Player, Missile, and Playfield registers before the beam paints the screen.

### 1.2 TIA Graphical Objects & Playfield
- **20-bit Playfield (`PF0`, `PF1`, `PF2`)**: Spans half the screen ($80\text{ pixels}$ wide, repeated or mirrored across the other half).
- **Two 8-pixel Players (`GRP0`, `GRP1`)** with horizontal position strobe registers (`RESP0`, `RESP1`) and fine horizontal motion registers (`HMP0`, `HMP1`).
- **Two 1-pixel Missiles (`ENAM0`, `ENAM1`)** and one **Ball (`ENABL`)**.
- **Hardware Collision Registers (`CXM0P`, `CXP0FB`, etc.)**: Hardwired silicon gates detect when object pixels overlap during rendering, setting collision flags instantly without software hit-testing.

---

## 2. Atari 7800 & The MARIA Graphics Processor

```mermaid
graph LR
    CPU7800["Sally CPU (6502 + HALT line @ 1.79 MHz)"] --> BusArbiter["Bus Controller"]
    BusArbiter --> MARIA["MARIA Graphics Processor (7.16 MHz)"]
    MARIA --> DisplayList["Display List Memory Buffer in RAM"]
    MARIA --> Screen["Up to 100 Sprites / Scanline without Flicker"]
```

- **MARIA Graphics Processor**: Unlike the 2600, the 7800 features the powerful **MARIA** custom chip.
- Uses **DMA-driven Display Lists**: The CPU builds a list of sprite pointers in RAM during VBlank; MARIA automatically takes control of the memory bus on each scanline, rendering dozens of sprites simultaneously with hardware scaling and palette swapping.

---

## 3. Atari Lynx (World's First Color Handheld - 1989)

Engineered by the creators of the Amiga (RJ Mical & Dave Needle), the Lynx was decades ahead of its time:

```mermaid
graph TD
    subgraph "Atari Lynx Hardware"
        Mikey["Mikey VLSI Chip<br/>• MOS 65SC02 CPU (@ 16 MHz)<br/>• 4-Channel Stereo Audio<br/>• Video Timing & LCD Driver"]
        Suzy["Suzy VLSI 16-Bit Graphics Coprocessor (@ 16 MHz)<br/>• Hardware Sprite Engine<br/>• Real-Time Arbitrary Scaling & Rotation<br/>• Mathematical Hardware Multiplier/Divider"]
        RAM["64KB Fast DRAM"]
    end
    
    Mikey <--> RAM
    Suzy <--> RAM
    Suzy --> LCD["Backlit 160x102 Color LCD"]
```

- **Suzy 16-bit Math & Graphics Coprocessor**:
  - Performs real-time **hardware polygon scaling, distortion, shearing, and rotation** on arbitrary sprite matrices.
  - Features high-speed $16\text{-bit} \times 16\text{-bit} \rightarrow 32\text{-bit}$ hardware multiplication, enabling smooth pseudo-3D flight simulators and racing games (*Blue Lightning*, *Checkered Flag*) in 1989.

---

## 4. Atari Jaguar ("64-Bit" Multi-Chip Architecture)

```mermaid
graph TD
    subgraph "Atari Jaguar Architecture"
        M68K["Motorola 68000 CPU (@ 13.295 MHz)<br/>(System Manager & Game Controller I/O)"]
        
        subgraph Tom["'Tom' VLSI Graphics Chip (26.59 MHz)"]
            GPU32["32-Bit RISC Graphics Processor (GPU)"]
            ObjProc["64-Bit Object Processor (Hardware Video Mixer)"]
            Blitter64["64-Bit Blitter Engine (Z-Buffering & Gouraud Shading)"]
        end
        
        subgraph Jerry["'Jerry' VLSI Sound Chip (26.59 MHz)"]
            DSP32["32-Bit RISC Digital Signal Processor (Audio/CD-ROM)"]
            Wavetable["16-Bit CD-Quality Stereo Sound"]
        end
        
        DRAM["2MB 64-Bit Fast Page DRAM"]
    end
    
    M68K <--> DRAM
    Tom <--> DRAM
    Jerry <--> DRAM
```

- **Tom (Graphics)**: Integrates a 32-bit RISC GPU with its own 4KB internal SRAM, an Object Processor that builds scanlines dynamically from display list objects (bitmaps, RLE compressed textures, scaled sprites), and a 64-bit hardware Blitter capable of 3D Gouraud shading and depth comparison.
- **Jerry (Audio)**: 32-bit RISC DSP executing real-time audio synthesis and FM/wavetable decompression.
- **Emulation in BigPEmu**: Modern emulator utilizing x86-64 SIMD dynamic recompilation across all 5 chips simultaneously.
