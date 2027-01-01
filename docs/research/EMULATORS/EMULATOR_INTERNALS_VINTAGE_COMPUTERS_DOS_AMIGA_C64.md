# Microcomputer & Vintage PC Emulation Internals: C64, Amiga & MS-DOS

## 1. Commodore 64 (C64) Architecture & Hardware Quirks

The Commodore 64 is an 8-bit microcomputer engineered by Commodore Semiconductor Group (MOS Technology).

```mermaid
graph TD
    subgraph "Commodore 64 Architecture"
        CPU["MOS 6510 CPU (@ 0.985 MHz PAL / 1.023 MHz NTSC)<br/>(Integrated On-Chip 6-Bit I/O Port at $00/$01)"]
        VIC["MOS 6567/6569 (VIC-II) Video Chip<br/>(320x200 Video, 8 Hardware Sprites, Bad Lines)"]
        SID["MOS 6581/8580 (SID) Sound Chip<br/>(3 Analog Synthesizer Voices + Resonant Filter)"]
        CIA1["MOS 6526 (CIA 1: Keyboard & Gamepad Matrix)"]
        CIA2["MOS 6526 (CIA 2: VIC Banking & IEC Bus)"]
        RAM["64KB Dynamic RAM"]
    end
    
    CPU <--> RAM
    CPU -- "Bankswitch Port ($01)" --> VIC & SID & CIA1 & CIA2
    VIC <--> RAM
    CIA2 -- "IEC Serial Bus" --> Drive1541["Commodore 1541 Floppy Drive<br/>(Autonomous 6502 Sub-Computer)"]
```

### 1.1 CPU Memory Management: Port Registers `$00` and `$01`
- The MOS 6510 integrates an on-chip 6-bit parallel I/O port at `$0000` (Data Direction) and `$0001` (Data Register).
- Writing bit patterns to `$01` instantly bankswitches between **64KB RAM**, **BASIC ROM** (`$A000-$BFFF`), **KERNAL ROM** (`$E000-$FFFF`), and **I/O Memory** (`$D000-$DFFF`).

### 1.2 VIC-II Video Chip & "Bad Lines"
- **Bad Line Phenomenon**: On scanlines where character rows start (every 8th raster line in active display), the VIC-II halts the 6510 CPU for **40-43 clock cycles** to fetch 40 character pointer bytes directly from RAM.
- **Raster Splits & FLI (Flexible Line Interpretation)**: Demomakers exploit Bad Lines by altering `$D011` mid-frame to create multicolor high-resolution graphics and infinite hardware sprites.

### 1.3 Sound Interface Device (MOS 6581 / 8580 SID)
- 3 independent audio oscillators (Sawtooth, Triangle, Variable Pulse with PWM, White Noise).
- **Analog Resonant Multi-Mode Filter**: Low-pass, high-pass, and band-pass filters with hardware resonance.
- **Analog Distortion Quirks**: The original 6581 silicon had non-linear analog FET distortion and a volume-register DC offset glitch (exploited to play 4-bit digitized PCM samples by writing rapidly to register `$D418`).

### 1.4 True Drive 1541 Emulation
- The Commodore 1541 floppy drive is **a standalone computer** containing its own MOS 6502 CPU ($1\text{ MHz}$), 2 KB RAM, and dual MOS 6522 VIA controllers communicating over a slow bit-serial IEC bus. Accurate C64 emulators (*VICE*) must run two distinct 6502 CPU cores concurrently in lockstep.

---

## 2. Commodore Amiga (OCS / ECS / AGA Chipset)

The Amiga is a multi-coprocessor platform pairing a **Motorola 68000/68020/68040 CPU** with custom ASICs (**Agnus**, **Denise**, and **Paula**).

