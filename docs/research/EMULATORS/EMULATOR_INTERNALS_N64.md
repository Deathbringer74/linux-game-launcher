# Nintendo 64 Emulation Internals: Deep Architectural Specification

## 1. System Overview & Hardware Architecture

The Nintendo 64 (N64) is a unified-memory 64-bit platform featuring two primary ASICs: the **NEC VR4300 CPU** and the Silicon Graphics (SGI) **Reality Co-Processor (RCP)**.

```mermaid
graph TD
    subgraph "Nintendo 64 Architecture"
        CPU["NEC VR4300 64-Bit MIPS CPU<br/>(@ 93.75 MHz)"]
        RDRAM["Unified RDRAM (4MB / 8MB)<br/>(9-bit Rambus Bus @ 250 MHz)"]
        
        subgraph RCP["SGI Reality Co-Processor (RCP @ 62.5 MHz)"]
            RSP["Reality Signal Processor (RSP)<br/>(Vector SIMD + Scalar Core)"]
            RDP["Reality Display Processor (RDP)<br/>(Rasterizer + TMEM + Blender)"]
            MI["Memory Interface (MI)"]
            VI["Video Interface (VI)"]
            AI["Audio Interface (AI)"]
            PI["Peripheral Interface (PI)"]
            SI["Serial Interface (SI)"]
        end
    end
    
    CPU <--> MI
    MI <--> RDRAM
    RSP <--> MI
    RDP <--> MI
    RSP -- "Display List FIFO" --> RDP
    VI --> Display[DAC / TV Output]
    AI --> AudioDAC[Audio DAC Output]
```

---

## 2. Central Processing Unit: NEC VR4300 (MIPS III)

### 2.1 CPU Core Specs
- **Architecture**: 64-bit RISC processor with a 5-stage integer pipeline clocked at $93.75\text{ MHz}$.
- **Register File**: 32 64-bit general purpose registers (`r0-r31`), 64-bit `HI`/`LO` multiply/divide accumulators, Program Counter (`PC`).
- **Coprocessor 0 (CP0 - System Control)**:
  - Software-managed **Translation Lookaside Buffer (TLB)** with 32 joint entries mapping $4\text{KB} - 16\text{MB}$ virtual pages.
  - Exception and interrupt status handling (`Cause`, `Status`, `EPC`, `BadVAddr`).
- **Coprocessor 1 (CP1 - Floating Point Unit)**:
  - 32 32-bit / 16 64-bit IEEE 754 floating-point registers. Hardware single and double precision math.
- **Branch Delay Slots**: Instructions immediately following branches/jumps are unconditionally executed before the branch target is taken.

### 2.2 Dynamic Recompilation (Dynarec JIT)
Emulating a 64-bit MIPS CPU at full speed requires an advanced JIT compiler:
1. **Basic Block Translation**: Scans MIPS instructions until a jump/branch/TLB exception instruction is encountered.
2. **Register Allocation**: Maps frequently used MIPS 64-bit registers directly to host x86-64 / ARM64 registers (`RAX`, `RBX`, `X0`, `X1`).
3. **Branch Delay Handling**: Re-orders instructions to execute the delay slot before emitting host jump instructions.
4. **Direct / Indirect TLB Mapping**: Fast virtual-to-physical address translation via software hash tables or hardware MMU page table manipulation (`mprotect`).

---

## 3. Reality Co-Processor (RCP) & Signal Processing

The SGI RCP ($62.5\text{ MHz}$) is a coprocessor containing two distinct engines: the **RSP** and the **RDP**.

