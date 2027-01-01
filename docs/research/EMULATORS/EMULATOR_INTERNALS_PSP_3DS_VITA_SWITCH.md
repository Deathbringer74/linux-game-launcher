# Handheld & Modern Console Emulation Internals: PSP, 3DS, PS Vita & Switch

## 1. Sony PlayStation Portable (PSP) Architecture & PPSSPP Internals

The Sony PSP is an advanced 32-bit handheld combining the **MIPS R4000 Allegrex CPU**, a dedicated **Vector Floating Point Unit (VFPU)**, a **Graphic Engine (GE)**, and a **Media Engine (ME)**.

```mermaid
graph TD
    subgraph "Sony PSP Hardware"
        CPU["MIPS R4000 Allegrex CPU (@ 1-333 MHz)<br/>(FPU + VFPU Vector Core)"]
        ME["Media Engine (ARM7/MIPS Core)<br/>(H.264 Video & ATRAC3+ Audio Decoding)"]
        GE["Graphics Engine (GE @ 166 MHz)<br/>(Display List & Hardware Spline/Bezier Engine)"]
        SysRAM["32MB / 64MB Main RAM"]
        eDRAM["2MB Embedded VRAM"]
    end
    
    CPU <--> SysRAM
    ME <--> SysRAM
    CPU -- "Display List FIFO" --> GE
    GE <--> eDRAM
```

### 1.1 MIPS Allegrex CPU & Vector Floating Point Unit (VFPU)
- **VFPU (Vector FPU)**: 128-bit vector coprocessor containing 128 32-bit single-precision floating-point registers arranged as matrices ($4 \times 4$), vectors ($1 \times 4$), or scalars.
- **Hardware Trigonometry & Matrix Transforms**: Executes full 3D affine matrix transformations, quaternions, vector cross products, and sine/cosine table calculations in a single instruction (`vsin`, `vcos`, `vrot`, `vmmov`).

### 1.2 Graphics Engine (GE) & High-Level Emulation (HLE)
- **Display List Driven**: The CPU writes rendering packets into memory and calls `sceGeListEnQueue()`.
- **High Level Emulation (HLE)**: Rather than emulating low-level silicon microcode, *PPSSPP* intercepts over 400 Sony firmware syscalls (`sceDisplaySetMode`, `sceCtrlReadBufferPositive`, `sceAudioOutputPannedBlocking`) directly in native C++, delivering extreme performance on modest x86-64 and ARM CPUs.

---

## 2. Nintendo 3DS Architecture & DMP PICA200 GPU

```mermaid
graph TD
    subgraph "Nintendo 3DS Architecture"
        ARM11["Dual-Core ARM11 MPCore CPU (@ 268 MHz)<br/>(Core 0: Game Thread / Core 1: OS Services)"]
        ARM9["ARM9 Security & Storage Processor"]
        PICA["Digital Media Professionals (DMP) PICA200 GPU (@ 134 MHz)<br/>(Procedural Lighting LUT Engine)"]
        FCRAM["128MB / 256MB Fast FCRAM"]
        VRAM["6MB Embedded Video RAM"]
    end
    
    ARM11 <--> FCRAM
    ARM9 <--> FCRAM
    ARM11 -- "Command Buffer (GSP)" --> PICA
    PICA <--> VRAM
    PICA --> TopLCD["Top Stereoscopic 3D Screen (800x240: 400x240 per eye)"]
    PICA --> BotLCD["Bottom Resistive Touch Screen (320x240)"]
```

### 2.1 Stereoscopic 3D & Look-Up Table (LUT) Procedural Lighting
- **Dual Viewport Rendering**: The top screen features a parallax barrier autostereoscopic LCD. The PICA200 renders two distinct camera viewports (Left Eye and Right Eye) per frame.
- **LUT Procedural Lighting**: The PICA200 does not use programmable fragment shaders. Instead, it utilizes **Look-Up Table (LUT)** engines that evaluate Cook-Torrance specular highlights, Fresnel reflections, and subsurface scattering via hardware interpolation tables.
- **Citra / Lime3DS Translation**: Translates PICA200 fixed-function LUT pipelines into modern Vulkan/OpenGL GLSL fragment shaders.

---

## 3. Sony PlayStation Vita (Vita3K Internals)

```mermaid
graph TD
    subgraph "PS Vita Architecture"
        QuadARM["Quad-Core ARM Cortex-A9 MPCore (@ 444 MHz)"]
        SGX["PowerVR SGX543MP4+ GPU (4 Shader Cores @ 222 MHz)<br/>(Unified USSE2 Programmable Shaders)"]
        RAM512["512MB LPDDR2 Main RAM"]
        VRAM128["128MB Dedicated VRAM"]
    end
    
    QuadARM <--> RAM512
    QuadARM -- "GXM Graphics Driver" --> SGX
    SGX <--> VRAM128
```

- **PowerVR SGX543MP4+**: Features 4 unified shader cores executing USSE2 vector instructions.
- **Sony GXM Graphics Translation**: *Vita3K* translates the proprietary Sony **libgxm** graphics commands directly into native Vulkan pipeline states and SPIR-V shaders, supporting hardware-accelerated upscaling on Linux.

---

## 4. Modern Generation Emulation: Architecture & NVN Translation

Modern emulation of Tegra X1 / ARM64 Maxwell-based hardware operates via **multi-stage dynamic translation**:
1. **CPU Execution**: 64-bit ARMv8-A (AArch64) code translated to host x86-64 machine instructions via **Dynarmic** / LLVM JIT engines.
2. **NVN / Maxwell GPU Translation**: NVN graphics API packets and Maxwell microcode are disassembled and recompiled on-the-fly into Vulkan 1.3 SPIR-V shaders.
3. **ASTC Texture Decompression**: Native hardware ASTC (Adaptive Scalable Texture Compression) decompression via compute shaders or host CPU SIMD paths.
