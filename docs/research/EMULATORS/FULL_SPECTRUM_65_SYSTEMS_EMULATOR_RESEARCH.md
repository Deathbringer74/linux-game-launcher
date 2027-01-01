# Comprehensive Linux Gaming Platforms & Emulator Deep Dive (65+ Systems)

---

## 1. Executive Summary & Architectural Scope

This research document details the technical specifications, binary executables, command-line arguments, file extensions, and verified digital preservation repositories for **65+ gaming systems** supported natively in Linux Game Launcher.

The architecture prioritizes:
1. **Pure Native Linux Execution**: Zero unnecessary Wine wrappers for platforms with native Linux emulators.
2. **Dual-Path Routing**: Standalone optimized executables for high-power modern consoles + universal Libretro/RetroArch integration for classic 8-bit, 16-bit, and 32-bit platforms.
3. **Automated Core Verification**: Real-time checking of `/usr/lib/libretro/` and `~/.config/retroarch/cores/` with 1-click fallback downloads from the Libretro Buildbot CDN.
4. **Direct Preservation Indexing**: 1-Click in-app searching and streaming downloads from verified Internet Archive collections.

---

## 2. Modern Consoles & Handhelds (6th – 9th Gen)

### Nintendo Switch
- **Standalone Binary**: `/usr/bin/ryujinx` (Fallback: `/usr/bin/suyu`, `/usr/bin/eden`, `~/Applications/Ryujinx.AppImage`)
- **CLI Arguments**: `ryujinx --fullscreen "<ROM_PATH>"`
- **File Formats**: `.nsp`, `.xci`, `.zip`
- **Arch Packages**: `pacman -S ryujinx` / `yay -S ryujinx-bin`
- **Internet Archive Repository**: `nintendo-switch-rom-collection`

### Nintendo Wii U
- **Standalone Binary**: `/usr/bin/cemu` (Fallback: `~/Applications/Cemu.AppImage`)
- **CLI Arguments**: `cemu -f -g "<ROM_PATH>"`
- **File Formats**: `.wud`, `.wux`, `.rpx`, `.iso`, `.zip`
- **Arch Packages**: `pacman -S cemu` / `yay -S cemu-bin`
- **Internet Archive Repository**: `wii-u-eshop-wud-wux-collection`

### Sony PlayStation Vita
- **Standalone Binary**: `/usr/bin/vita3k` (Fallback: `~/Applications/Vita3K.AppImage`, `vita3k_libretro.so`)
- **CLI Arguments**: `vita3k -f -r "<ROM_PATH>"`
- **File Formats**: `.vpk`, `.pkg`, `.zip`
- **Arch Packages**: `yay -S vita3k-bin`
- **Internet Archive Repository**: `ps-vita-nonpdrm-collection`

### Microsoft Xbox (Original)
- **Standalone Binary**: `/usr/bin/xemu` (Fallback: `~/Applications/xemu.AppImage`)
- **CLI Arguments**: `xemu -full-screen -dvd_path "<ROM_PATH>"`
- **File Formats**: `.iso`, `.xbe`, `.zip`
- **Arch Packages**: `pacman -S xemu` / `yay -S xemu-bin`
- **Internet Archive Repository**: `xbox_hdd_ready`

### Microsoft Xbox 360
- **Standalone Binary**: `/usr/bin/xenia-canary` (Fallback: `~/Applications/xenia-canary.AppImage`)
- **CLI Arguments**: `xenia-canary "<ROM_PATH>"`
- **File Formats**: `.iso`, `.xex`, `.zip`
- **Arch Packages**: `yay -S xenia-canary-bin`
- **Internet Archive Repository**: `x360_god_collection`

### Sony PlayStation 3
- **Standalone Binary**: `/usr/bin/rpcs3` (Fallback: `~/Applications/rpcs3.AppImage`)
- **CLI Arguments**: `rpcs3 --no-gui "<ROM_PATH>"`
- **File Formats**: `.iso`, `.pkg`, `.bin`, `.zip`
- **Arch Packages**: `pacman -S rpcs3`
- **Internet Archive Repository**: `PSNCollectionByGhostware`

### Sony PlayStation 2
- **Standalone Binary**: `/usr/bin/pcsx2-qt`
- **CLI Arguments**: `pcsx2-qt -batch -fullscreen "<ROM_PATH>"`
- **File Formats**: `.iso`, `.chd`, `.cso`, `.bin`, `.zip`
- **Arch Packages**: `pacman -S pcsx2`
- **Internet Archive Repository**: `sony_playstation2_f`

### Nintendo GameCube & Nintendo Wii
- **Standalone Binary**: `/usr/bin/dolphin-emu`
- **CLI Arguments**: `dolphin-emu -b -e "<ROM_PATH>"`
- **File Formats**: `.iso`, `.rvz`, `.wbfs`, `.gcm`, `.ciso`
- **Arch Packages**: `pacman -S dolphin-emu`
- **Internet Archive Repository**: `AsiaGamecubeCollectionByGhostware` / `wii_chd`

