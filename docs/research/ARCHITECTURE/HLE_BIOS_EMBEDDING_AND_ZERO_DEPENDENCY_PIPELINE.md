# High-Level Emulation (HLE) BIOS Architecture & Zero-Dependency Out-of-the-Box Pipeline

## 1. High-Level Emulation (HLE) vs Low-Level Emulation (LLE)

To deliver a **100% native, out-of-the-box user experience without requiring users to hunt down copyrighted proprietary BIOS dumps**, modern emulator cores incorporate **High-Level Emulation (HLE)** engines.

```mermaid
graph TD
    subgraph "LLE BIOS Pipeline (Requires Copyrighted Dumps)"
        GameLLE["Game Binary"] --> ExecLLE["Execute BIOS ROM Machine Code"]
        ExecLLE --> RealHW["Emulate Physical Security ASICs & Drive Controllers"]
    end

    subgraph "HLE Cleanroom Pipeline (Zero External Files Needed)"
        GameHLE["Game Binary"] --> TrapHLE["Intercept BIOS Syscalls & SWI Vector Traps"]
        TrapHLE --> NativeC["Native C++ Function Dispatch (HLE Kernel)"]
        NativeC --> DirectRAM["Direct Memory & Hardware State Update"]
    end
```

---

## 2. Platform-by-Platform HLE Firmware Matrix

### 2.1 Game Boy Advance (GBA) Software Interrupt (`SWI`) HLE
The GBA BIOS is a 16 KB boot ROM containing 42 system mathematical and decompression subroutines. When a game invokes `swi 0xXX`, *mGBA* intercepts the ARM/Thumb software interrupt and evaluates it in native C++:

| SWI Vector | Function Name | Description | Native C++ Implementation |
| :--- | :--- | :--- | :--- |
| `0x04` | `IntrWait` | Halts CPU until specified interrupt flags fire | Synchronizes CPU cycle counter directly |
| `0x05` | `VBlankIntrWait` | Waits specifically for V-Blank interrupt | Yields execution until scanline 160 |
| `0x06` | `Div` / `DivARM` | 32-bit integer division and modulus ($r0/r1$) | `r0 = r0 / r1; r1 = r0 % r1;` in host CPU registers |
| `0x08` | `Sqrt` | 32-bit integer square root calculation | Evaluated via standard `sqrt()` in 1 host cycle |
| `0x0B` | `CpuSet` | 16-bit / 32-bit memory block copy or fill | Direct `memcpy()` / `memset()` in memory space |
| `0x0C` | `CpuFastSet` | 32-byte burst memory copy via DMA | Optimized SIMD memory copy |
| `0x0E` | `BgAffineSet` | Calculates $2 \times 2$ affine transformation matrices | Hardware fixed-point rotation matrix evaluation |
| `0x11` | `LZ77UnCompWram`| Decompresses 8-bit LZ77 bitstreams into WRAM | Native C++ streaming LZ77 decoder |
| `0x12` | `HuffmanUnComp` | Decompresses 4-bit/8-bit Huffman encoded data | Native bitstream Huffman tree traversal |
| `0x14` | `RLUnCompWram` | Run-length decompression into memory | Instantaneous RLE buffer expansion |

---

### 2.2 Sony PlayStation 1: OpenBIOS & System Call Tables
- **Architecture**: The PS1 BIOS initializes the kernel and populates three jump tables in kernel memory: **`A0` (File I/O)**, **`B0` (Memory Allocator & Task Scheduler)**, and **`C0` (Interrupt Vector Dispatcher)**.
- **SwanStation Cleanroom HLE**: Replaces Sony's copyrighted boot ROM with an embedded **OpenBIOS** implementation:
  - Intercepts all 120+ PS1 syscalls (`malloc`, `free`, `open`, `read`, `write`, `close`, `deliver_event`, `test_event`, `exit`).
  - Simulates the CD-ROM controller register state machine (`1F801800` - `1F801803`) directly from disc images (CHD/ISO/CUE/BIN).
  - Memory cards are virtualized as raw 128KB files with instantaneous sector write caching.

---

### 2.3 Nintendo DS: ARM7 / ARM9 Firmware Virtualization
- *melonDS* and *DeSmuME* emulate the dual-core boot procedure without external `bios7.bin`, `bios9.bin`, and `firmware.bin`:
  - ARM9 entry point jumps directly to game binary loaded at `0x02000000` (Main Fast RAM).
  - ARM7 entry point initializes Sound DMA FIFO registers and touch screen SPI bus in native code.
  - Virtualizes Nintendo DS NVRAM settings (Username, Birthday, Favorite Color, Screen Calibration) directly in memory.

---

### 2.4 Sega Saturn & Dreamcast: Boot ROM Bypass
- **Sega Saturn (Kronos)**: Bypasses the initial 5-second CD-ROM security authentication and region verification animation, jumping directly to the disc boot address ($0x06004000$).
- **Sega Dreamcast (Flycast)**: Virtualizes the PowerVR2 and AICA sound DSP startup without requiring `dc_boot.bin`, reading the IP.BIN sector header directly from the CHD / GDI file.
