# PlayStation 2 (PS2) Emulation Internals: Deep Architectural Specification

## 1. System Overview & Hardware Architecture

The Sony PlayStation 2 (PS2) is a massively parallel 128-bit architecture consisting of the **Emotion Engine (EE)**, the **Graphics Synthesizer (GS)**, the **I/O Processor (IOP)**, and the **SPU2 Audio Engine**.

```mermaid
graph TD
    subgraph "Emotion Engine (EE @ 294.912 MHz)"
        MIPS["MIPS IV R5900 CPU<br/>(128-Bit SIMD 2-Issue Core)"]
        FPU["Floating Point Unit (COP1)"]
        VU0["Vector Unit 0 (VU0)<br/>(Coprocessor 2 / Micro Mode)"]
        VU1["Vector Unit 1 (VU1)<br/>(Microcode 3D Geometry Core)"]
        VIF0["VIF0 (Vector Interface 0)"]
        VIF1["VIF1 (Vector Interface 1)"]
        GIF["Graphics Interface (GIF)"]
        DMAC["EE DMA Controller (10 Channels)"]
        EERAM["32MB Direct RDRAM"]
    end
    
    subgraph "Graphics Synthesizer (GS @ 147.456 MHz)"
        GS_RAST["16-Pixel Parallel Rasterizer"]
        EDRAM["4MB Embedded DRAM<br/>(2560-Bit Bus @ 48 GB/s)"]
    end
    
    subgraph "I/O Subsystem (IOP @ 36.864 MHz)"
        IOP_CPU["MIPS R3000A Core"]
        SPU2["SPU2 Sound Engine (48 Voices)"]
        IOPRAM["2MB Work RAM + 2MB Sound RAM"]
        SIF["Subsystem Interface (SIF DMA)"]
    end
    
    MIPS <--> EERAM
    MIPS <--> VU0
    VIF1 --> VU1
    VU1 --> GIF
    GIF -- "48 GB/s Path 3 / Path 1" --> GS_RAST
    GS_RAST <--> EDRAM
    DMAC <--> SIF
    SIF <--> IOP_CPU
    IOP_CPU <--> SPU2
```

---

## 2. The Emotion Engine (EE): 128-Bit MIPS R5900 Core

### 2.1 CPU Architecture & SIMD Instructions
- **Architecture**: 64/128-bit 2-issue superscalar MIPS IV R5900 core clocked at $294.912\text{ MHz}$.
- **128-bit General Purpose Registers (`r0-r31`)**:
  - Each register can hold four 32-bit words, eight 16-bit halfwords, or sixteen 8-bit bytes.
  - Features **Multimedia Instructions (MMI)** performing parallel integer arithmetic (multiply-accumulate, parallel shift, min/max) on four 32-bit components in a single cycle.
- **Scratchpad RAM (SPRAM)**: 16 KB of ultra-fast zero-waitstate local memory mapped directly to the CPU core.

### 2.2 Vector Units: VU0 & VU1
The PS2 incorporates two distinct, programmable floating-point vector coprocessors executing 128-bit VLIW microcode:

#### VU0 (Vector Unit 0):
- Operates in two distinct modes:
  1. **Macro Mode (COP2)**: Controlled directly by CPU instruction stream. Performs inline 3D vector transformations, lighting, and physics math.
  2. **Micro Mode**: Executes independent VLIW microcode programs out of its **4 KB Micro-Memory**.

#### VU1 (Vector Unit 1 - The Geometry Engine):
- Independent, high-power geometry processor equipped with **16 KB Micro-Memory** and **16 KB Data-Memory**.
- Dedicated to 3D world geometry transformation, skeletal animation bone skinning, procedural generation, clipping, and feeding primitive packets directly into the Graphics Synthesizer via the GIF.

---

## 3. Graphics Synthesizer (GS) & 4MB Embedded DRAM

The GS is a brute-force pixel rasterizer clocked at $147.456\text{ MHz}$ connected to **4 MB of internal Embedded DRAM (eDRAM)** via an extraordinarily wide **2560-bit internal bus**.

```mermaid
flowchart LR
    GIF_Data[GIF Command Stream] --> Setup[Pixel Setup Engine]
    Setup --> PixEng[16 Parallel Pixel Pipelines]
    PixEng --> Bus2560["2560-bit eDRAM Bus (48 GB/s)"]
    Bus2560 <--> EDRAM_Mem["4MB Embedded DRAM: Framebuffer + Z-Buffer + Textures"]
```

### 3.1 Unprecedented Bus Bandwidth
- The 2560-bit internal bus delivers **$48\text{ GB/s}$ of continuous memory bandwidth**.
- This allowed the PS2 to perform full-screen alpha blending, multi-pass framebuffer motion blur, depth-of-field, and complex particle effects without the fill-rate penalties common on PC graphics cards of that era.

### 3.2 Emulation Challenges: Framebuffer Feedback Loops
- Because textures, color framebuffers, and depth buffers all reside within the same 4MB eDRAM:
  - PS2 games frequently draw a scene to a framebuffer, and on the *very next draw call*, bind that exact framebuffer region as a texture to create heat shimmer, underwater distortion, shadows, and glow effects.
  - Emulators (*PCSX2*) must track dirty texture memory pages and synchronize GPU render targets in real-time to avoid visual corruption.

---

## 4. Input/Output Processor (IOP) & SPU2

### 4.1 IOP Architecture
- A complete MIPS R3000A CPU (the original PS1 core) running at $36.864\text{ MHz}$ with **2 MB of dedicated RAM**.
- Manages Gamepad controllers, Memory Cards, USB, FireWire, Hard Drive, DVD-ROM drive, and Network adapters.
- Runs an embedded microkernel OS (Sony IOP Kernel) that executes device driver modules (IRX files) loaded dynamically from games.

### 4.2 SPU2 Audio Engine
- Consists of **two PS1 SPU cores** chained together:
  - **48 independent hardware voices** streaming 16-bit $48\text{ kHz}$ ADPCM samples.
  - **2 MB dedicated Sound RAM (SRAM)**.
  - Fully programmable digital delay and environmental reverb DSPs.

---

## 5. Subsystem Synchronization & DMA Controller (DMAC)

The EE DMAC features 10 high-speed DMA channels that pipeline data across three distinct buses:
1. **GIF (Graphics Interface)**: Transfers rendering packets from EE/VU1 directly to the GS across 3 priority arbitration paths:
   - **Path 1**: Direct connection from VU1 to GS.
   - **Path 2**: VIF1 to GS (transfers unpacked data).
   - **Path 3**: EE Core DMAC to GS (direct CPU drawing).
2. **VIF (Vector Interface)**: Unpacks and decompresses vertex and texture arrays directly into VU0/VU1 micro-memory.
3. **SIF (Subsystem Interface)**: Synchronizes high-speed DMA transfers and RPC command packets between the Emotion Engine and the IOP.

---

## 6. Implementation in PCSX2
- **Dynamic Recompilers (Dynarecs)**: PCSX2 uses multiple specialized 64-bit JIT compilers running concurrently:
  - `EE Core JIT` (Compiles MIPS IV / MMI instructions to x86-64 / ARM64).
  - `VU0 / VU1 Micro JIT` (Translates VLIW vector microcode to host SSE4.1/AVX2/NEON instructions).
  - `IOP JIT` (Compiles IOP R3000A system instructions).
- **GSdx Hardware Renderer**: Translates PS2 GS draw primitives and eDRAM buffer swizzling into native **Vulkan / OpenGL 4.5** draw calls, enabling internal upscaling up to 8K resolution ($7680 \times 4320$), texture filtering, and widescreen patches.
