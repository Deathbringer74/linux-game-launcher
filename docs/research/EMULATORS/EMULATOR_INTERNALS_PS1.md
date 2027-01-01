# PlayStation (PS1 / PSX) Emulation Internals: Deep Architectural Specification

## 1. System Overview & Hardware Architecture

The Sony PlayStation (PS1 / PSX) is a 32-bit RISC architecture combining a **MIPS R3000A CPU**, a dedicated 3D fixed-point vector coprocessor (**GTE**), a 2D/3D rasterizer (**GPU**), and an advanced digital audio processor (**SPU**).

```mermaid
graph TD
    subgraph "PlayStation 1 Architecture"
        CPU["MIPS R3000A CPU<br/>(32-Bit RISC @ 33.8688 MHz)"]
        GTE["Geometry Transformation Engine (GTE)<br/>(Coprocessor 2 - Vector/Matrix 3D Math)"]
        MDEC["Motion Decoder (MDEC)<br/>(Hardware JPEG/MPEG-1 FMV Engine)"]
        GPU["PlayStation GPU<br/>(Rasterizer & Texture Engine)"]
        SPU["Sound Processing Unit (SPU)<br/>(24-Voice ADPCM Engine)"]
        CDROM["2X CD-ROM Controller<br/>(XA Audio & Subchannel Processor)"]
        DMA["7-Channel Direct Memory Access (DMAC)"]
        RAM["2MB Main Work RAM"]
        VRAM["1MB Unified Video RAM (1024x512)"]
        SRAM["512KB Sound RAM"]
    end
    
    CPU <--> RAM
    CPU <--> GTE
    CPU <--> DMA
    DMA <--> GPU
    DMA <--> SPU
    DMA <--> MDEC
    DMA <--> CDROM
    GPU <--> VRAM
    SPU <--> SRAM
```

---

## 2. Central Processing Unit: MIPS R3000A

### 2.1 CPU Specs & Memory Layout
- **Architecture**: 32-bit MIPS I ISA (little-endian) clocked at $33.8688\text{ MHz}$.
- **Caches**:
  - **4 KB Instruction Cache (I-Cache)**: Direct-mapped fast code cache.
  - **1 KB Data Scratchpad RAM**: Instead of a traditional data cache, the CPU integrates 1 KB of high-speed static RAM mapped directly at `$1F800000 - $1F8003FF`. Games place stack frames and critical rendering loops in this scratchpad memory.
- **Bus Architecture**: No Memory Management Unit (MMU). Relies on standard MIPS virtual memory segment partitioning (`KUSEG`, `KSEG0` unmapped/cached, `KSEG1` unmapped/uncached for MMIO registers).

---

## 3. Geometry Transformation Engine (GTE - Coprocessor 2)

The GTE is the mathematical heart of the PS1's 3D rendering pipeline. Wired directly into the R3000A CPU execution pipeline as Coprocessor 2 (`CP2`), it performs high-speed fixed-point matrix, vector, and perspective division operations in hardware.

```mermaid
flowchart TD
    Vertex3D["3D Vertex (X, Y, Z, 1)"] --> RotMat["Rotation Matrix Multiply (R8/R16)"]
    RotMat --> TransVec["Translation Vector Addition (TRX, TRY, TRZ)"]
    TransVec --> PerspDiv["Perspective Division: H / Z"]
    PerspDiv --> ScreenCoord["2D Screen Coordinates (SX, SY) & Depth (SZ)"]
    
    Normals["Surface Normals"] --> LightMat["Lighting Matrix Multiply"]
    LightMat --> ColorComp["Color Computation (RGB + Depth Cueing)"]
```

