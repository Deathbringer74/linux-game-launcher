# Sega Dreamcast & Nintendo GameCube / Wii: Deep Architectural Specification

## 1. Sega Dreamcast (6th Generation Architecture)

The Sega Dreamcast is a 128-bit graphic architecture powered by the **Hitachi SH-4 CPU**, the **NEC / VideoLogic PowerVR2 CLX2 GPU**, and the **Yamaha AICA Sound Subsystem**.

```mermaid
graph TD
    subgraph "Sega Dreamcast Hardware"
        SH4["Hitachi SH-4 32-Bit RISC CPU<br/>(128-Bit Vector FPU @ 200 MHz)"]
        PVR2["PowerVR2 CLX2 GPU<br/>(Tile-Based Deferred Renderer @ 100 MHz)"]
        AICA["Yamaha AICA Audio Engine<br/>(ARM7DI Sound CPU @ 45 MHz)"]
        SysRAM["16MB Main SDRAM"]
        VRAM["8MB Video SDRAM"]
        ARAM["2MB Audio SDRAM"]
        Maple["Maple Bus Controller<br/>(Gamepads, VMU LCDs)"]
        GDROM["12X GD-ROM Controller"]
    end
    
    SH4 <--> SysRAM
    SH4 -- "Direct 3D DMA" --> PVR2
    PVR2 <--> VRAM
    SH4 <--> Maple
    SH4 <--> AICA
    AICA <--> ARAM
    SH4 <--> GDROM
```

### 1.1 Central Processing Unit: Hitachi SH-4
- **Architecture**: 32-bit RISC processor clocked at $200\text{ MHz}$ ($360\text{ MIPS}$).
- **128-bit Vector Floating Point Unit (FPU)**:
  - Capable of calculating 4D vector dot products, 3D matrix multiplications, and perspective transformations in a single clock cycle ($1.4\text{ GFLOPS}$).
- **Caches & Store Queues**:
  - **8 KB Instruction Cache & 16 KB Data Cache**.
  - **Two 32-byte Store Queues (`SQ0`, `SQ1`)**: Allows the CPU to assemble 32-byte vertex packets and burst-transmit them directly across the memory bus to the PowerVR2 GPU with zero CPU stall cycles.

### 1.2 PowerVR2 CLX2 GPU: Tile-Based Deferred Rendering (TBDR)
Unlike traditional immediate-mode GPUs (which rasterize triangles immediately as they are received), the Dreamcast uses **Tile-Based Deferred Rendering**:

```mermaid
flowchart LR
    Vertices[Vertex Stream from SH-4] --> ParamRAM["Tile Parameter RAM (Sort Vertices into 32x32 Tiles)"]
    ParamRAM --> ISP["Image Synthesis Processor (ISP: Depth Test & Hidden Surface Removal)"]
    ISP --> TSP["Texture & Shading Processor (TSP: Texture Filter & Lighting)"]
    TSP --> Framebuffer["32x32 On-Chip Tile Buffer (Zero VRAM Overdraw)"]
```

1. **Parameter Management**: The screen is subdivided into a grid of $32 \times 32$ pixel tiles. Polygons are sorted into per-tile parameter lists.
2. **Hidden Surface Removal (HSR)**: The **ISP** calculates depth values for all overlapping fragments on the tile *before* any texturing occurs. Hidden fragments are completely discarded.
3. **Order-Independent Transparency (OIT)**: Hardware automatically sorts transparent polygons per-pixel, eliminating transparency sorting bugs common on PS1/PS2.
4. **VRAM Bandwidth Efficiency**: Tile rendering occurs within ultra-fast on-chip SRAM; completed $32 \times 32$ pixel blocks are written to the 8MB VRAM only once.

### 1.3 Yamaha AICA Sound Engine
- Consists of an **ARM7DI 32-bit CPU** running at $45\text{ MHz}$ dedicated to audio sequencing.
- **64 independent hardware channels** supporting 16-bit PCM and 4-bit Yamaha ADPCM formats at $44.1\text{ kHz}$.
- Programmable **32-bit DSP** for multi-channel spatial 3D surround sound and reverb effects.

---

## 2. Nintendo GameCube & Wii Hardware

