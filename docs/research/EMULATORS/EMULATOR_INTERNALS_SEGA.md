# Sega Hardware & Emulation Internals: Deep Architectural Specification

## 1. Sega Genesis / Mega Drive (16-Bit Architecture)

The Sega Genesis / Mega Drive is a dual-processor system combining a **Motorola 68000** for game logic and a **Zilog Z80** for dedicated audio synthesis.

```mermaid
graph TD
    subgraph "Sega Genesis Hardware"
        M68K["Motorola 68000 Main CPU<br/>(16/32-Bit @ 7.670453 MHz)"]
        Z80["Zilog Z80 Audio CPU<br/>(8-Bit @ 3.579545 MHz)"]
        VDP["Yamaha YM7101 / Custom VDP<br/>(Tile & Sprite Engine)"]
        YM2612["Yamaha YM2612 FM Synth<br/>(6-Channel OPN2 FM Engine)"]
        PSG["TI SN76489 PSG<br/>(4-Channel Square/Noise)"]
        M68K_RAM["64KB Main Work RAM"]
        Z80_RAM["8KB Audio RAM"]
        VRAM["64KB Video RAM"]
        CRAM["128B Color RAM (64 Colors)"]
        VSRAM["80B Vertical Scroll RAM"]
    end
    
    M68K <--> M68K_RAM
    M68K -- "Bus Request / Bank Register" --> Z80
    Z80 <--> Z80_RAM
    Z80 --> YM2612 & PSG
    M68K -- "Control Port ($C00004)" --> VDP
    VDP <--> VRAM
    VDP <--> CRAM
    VDP <--> VSRAM
```

### 1.1 Dual CPU Execution & Bus Arbitration
- **Motorola 68000**: Runs at $7.67\text{ MHz}$ (NTSC). Manages main game logic, collision detection, and feeds display commands to the VDP via memory-mapped I/O registers (`$C00000 - $C0001F`).
- **Zilog Z80**: Runs at $3.58\text{ MHz}$. Dedicated to updating audio chips and streaming PCM samples.
- **Bus Contention & Z80 Reset**:
  - The 68000 can pause the Z80 using the `BUSREQ` (Bus Request) and `RESET` lines at `$A11100` and `$A11200`.
  - When granted the bus, the 68000 can write music sequence data directly into the Z80's 8 KB RAM or configure the **Z80 Banking Register** (`$6000`) to point to 32 KB blocks of 68000 cartridge ROM.

### 1.2 Video Display Processor (VDP)
The Genesis VDP is a tile-based raster graphics processor that outputs $320 \times 224$ (40 cells) or $256 \times 224$ (32 cells) at $59.92\text{ Hz}$.

#### Graphics Layers & Scrolling:
1. **Plane A (Foreground)** & **Plane B (Background)**: Two scrollable tile planes supporting horizontal and vertical parallax scrolling.
2. **Window Plane**: Fixed non-scrolling layer used for HUDs and status bars.
3. **Sprites**: Up to 80 sprites on screen (max 20 per scanline). Sprites can be composite matrices ranging from $1 \times 1$ up to $4 \times 4$ tiles ($32 \times 32$ pixels).
4. **Scrolling Registers**:
   - **H-Scroll (in VRAM)**: Supports whole-screen scrolling, cell scrolling (every 8 lines), or line-by-line scrolling (used for pseudo-3D road/floor effects in *Sonic the Hedgehog* and *OutRun*).
   - **V-Scroll (in VSRAM)**: 40 10-bit words stored in internal VSRAM allowing 2-cell ($16\text{ pixel}$) column scrolling.
5. **Shadow & Highlight Mode**: An internal VDP blending mode that modulates pixel brightness, doubling color variety from 64 to 184 simultaneous colors.

### 1.3 Audio Subsystem: FM & PSG
- **Yamaha YM2612 (OPN2)**: 6 FM synthesizer channels (4 operators per channel with 8 selectable routing algorithms). Channel 6 can be switched to direct 8-bit DAC PCM playback for digitized speech and drum samples.
- **Texas Instruments SN76489 (PSG)**: 3 square wave tone generators + 1 white/periodic noise generator. Provides backwards compatibility with Sega Master System sound.

---

## 2. Sega CD (Mega-CD) & Sega 32X Add-Ons