### 3.1 GTE Instruction Set & Execution Cycles
- `RTPS` (Rotate, Translate, Perspective Single): Transforms 1 3D vertex to 2D screen coordinates in **15 clock cycles**.
- `RTPT` (Rotate, Translate, Perspective Triple): Transforms 3 3D vertices (a complete triangle) in **23 clock cycles** (~7.6 cycles per vertex).
- `NCLIP` (Normal Clipping): Performs 2D cross-product calculation to determine back-face culling for triangles in **8 cycles**.
- `DPCS` / `DPCT` (Depth Cueing): Interpolates fog and depth-based ambient illumination into vertex colors.

### 3.2 PGXP (Precision Geometry Transform Pipeline)
- **The PS1 Wobble Problem**: On original hardware, the GTE outputs 2D screen coordinates truncated to integer pixel precision ($16\text{-bit}$ fixed-point truncated to integer values). Furthermore, the GPU lacks perspective-correct texture interpolation. This causes the infamous PlayStation **polygon wobble and texture warping**.
- **PGXP Solution**: Modern emulators (*DuckStation*, *SwanStation*, *Beetle PSX*) implement PGXP by intercepting GTE micro-operations, maintaining full 32-bit floating-point precision coordinates throughout the pipeline, and feeding them directly into modern OpenGL/Vulkan perspective-correct rasterizers.

---

## 4. Graphics Processing Unit (GPU) & 1MB VRAM

The PlayStation GPU is a purely 2D/3D polygon and sprite rasterizer connected to **1 MB of dual-port VRAM** organized as a $1024 \times 512$ grid of 16-bit pixels.

### 4.1 Framebuffer Organization
Because VRAM is unified:
- Display buffers (front and back buffers for page-flipping) are allocated inside VRAM.
- Textures, color lookup tables (CLUT / palettes), and font glyphs are stored in the remaining unused areas of the same 1MB VRAM grid.
- The CPU/DMA uploads textures directly into VRAM coordinates $(X, Y, W, H)$.

### 4.2 Polygon Rendering & Semi-Transparency
- **Drawing Primitives**: Flat/Gouraud shaded triangles and quads, textured or untextured, with 4-bit, 8-bit, or 16-bit direct color depths.
- **Semi-Transparency Blend Modes**:
  1. $0.5 \times \text{Back} + 0.5 \times \text{Fore}$ (Standard 50% transparency)
  2. $1.0 \times \text{Back} + 1.0 \times \text{Fore}$ (Additive blending for fire, lasers, energy effects)
  3. $1.0 \times \text{Back} - 1.0 \times \text{Fore}$ (Subtractive blending for shadows)
  4. $1.0 \times \text{Back} + 0.25 \times \text{Fore}$ (25% translucent overlay)

---

## 5. Sound Processing Unit (SPU) & MDEC

### 5.1 SPU Architecture
- **24 Independent Hardware Voices**: Operating at a fixed $44.1\text{ kHz}$ output rate.
- **Sony VAG Compression**: 16-sample blocks compressed to 4-bit ADPCM data with shift-factor and filter coefficients.
- **Hardware Reverb DSP Engine**: Configurable hardware delay lines and feedback loops mapped across **512 KB Sound RAM**.
- **Channel Modulation**: Voice 1 can frequency-modulate Voice 2 for complex FM acoustic synthesis.

### 5.2 Motion Decoder (MDEC)
- Hardware macroblock decompression engine capable of decoding MPEG-1 / Motion JPEG compressed video streams (used for PS1 Full Motion Video cutscenes).
- Connected directly to the DMA controller, decoding IDCT (Inverse Discrete Cosine Transform) blocks directly into RGB VRAM textures.

---

## 6. Implementation in Cores: SwanStation & Beetle PSX
- **SwanStation**: Modern C++17 libretro core (GPLv3 fork of DuckStation). Features ultra-fast JIT recompiler, hardware-accelerated Vulkan/OpenGL renderers, PGXP sub-pixel geometry correction, true color 24-bit rendering, and internal resolution upscaling up to 16x ($4\text{K} / 8\text{K}$).
- **Beetle PSX**: High-accuracy Mednafen-derived core focused on cycle-exact timing, full memory bus emulation, and CD-ROM subchannel decoding.