The Nintendo GameCube and Wii share a unified, evolutionary hardware design based on the **IBM PowerPC Gekko / Broadway CPU** and the **ArtX / ATI Flipper / Hollywood GPU**.

```mermaid
graph TD
    subgraph "GameCube / Wii Architecture"
        PPC["IBM PowerPC Gekko (486 MHz) / Broadway (729 MHz)<br/>(Paired-Single SIMD FPU)"]
        
        subgraph Flipper["ArtX Flipper / ATI Hollywood GPU (162 / 243 MHz)"]
            CP["Command Processor (FIFO DMA)"]
            VertexPipe["Transform & Lighting Vertex Engine"]
            TEV["Texture Environment (TEV) Engine<br/>(16 Programmable Blend Stages)"]
            EFB["Embedded Frame Buffer (EFB)<br/>(2MB 1T-SRAM @ 25.6 GB/s)"]
            AudioDSP["Macronix 16-Bit Audio DSP"]
        end
        
        1TSRAM["24MB Main 1T-SRAM (432 MHz Low-Latency)"]
        ARAM["16MB / 64MB External RAM"]
    end
    
    PPC <--> 1TSRAM
    PPC -- "Write Gather Pipe" --> CP
    CP --> VertexPipe
    VertexPipe --> TEV
    TEV <--> EFB
    EFB -- "EFB to XFB Copy" --> 1TSRAM
    Flipper <--> ARAM
```

### 2.1 IBM PowerPC Gekko / Broadway Processor
- **Gekko (GameCube)**: PowerPC 750CXe derivative clocked at $486\text{ MHz}$.
- **Broadway (Wii)**: Clocked at $729\text{ MHz}$ ($50\%$ higher frequency, manufactured on 90nm SOI process).
- **Paired-Single SIMD Instructions**:
  - Replaces traditional 64-bit IEEE double-precision floats with two 32-bit single-precision floats stored side-by-side in each of the 32 FPU registers.
  - Allows simultaneous execution of 2 vector operations per cycle ($1.9\text{ GFLOPS}$ on GC / $2.9\text{ GFLOPS}$ on Wii).
- **Write-Gather Pipe**: 128-byte hardware buffer that coalesces graphics commands and bursts them across the $1.3\text{ GB/s}$ processor bus without interrupting execution.

### 2.2 ArtX Flipper / Hollywood GPU & TEV Engine
The GPU is an integrated graphics processor engineered by ArtX (later ATI):

#### Texture Environment (TEV) Engine:
- Pre-programmable fixed-function shader engine consisting of **16 consecutive blending stages**.
- In each stage, the TEV can perform arbitrary mathematical operations between 4 color inputs, alpha channels, texture samples, and rasterized vertex colors:
  $$\text{Color}_{\text{out}} = \text{Clamp}\left(D + \frac{(A \circ B) + C \circ (1 - B)}{\text{Bias}} \pm \text{Scale}\right)$$
- Emulators (*Dolphin*) translate these 16 TEV stages directly into modern HLSL/GLSL pixel shader code.

#### Embedded Frame Buffer (EFB) & EFB Copies:
- **2 MB Embedded 1T-SRAM**: Houses on-chip color and depth buffers running with $25.6\text{ GB/s}$ internal bandwidth.
- **EFB to External Frame Buffer (XFB) Copy**: Games copy regions of the EFB into main 1T-SRAM memory to display the frame on screen, or copy EFB regions into textures to perform real-time mirror reflections, heat wave distortions, and depth-of-field blur.

---

## 3. Implementation in Cores: Flycast & Dolphin

- **Flycast**: Modern C++17 libretro core for Dreamcast, Naomi, and Atomiswave. Features an SH-4 dynamic recompiler, Vulkan/OpenGL hardware rendering with per-pixel order-independent transparency (OIT) emulation via fragment linked lists, and VMU LCD display rendering.
- **Dolphin**: Industry-leading emulator for GameCube and Wii. Emulates the PowerPC CPU via high-speed JIT, translates the 16 TEV stages into optimized Vulkan/Direct3D 12 compute pipelines, and emulates the Wiimote Bluetooth stack and MotionPlus gyroscopes with sub-millisecond latency.