```mermaid
graph TD
    subgraph "Commodore Amiga Custom Chipset"
        M68K["Motorola 68000 / 68020 / 68040 CPU"]
        
        subgraph Agnus["Agnus / Alice (Memory & DMA Arbiter)"]
            Blitter["The Blitter (High-Speed 2D Block Transfer & Line Draw)"]
            Copper["The Copper (Synchronized Display List Co-Processor)"]
        end
        
        subgraph Denise["Denise / Lisa (Video Generator)"]
            Playfields["Dual Scrollable Bitplane Playfields"]
            HAM["HAM-6 / HAM-8 (Hold-And-Modify True Color)"]
            Sprites["8 Hardware Sprites with Color Clashing Support"]
        end
        
        subgraph Paula["Paula (Audio & I/O Controller)"]
            Audio4Ch["4-Channel 8-Bit DMA Audio Engine (@ 28 kHz)"]
            FloppyMFM["Floppy Disk MFM Bitstream Controller"]
        end
        
        ChipRAM["512KB - 2MB Shared Chip RAM"]
        FastRAM["Expanded Fast RAM (CPU Exclusive)"]
    end
    
    M68K <--> FastRAM
    M68K <--> Agnus
    Agnus <--> ChipRAM
    Blitter <--> ChipRAM
    Copper <--> ChipRAM
    Denise <--> ChipRAM
    Paula <--> ChipRAM
```

### 2.1 The Copper & The Blitter
- **The Copper (Co-Processor)**: A dedicated state machine with only 3 instructions (`MOVE`, `WAIT`, `SKIP`). It synchronizes directly with the CRT electron beam, altering hardware registers at exact pixel positions to create rainbow sky gradients (Copper lists) with zero CPU overhead.
- **The Blitter**: Hardware block transfer engine. Capable of copying, rotating, and drawing lines between 3 source bitplane channels ($A, B, C$) and 1 destination channel ($D$) using any of **256 programmable Boolean logic minterms**.

### 2.2 Hold-And-Modify (HAM Mode)
- **HAM-6 (OCS)** / **HAM-8 (AGA)**: Special video modes that display 4,096 (OCS) or 16.7 million (AGA) simultaneous colors on screen.
- Rather than indexing a palette, each pixel can either select a base palette entry OR modify the Red, Green, or Blue component of the *immediately preceding pixel*, enabling photo-realistic rendering in 1985.

---

## 3. MS-DOS & PC Architecture (DOSBox-Pure / DOSBox-Staging)

Emulating the x86 PC ecosystem requires virtualizing decades of evolving hardware standards:

```mermaid
graph LR
    subgraph "MS-DOS Virtual Platform"
        x86["x86 CPU Core (Real Mode 8086 -> Protected Mode Pentium)"]
        DPMI["DPMI / DOS4GW (32-Bit Flat Protected Mode Extender)"]
        
        subgraph VideoGraphics["Video Display Adapters"]
            CGA["CGA (Composite Artifacting)"]
            EGA["EGA (16 Colors)"]
            VGA["VGA Mode 13h (320x200x256) & Mode X"]
            VESA["VESA VBE 2.0 (High-Res True Color)"]
        end
        
        subgraph SoundCards["Audio Hardware"]
            SB16["Sound Blaster 16 (DSP & OPL3 FM Synth)"]
            GUS["Gravis UltraSound (GUS 32-Voice Wavetable)"]
            MT32["Roland MT-32 / General MIDI (MPU-401)"]
        end
    end
    
    x86 <--> DPMI
    x86 --> VideoGraphics
    x86 --> SoundCards
```

### 3.1 Memory Partitioning: Real Mode vs Protected Mode
- **Conventional Memory ($0-640\text{ KB}$)**: DOS applications execute in Real Mode. Managing device drivers (`HIMEM.SYS`, `EMM386.EXE`) in Upper Memory Blocks (UMBs) was required to free conventional RAM.
- **DOS/4GW & DPMI (Protected Mode)**: Mid-90s PC gaming (*Doom*, *Quake*, *Duke Nukem 3D*) introduced 32-bit flat protected mode memory access, executing directly on virtual 386/486/Pentium paging tables.

### 3.2 Sound Hardware Virtualization
- **Sound Blaster 16**: Virtualizes the Yamaha **YM3812 (OPL2)** / **YMF262 (OPL3)** 18-channel FM synth alongside 8/16-bit DMA PCM audio channels.
- **Gravis UltraSound (GUS)**: Emulates the GF1 wavetable synthesis ASIC with onboard sample RAM.
- **Roland MT-32 & SC-55**: Intercepts MPU-401 MIDI byte streams and synthesizes high-end orchestral soundtracks via embedded SoundFonts or external hardware emulators (*Munt*).