### Nintendo 3DS
- **Standalone / Core**: `citra_libretro.so` / `/usr/bin/citra-qt`
- **CLI Arguments**: `retroarch -L <core> -f "<ROM_PATH>"`
- **File Formats**: `.3ds`, `.cia`, `.cxi`, `.zip`
- **Internet Archive Repository**: `pack-roms-nintendo-3ds-eshop-decryptee`

---

## 3. Classic Consoles & Optical Disc Platforms

| System | Recommended Core / Binary | Target Core Library | File Extensions | Archive Collection ID |
| :--- | :--- | :--- | :--- | :--- |
| **Sony PlayStation (PS1)** | DuckStation / Beetle PSX HW | `mednafen_psx_hw_libretro.so` | `.chd`, `.cue`, `.iso`, `.pbp` | `chd_psx` |
| **Sega Dreamcast** | Flycast | `flycast_libretro.so` | `.chd`, `.cdi`, `.gdi`, `.zip` | `sega-dreamcast-redump-collection` |
| **Sega Saturn** | Beetle Saturn / Kronos | `mednafen_saturn_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `chd_saturn` |
| **Sega CD** | Genesis Plus GX | `genesis_plus_gx_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `sega-mega-sega-cd-redump-collection` |
| **Sega Genesis / 32X** | Genesis Plus GX / Picodrive | `genesis_plus_gx_libretro.so` | `.md`, `.gen`, `.32x`, `.bin` | `nointro.md` / `nointro.32x` |
| **Super Nintendo (SNES)** | Snes9x / bsnes | `snes9x_libretro.so` | `.sfc`, `.smc`, `.zip`, `.7z` | `snes_regionfree_cracked` |
| **NES / Famicom** | Nestopia / Mesen | `nestopia_libretro.so` | `.nes`, `.unf`, `.zip`, `.7z` | `pack-roms-nintendo-entertainment-system` |
| **Nintendo 64** | Mupen64Plus-Next | `mupen64plus_next_libretro.so` | `.z64`, `.n64`, `.v64`, `.zip` | `roms-bestset-nintendo-64` |
| **NEC SuperGrafx** | Mednafen SuperGrafx | `mednafen_supergrafx_libretro.so`| `.sgx`, `.pce`, `.zip` | `supergrafx_romset` |
| **NEC PC Engine / TG-16** | Mednafen PCE Fast | `mednafen_pce_fast_libretro.so` | `.pce`, `.chd`, `.iso`, `.cue` | `chd_pcecd` |
| **NEC PC-FX** | Mednafen PC-FX | `mednafen_pcfx_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `nec-pc-fx-fxga-redump-collection` |
| **SNK Neo Geo Pocket / Color**| Beetle NeoPop / RACE | `mednafen_ngp_libretro.so` | `.ngp`, `.ngc`, `.ngpc`, `.zip` | `neo-geo-pocket-color-romset` |
| **SNK Neo Geo CD** | NeoCD | `neocd_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `neocd_chd` |
| **Atari Jaguar & Jaguar CD** | Virtual Jaguar | `virtualjaguar_libretro.so` | `.j64`, `.jag`, `.chd`, `.cdi` | `atari_jaguar_romset` |
| **Atari 800 / XL / XE** | Atari800 | `atari800_libretro.so` | `.atr`, `.xfd`, `.atx`, `.cas` | `atari-800-xl-xe-collection` |
| **Commodore Amiga CD32** | PUAE | `puae_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `amiga-cd32-redump` |
| **Philips CD-i** | SAME CD-i / MAME | `same_cdi_libretro.so` | `.chd`, `.iso`, `.cue`, `.zip` | `philips-cdi-redump` |
| **Panasonic 3DO** | Opera | `opera_libretro.so` | `.iso`, `.chd`, `.cue`, `.zip` | `Panasonic3DOEuropeRomCollectionByGhostware` |
| **Magnavox Odyssey 2** | O2EM | `o2em_libretro.so` | `.bin`, `.rom`, `.zip` | `odyssey2_videopac_romset` |
| **GCE Vectrex** | VecX | `vecx_libretro.so` | `.vec`, `.bin`, `.gam`, `.zip` | `vectrex_romset_complete` |
| **Fairchild Channel F** | FreeChaF | `freechaf_libretro.so` | `.chf`, `.bin`, `.zip` | `channel-f-romset` |
| **Nintendo Virtual Boy** | Beetle VB | `mednafen_vb_libretro.so` | `.vb`, `.zip` | `pack-roms-nintendo-virtual-boy` |

---

## 4. Vintage Microcomputers (8-Bit & 16-Bit)

- **MS-DOS**: `dosbox_pure_libretro.so` / native DOSBox (`.zip`, `.7z`, `.exe`, `.com`, `.bat`, `.iso`) — `dosgames_202402`
- **Commodore 64**: `vice_x64_libretro.so` (`.d64`, `.t64`, `.prg`, `.tap`, `.crt`) — `Commodore64PPRomCollectionByGhostware`
- **Commodore Amiga (500/1200/4000)**: `puae_libretro.so` (`.adf`, `.ipf`, `.lha`, `.hdf`) — `AmigaRomCollectionByGhostware_201711`
- **Commodore VIC-20**: `vice_xvic_libretro.so` (`.prg`, `.d64`, `.crt`, `.tap`) — `commodore-vic-20-tosec`
- **Commodore 128 & Plus/4**: `vice_x128_libretro.so` & `vice_xplus4_libretro.so` (`.d64`, `.d81`, `.prg`)
- **Amstrad CPC & GX4000**: `cap32_libretro.so` / `crocods_libretro.so` (`.dsk`, `.cpr`, `.sna`, `.cdt`) — `amstrad-cpc-tosec-collection`
- **Tandy Color Computer (CoCo) / Dragon 32**: `xroar_libretro.so` (`.dsk`, `.cas`, `.ccc`, `.rom`) — `tandy-coco-collection`
- **Apple II / IIgs**: `mame_libretro.so` (`.dsk`, `.do`, `.po`, `.2mg`, `.nib`) — `apple_ii_library_4am`
- **Fujitsu FM Towns & Marty**: `mame_libretro.so` / Tsugaru (`.chd`, `.iso`, `.cue`, `.d77`) — `fm-towns-marty-cd-collection`
- **NEC PC-9801**: `np2kai_libretro.so` (`.hdi`, `.fdi`, `.d88`) — `pc9801_games_collection`
- **NEC PC-8801**: `quasi88_libretro.so` (`.d88`, `.cmt`, `.t88`) — `pc8801_games_collection`
- **Sharp X68000**: `px68k_libretro.so` (`.dim`, `.hdf`, `.xdf`) — `SharpX68000RomCollectionByGhostware`
- **Sinclair ZX Spectrum**: `fuse_libretro.so` (`.tzx`, `.tap`, `.z80`, `.sna`) — `ZXSpectrum10000ROMs`
- **Microsoft MSX & MSX2**: `bluemsx_libretro.so` (`.rom`, `.dsk`, `.mx1`, `.mx2`) — `MSX_ROM_Collection`
- **Thomson TO8 / MO5**: `theodore_libretro.so` (`.k7`, `.fd`, `.sap`, `.m5`) — `thomson-to8-mo5-collection`

---

## 5. Arcade Platforms, Laserdisc & Dedicated Handhelds

- **Sega Naomi & Atomiswave**: `flycast_libretro.so` (`.chd`, `.zip`) — `naomi-arcade-gdrom-chd`
- **Sega Model 3**: Standalone `/usr/bin/supermodel -fullscreen` (`.zip`) — `supermodel3_romset`
- **Capcom CPS1, CPS2, CPS3**: `fbneo_libretro.so` (`.zip`, `.chd`) — `CapcomCPS2ByDataghost`
- **Laserdisc Arcade & Daphne**: Standalone `/usr/bin/hypseus -fullscreen` (`.singe`, `.m2v`, `.zip`) — `hypseus-singe-laserdisc-pack`
- **SNK Neo Geo AES/MVS**: `fbneo_libretro.so` (`.zip`, `.7z`) — `NeoGeoRomCollectionByGhostware`
- **Watara Supervision**: `potator_libretro.so` (`.sv`, `.bin`) — `watara-supervision-romset`
- **Mega Duck / Cougar Boy**: `sameduck_libretro.so` (`.duck`, `.bin`) — `megaduck-cougarboy-romset`
- **Nintendo Game & Watch**: `gw_libretro.so` (`.mgw`) — `game-and-watch-simulators`
- **Nintendo Pokemon Mini**: `pokemini_libretro.so` (`.min`) — `pokemon-mini-romset`

---

## 6. Fantasy Consoles, Game Engines & Scripting Runtimes

- **PICO-8**: `retro8_libretro.so` or `/usr/bin/pico8` (`.p8.png`, `.p8`, `.zip`) — `pico8`
- **TIC-80**: `tic80_libretro.so` or `/usr/bin/tic80` (`.tic`, `.png`, `.zip`) — `tic80-games-cartridges`
- **Solarus ARPG Engine**: Standalone `/usr/bin/solarus-run -fullscreen=yes` (`.solarus`, `.zip`) — `solarus-arpg-quests-collection`
- **RPG Maker 2000/2003**: `easyrpg_libretro.so` or `/usr/bin/easyrpg-player` (`.lmt`, `.ldb`, `.zip`) — `easyrpg-rpgmaker-2000-2003-collection`
- **ScummVM Point & Click**: Standalone `/usr/bin/scummvm -f -p` or `scummvm_libretro.so` (`.scummvm`, `.zip`) — `scummvm_freeware_games`
- **Adobe Flash SWF**: Standalone `/usr/bin/ruffle` (`.swf`, `.zip`) — `flash_game_archive_swf`
- **Uzebox 8-Bit**: `uzem_libretro.so` (`.uze`, `.hex`, `.bin`) — `uzebox-8bit-romset`