```mermaid
graph TD
    subgraph "Sega CD Expansion"
        Sub68K["Secondary 68000 CPU (@ 12.5 MHz)"]
        ASIC["Custom Graphics ASIC<br/>(Affine Rotation & Scaling)"]
        PCM["Ricoh RF5C164 Audio Processor<br/>(8-Channel 16-Bit PCM @ 32 kHz)"]
        WordRAM["512KB Word RAM (Shared/Bankswitched)"]
        CDROM["1X CD-ROM Drive Controller"]
    end
    
    subgraph "Sega 32X Expansion"
        MasterSH2["Master Hitachi SH-2 32-Bit RISC (@ 23 MHz)"]
        SlaveSH2["Slave Hitachi SH-2 32-Bit RISC (@ 23 MHz)"]
        DualVDP["32X Super-VDP (32,768 Colors / Bitmaps)"]
        FrameBuf["256KB Framebuffer (Dual Bank)"]
    end
```

### 2.1 Sega CD (Mega-CD) Internals
- **Sub-CPU**: A second Motorola 68000 running at a faster $12.5\text{ MHz}$.
- **Graphics ASIC**: Hardware rasterizer capable of real-time bitmap scaling, rotation, and texture mapping into **Word RAM** (512 KB), which can then be transferred to the Genesis VDP via DMA.
- **Ricoh RF5C164 Sound Chip**: 8 independent PCM channels with stereo panning, hardware volume envelopes, and dedicated 64 KB PCM sound RAM.

### 2.2 Sega 32X Internals
- **Dual Hitachi SH-2 RISC CPUs**: Master and Slave processors clocked at $23.01\text{ MHz}$ communicating via shared memory and hardware semaphores.
- **32X VDP**: Overlays high-color 15-bit RGB bitmaps (32,768 colors) or run-length encoded textures directly over the Genesis VDP video signal.

---

## 3. Sega Saturn: Multi-Processor Architecture

The Sega Saturn is renowned as one of the most architecturally complex 32-bit consoles ever designed, utilizing **8 concurrent processors**.

```mermaid
graph TD
    subgraph "Sega Saturn Multi-Chip Architecture"
        MasterSH2["Master SH-2 32-Bit RISC (@ 28.6 MHz)"]
        SlaveSH2["Slave SH-2 32-Bit RISC (@ 28.6 MHz)"]
        SCU["System Control Unit (SCU)<br/>(Hardware DMA & Math DSP)"]
        VDP1["VDP1 Processor<br/>(Distorted Sprite / Quad 3D Rasterizer)"]
        VDP2["VDP2 Processor<br/>(Background Plane & 3D Voxel Engine)"]
        SoundCPU["Motorola 68EC000 Sound CPU (@ 11.3 MHz)"]
        SCSP["Yamaha YMF292 (SCSP) DSP<br/>(32-Channel PCM Audio Processor)"]
        WorkRAM["2MB High Work RAM"]
    end
    
    MasterSH2 <--> SCU
    SlaveSH2 <--> SCU
    SCU <--> WorkRAM
    SCU --> VDP1 & VDP2
    SoundCPU <--> SCSP
```

### 3.1 Dual SH-2 CPUs & SCU DSP
- Two Hitachi SH-2 32-bit RISC processors running at $28.63\text{ MHz}$.
- **System Control Unit (SCU)**: Manages 3 levels of high-speed DMA bus arbitration and includes a programmable fixed-point geometry DSP.

### 3.2 VDP1 (Sprite & Polygon Processor) vs VDP2 (Background Processor)
- **VDP1**: Renders textured quadrilaterals (distorted sprites). It does **not** render triangles natively; all 3D geometry is modeled as 4-sided polygon quads rendered into a 512 KB VRAM framebuffer.
- **VDP2**: The most powerful 2D plane generator of its era. Capable of displaying up to 5 simultaneous scrolling background planes with 24-bit true color, rotation, scaling, and per-line coefficient table transformations.

### 3.3 Saturn Custom Sound Processor (SCSP)
- **Yamaha YMF292**: 32 independent hardware audio channels capable of playing 16-bit PCM samples or 8-operator FM synthesis.
- Includes a dedicated internal 128-step DSP for real-time 3D spatial reverberation and multi-tap audio filtering.

---

## 4. Implementation in Cores: Genesis Plus GX, PicoDrive & Beetle Saturn
- **Genesis Plus GX**: Cycle-accurate C-based emulator for Master System, Game Gear, Genesis, and Sega CD. Accurate to individual scanline cycle timings and YM2612 operator phase accumulator states.
- **PicoDrive**: Highly optimized emulator with ARM assembly dynarecs, providing full support for the Genesis, Sega CD, and 32X.
- **Beetle Saturn / Kronos**: Beetle Saturn (Mednafen fork) delivers cycle-exact SH-2 dual-core synchronization, VDP1 quad rasterization, and VDP2 plane composition; Kronos provides hardware-accelerated OpenGL/Vulkan rendering paths.
