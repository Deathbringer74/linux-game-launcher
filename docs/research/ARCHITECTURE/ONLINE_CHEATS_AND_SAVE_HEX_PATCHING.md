# Online Cheats Engine & Save Game Memory Hex Patcher Architecture

---

## 1. Libretro `.cht` Cheat File Format & Online Repository Integration

### File Specification
RetroArch and Libretro cores parse plain-text `.cht` files placed inside `~/.config/retroarch/cheats/<Platform_Folder>/<Game_Title>.cht`.
A `.cht` file follows this indexed key-value structure:

```ini
cheats = 3

cheat0_desc = "Infinite Lives"
cheat0_code = "000DBE:09"
cheat0_enable = true

cheat1_desc = "Invincible / Star Power"
cheat1_code = "7E1490:FF"
cheat1_enable = false

cheat2_desc = "Moon Jump (Hold A)"
cheat2_code = "7E0018:00+7E007B:00"
cheat2_enable = false
```

### Online Scraper Architecture (`search-online-cheats`)
1. **Platform Normalization**: Converts application platform names to Libretro Git repository directories (e.g. `Super Nintendo Entertainment System` $\to$ `Nintendo - Super Nintendo Entertainment System`).
2. **Master GitHub Raw Fetch**: Queries `https://raw.githubusercontent.com/libretro/libretro-database/master/cht/<Platform>/<Encoded_Title>.cht`.
3. **Local Ingestion & Dynamic UI Generation**: Parses remote `.cht` files, creates interactive toggles, allows user-defined custom code injections, and writes the validated payload directly to the host's RetroArch cheats folder upon launch.

---

## 2. Real-Time Save Game Memory Hex Inspector & Live Byte Patcher

### Save File Memory Layout
- Battery Saves (`.srm`, `.sav`): Direct memory dumps of battery-backed SRAM/EEPROM chips (usually 8 KB – 512 KB).
- Savestates (`.state`): Full emulator CPU register, VRAM, and APU state snapshots.

### Hex Dump Viewer & Inspector (`#modal-hex-inspector`)
- **16-Byte Chunking**: Reads raw Node.js `Buffer` and chunks into rows of 16 bytes:
  ```
  00000000: 53 4E 45 53 20 53 41 56 45 20 46 49 4C 45 00 01  |SNES SAVE FILE..|
  ```
- **Live Byte Patching**: Allows selecting any byte offset, typing a hexadecimal value (`00`–`FF`), and committing the patch.
- **Safety Snapshot Pipeline**: Prior to writing any modified buffer to disk, an atomic copy is created:
  `<savefile>.YYYYMMDD-HHMMSS.bak`
- **Offset Search**: Supports finding multi-byte needle signatures in big-endian or little-endian order.
