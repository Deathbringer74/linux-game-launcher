# Disc Image Formats, Optical Subchannels & Virtual Filesystems (VFS)

## 1. Physical Optical Media vs Virtual Disc Images

Optical disc preservation involves capturing complex physical sector layouts, error correction codes (ECC/EDC), multi-track audio data (CD-DA), and subchannel information:

```mermaid
graph TD
    subgraph "Physical CD-ROM Sector (2352 Bytes Raw)"
        Sync["Sync Pattern (12 Bytes)"]
        Header["Header (4 Bytes: Min, Sec, Sector, Mode)"]
        UserData["User Data Area (2048 Bytes in Mode 1 / 2324 Bytes in Mode 2)"]
        EDC["Error Detection Code (EDC 4 Bytes)"]
        Zeroes["Intermediate Zeroes (8 Bytes)"]
        ECC["P/Q Error Correction Codes (ECC 276 Bytes)"]
    end
    
    Sync & Header & UserData & EDC & Zeroes & ECC --> RawSector["2352-Byte Raw Sector (.BIN)"]
```

---

## 2. Exhaustive Disc Image Format Breakdown

### 2.1 Raw & Multi-Track Image Formats
- **BIN / CUE (The Redump Standard)**:
  - `.bin`: Raw bit-for-bit stream of $2352\text{-byte}$ sectors.
  - `.cue`: Plaintext layout sheet defining track offsets, pregaps (`INDEX 00`), data types (`MODE1/2352`, `MODE2/2352`, `AUDIO`), and CD-Text metadata.
- **ISO (ISO-9660 / UDF)**:
  - Standard user-data image containing only $2048\text{-byte}$ sectors with ECC/EDC stripped.
  - Ideal for DVD/Blu-ray platforms (PS2, GameCube, Wii, PS3) where multi-track audio is not used.
- **MDS / MDF (Media Descriptor)**:
  - Stores high-density subchannel data, lead-in tracks, and copy-protection signatures (SecuROM, SafeDisc).
- **GDI / CDI (Sega Dreamcast GD-ROM)**:
  - GD-ROMs contain two distinct density areas: a **Low-Density area** (35 MB containing standard CD tracks) and a **High-Density area** (1 GB containing Dreamcast game code).
  - `.gdi`: Master text track sheet indexing raw binary and audio track files.

---

## 3. Compressed Disc Formats (CHD, PBP, CSO, RVZ)

```mermaid
graph TD
    RawDisc["Raw Optical Disc Image (650MB - 8.5GB)"] --> CompEngine["Block-Level Compression Engine"]
    
    CompEngine --> CHD["CHD v5 (MAME / Libretro)<br/>• FLAC for CD-DA Audio Tracks<br/>• LZMA / Zstandard for Data Sectors<br/>• SHA-1 Integrity Hash per Hunk"]
    CompEngine --> PBP["Sony PBP (PlayStation PSP/PS1)<br/>• Multi-Disc PS1 Container<br/>• Embedded PS1 BIOS & Icons"]
    CompEngine --> CSO["CSO / ZSO (PSP / PS2)<br/>• Indexed 2KB Block Deflate/LZ4<br/>• Zero-Latency Random Access"]
    CompEngine --> RVZ["Dolphin RVZ (GameCube / Wii)<br/>• Junk Data Stripping & Hash Verification<br/>• Multi-Stream LZMA/Bzip2"]
```

### 3.1 Compression Comparison Table
| Format | Supported Systems | Compression Algorithm | Random Access Overhead | Multi-Disc Support | Storage Reduction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CHD v5** | PS1, PS2, Saturn, Sega CD, Dreamcast, Arcade, 3DO, PC Engine | **FLAC + LZMA / Zstandard** | **Extremely Low** ($<1\text{ms}$) | No (1 file per disc) | **$40\% - 75\%$** |
| **PBP** | PlayStation 1 | **Deflate (Zlib)** | Low | **Yes** (Up to 5 discs in 1 file) | **$30\% - 50\%$** |
| **CSO / ZSO** | PSP, PS2 | **Deflate / LZ4** | Ultra-Low | No | **$20\% - 40\%$** |
| **RVZ** | GameCube, Wii | **LZMA + Garbage Scrubbing** | Ultra-Low | No | **$50\% - 85\%$** |

---

## 4. Virtual Filesystem (VFS) in C++ (Zero-Extraction Streaming)

Rather than extracting multi-gigabyte archives to temporary directories on disk (LaunchBox's legacy method), our native Linux application reads compressed sectors directly from memory:

```cpp
class VirtualDiscStream {
public:
    virtual bool Open(const std::string& path) = 0;
    virtual size_t ReadSector(uint32_t lba, uint8_t* buffer, size_t sector_size) = 0;
    virtual uint32_t GetTotalSectors() const = 0;
    virtual ~VirtualDiscStream() = default;
};

class CHDDiscStream : public VirtualDiscStream {
public:
    bool Open(const std::string& path) override {
        // Reads CHD header, loads hunk map table into RAM (~200KB memory footprint)
        return chd_open(path.c_str(), CHD_OPEN_READ, nullptr, &chd_handle) == CHDERR_NONE;
    }

    size_t ReadSector(uint32_t lba, uint8_t* buffer, size_t sector_size) override {
        uint32_t hunk_index = lba / sectors_per_hunk;
        uint32_t hunk_offset = (lba % sectors_per_hunk) * sector_size;
        
        // Decompresses only the single requested hunk on-demand directly to RAM
        chd_read(chd_handle, hunk_index, hunk_cache_buffer);
        memcpy(buffer, hunk_cache_buffer + hunk_offset, sector_size);
        return sector_size;
    }
private:
    chd_file* chd_handle = nullptr;
    uint8_t hunk_cache_buffer[16384]; // 16KB hunk buffer
};
```
- **Benefits**: Zero disk wear, zero temp folder cleanup bugs, instantaneous game startup ($<50\text{ms}$).