### 3.1 Reality Signal Processor (RSP)
The RSP is a modified MIPS R4000 integer core paired with an advanced **8-way 16-bit Vector SIMD Unit**:
- **Vector Unit (VU)**: 32 128-bit vector registers (`v0-v31`), split into 8 16-bit lanes. Executes vector operations (multiply-accumulate `VMAC`, vector select `VSEL`, clip testing) in a single cycle.
- **Microcode Architecture**:
  - The RSP does not have hardwired 3D graphics logic. Instead, the CPU uploads specialized firmware programs called **Microcode** into the RSP's **4 KB Instruction Memory (IMEM)** and **4 KB Data Memory (DMEM)**.
  - **Graphics Microcodes**: *Fast3D*, *F3DEX*, *F3DEX2*, *Turbo3D*, *S2DEX* (2D sprite engine). Performs 3D vertex transformations, matrix math, lighting calculations, clipping, and emits a **Display List** of rendering commands.
  - **Audio Microcode (ABI)**: Decompresses ADPCM audio samples, performs pitch shifting, mixing, and environmental reverb into linear PCM buffers.

### 3.2 High-Level Emulation (HLE) vs Low-Level Emulation (LLE)
- **High-Level Emulation (HLE)**: Intercepts high-level microcode commands (e.g. `gSPVertex`, `gSPTriangle`) directly on the host CPU and converts them to OpenGL/Vulkan API draw calls (*GLideN64*). Extremely fast and allows upscaling to 4K resolution, but can suffer from visual glitches with custom microcodes (*Star Wars: Rogue Squadron*, *World Driver Championship*).
- **Low-Level Emulation (LLE)**: Emulates the RSP's actual MIPS/Vector instructions cycle-by-cycle (*Angrylion*, *ParaLLEl RSP* via Vulkan Compute shaders). 100% accurate to original hardware.

---

## 4. Reality Display Processor (RDP)

The RDP is the fixed-function pixel rasterizer of the N64.

```mermaid
flowchart LR
    RSP_DL[Display List from RSP] --> RS[Rasterizer / Edge Walker]
    RS --> TX[Texture Engine: 4KB TMEM]
    TX --> CC[Color Combiner: 2-Cycle Pipeline]
    CC --> BL[Blender: Alpha / Z-Buffer / Coverage]
    BL --> RDRAM_FB[RDRAM Framebuffer]
```

1. **Texture Memory (TMEM)**: A tiny **4 KB** internal cache organized into two 2KB banks. All textures must fit into TMEM before being mapped onto polygons (explains the heavy use of texture tiling in N64 games).
2. **Color Combiner (CC)**: A 2-cycle programmable pipeline performing complex mathematical color blending:
   $$\text{Output} = (A - B) \cdot C + D$$
3. **Blender & Coverage**: Handles hardware anti-aliasing (edge anti-aliasing via coverage calculation), depth comparison ($16\text{-bit}$ Z-buffering), and alpha blending.

---

## 5. Memory & Audio Architecture

### 5.1 Unified RDRAM (Rambus DRAM)
- **Unified Pool**: 4 MB (or 8 MB with the **Expansion Pak**). Shared between CPU, RSP, RDP, VI, and audio.
- **High Latency, High Bandwidth**: $500\text{ MB/s}$ bandwidth over a 9-bit serial bus, but high initial access latency (~640ns). Emulators must carefully emulate bus contention.

### 5.2 Audio Interface (AI) & Video Interface (VI)
- **Audio Interface (AI)**: DMA controller that streams 16-bit stereo PCM audio buffers from RDRAM to an external digital-to-analog converter (DAC) at up to $48\text{ kHz}$.
- **Video Interface (VI)**: Reads the framebuffer from RDRAM, applies hardware horizontal interpolation, gamma correction, and anti-aliasing blur filters before outputting to composite/S-Video/RGB.

---

## 6. Implementation in Modern Cores: Mupen64Plus-Next & ParaLLEl

- **Mupen64Plus-Next**: Modern libretro fork with dynamic recompiler for x86-64 and ARM64. Features **GLideN64** graphics plugin for 4K upscaling, widescreen hacks, and texture replacement packs.
- **ParaLLEl-N64**: Combines **ParaLLEl-RSP** and **ParaLLEl-RDP** implemented as Vulkan compute shaders. Delivers byte-for-byte pixel-accurate low-level emulation at 60 FPS on modern GPUs.
