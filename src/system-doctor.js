'use strict';

/**
 * Linux Game Launcher v1.0 — Vanilla-System Readiness, Drivers & Console BIOS Doctor
 * Zero external npm dependencies; zero `{ shell: true }` subprocess invocations.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const { spawnSync, execFileSync } = require('child_process');

const LIBRETRO_SYSTEM_ASSETS_BASE = 'https://buildbot.libretro.com/assets/system';
const LIBRETRO_CORES_BASE = 'https://buildbot.libretro.com/nightly/linux/x86_64/latest';
const SONY_PS3_UPDATELIST_URL = 'http://fus01.ps3.update.playstation.net/update/ps3/list/us/ps3-updatelist.txt';

const CONSOLE_BIOS_CATALOG = [
  // Official / Open-Source Direct-Downloadable Firmware & System Assets
  {
    id: 'bios_ps3',
    name: 'Sony PlayStation 3 Official Firmware (PS3UPDAT.PUP)',
    platform: 'Sony PlayStation 3',
    downloadSource: 'official',
    officialType: 'ps3_firmware',
    required: false,
    expectedFiles: ['PS3UPDAT.PUP'],
    notes: 'Downloaded directly from Sony CDN and installed via rpcs3 --headless --installfw.'
  },
  {
    id: 'bios_msx',
    name: 'Microsoft MSX / MSX2 System Data (blueMSX)',
    platform: 'Microsoft MSX',
    downloadSource: 'official',
    officialType: 'libretro_asset',
    assetZip: 'blueMSX.zip',
    extractSubdirs: ['Machines/*', 'Databases/*'],
    checkRelPaths: ['Machines', 'Databases'],
    required: false,
    notes: 'Official Libretro blueMSX machine definitions & ROM database (includes C-BIOS).'
  },
  {
    id: 'bios_psp',
    name: 'Sony PSP System Fonts & Assets (PPSSPP)',
    platform: 'Sony PlayStation Portable',
    downloadSource: 'official',
    officialType: 'libretro_asset',
    assetZip: 'PPSSPP.zip',
    extractSubdirs: [],
    checkRelPaths: ['PPSSPP'],
    required: false,
    notes: 'Official Libretro PPSSPP flash0 font & UI assets.'
  },
  {
    id: 'bios_gc_wii',
    name: 'Nintendo GameCube / Wii Sys Data (Dolphin)',
    platform: 'Nintendo GameCube / Wii',
    downloadSource: 'official',
    officialType: 'libretro_asset',
    assetZip: 'Dolphin.zip',
    extractSubdirs: [],
    checkRelPaths: ['dolphin-emu/Sys'],
    altAbsPaths: ['/usr/share/dolphin-emu/sys'],
    required: false,
    notes: 'Official Dolphin system shaders, fonts & game database.'
  },
  {
    id: 'bios_scummvm',
    name: 'ScummVM Engine Data & Themes',
    platform: 'ScummVM',
    downloadSource: 'official',
    officialType: 'libretro_asset',
    assetZip: 'ScummVM.zip',
    extractSubdirs: [],
    checkRelPaths: ['scummvm'],
    altAbsPaths: ['/usr/share/scummvm'],
    required: false,
    notes: 'Official Libretro ScummVM engine data, shaders & themes.'
  },
  {
    id: 'bios_fbneo',
    name: 'FinalBurn Neo Arcade System Data (hiscore.dat)',
    platform: 'Arcade',
    downloadSource: 'official',
    officialType: 'libretro_asset',
    assetZip: 'FinalBurn%20Neo%20%28hiscore%29.zip',
    extractSubdirs: [],
    checkRelPaths: ['fbneo/hiscore.dat'],
    required: false,
    notes: 'Official FBNeo arcade high-score table data.'
  },
  // Hardware Console BIOS Targets (MD5-verified, case-healed, cross-synced; user-supplied / backup bundle)
  {
    id: 'bios_ps1',
    name: 'Sony PlayStation 1 BIOS (scph5500 / 5501 / 5502)',
    platform: 'Sony PlayStation',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    syncDirs: ['duckstation_bios'],
    files: [
      { name: 'scph5501.bin', md5: ['490f666e1afb15b7362b406ed1cea246'], sizes: [524288], label: 'USA' },
      { name: 'scph5500.bin', md5: ['8dd7d5296a650fac7319bce665a6a53c'], sizes: [524288], label: 'JPN' },
      { name: 'scph5502.bin', md5: ['32736f17079d0b2b7024407c39bd3050'], sizes: [524288], label: 'EUR' }
    ],
    notes: 'Case-sensitive on Linux. Auto-synced between RetroArch system/ and DuckStation bios/.'
  },
  {
    id: 'bios_ps2',
    name: 'Sony PlayStation 2 BIOS (SCPH-*.BIN)',
    platform: 'Sony PlayStation 2',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'pcsx2_bios',
    syncDirs: ['retroarch_pcsx2_bios'],
    files: [
      { name: 'SCPH-39001_BIOS_V7_USA_160.BIN', md5: ['d5ce2c7d119f563ce04bc04dbc3a323e'], sizes: [4194304], label: 'USA v1.60' },
      { name: 'SCPH-70012_BIOS_V12_USA_200.BIN', md5: ['d333558cc14561c1fdc334c75d5f37b7'], sizes: [4194304], label: 'USA Slim v2.00' },
      { name: 'SCPH-39004_BIOS_V7_EUR_160.BIN', md5: ['0d2228e6fd4fb639c9c39d077a9ec10c'], sizes: [4194304], label: 'EUR v1.60' },
      { name: 'SCPH-30000_BIOS_V4_JAP_150.BIN', md5: ['815ac991d8bc3b364696bead3457de7d'], sizes: [4194304], label: 'JPN v1.50' }
    ],
    acceptAnyScph4MB: true,
    notes: 'Auto-synced between ~/.config/PCSX2/bios/ and RetroArch system/pcsx2/bios/.'
  },
  {
    id: 'bios_segacd',
    name: 'Sega CD / Mega CD BIOS (bios_CD_U / E / J)',
    platform: 'Sega CD',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'bios_CD_U.bin', md5: ['2efd74e3232ff260e371b99f84024f7f', '854b9150240a198070150e4566ae1290'], sizes: [131072], label: 'USA' },
      { name: 'bios_CD_E.bin', md5: ['e66fa1dc5820d254611fdcdba0662372'], sizes: [131072], label: 'EUR' },
      { name: 'bios_CD_J.bin', md5: ['278a9397d192149e84e820ac621a8edd'], sizes: [131072], label: 'JPN' }
    ],
    notes: 'Required by Genesis Plus GX and PicoDrive. Auto-extracted if found in local Sega [BIOS] archives.'
  },
  {
    id: 'bios_saturn',
    name: 'Sega Saturn BIOS (sega_101 / mpr-17933)',
    platform: 'Sega Saturn',
    downloadSource: 'user_backup',
    hleCoreZip: 'yabause_libretro.so.zip',
    hleCoreName: 'yabause_libretro.so',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'sega_101.bin', md5: ['85ec9ca47d8f6807718151cbcca8b964'], sizes: [524288], label: 'JPN' },
      { name: 'mpr-17933.bin', md5: ['3240872c70984b6cbfda1586cab68dbe'], sizes: [524288], label: 'USA/EUR' }
    ],
    notes: 'Optional when yabause_libretro.so HLE core is installed (auto-fallback enabled).'
  },
  {
    id: 'bios_dreamcast',
    name: 'Sega Dreamcast BIOS (dc/dc_boot.bin)',
    platform: 'Sega Dreamcast',
    downloadSource: 'user_backup',
    hleCoreName: 'flycast_libretro.so',
    required: false,
    targetDir: 'retroarch_dc',
    files: [
      { name: 'dc_boot.bin', md5: ['e10c53c2f8b90bab96ead2d368858623'], sizes: [2097152], label: 'Boot ROM' },
      { name: 'dc_flash.bin', md5: [], sizes: [131072], label: 'Flash' }
    ],
    notes: 'Optional when Flycast HLE BIOS mode is available.'
  },
  {
    id: 'bios_xbox',
    name: 'Microsoft Xbox BIOS & HDD (mcpx / Complex / HDD)',
    platform: 'Microsoft Xbox',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'xemu_bios',
    syncDirs: ['retroarch_system'],
    files: [
      { name: 'mcpx_1.0.bin', md5: ['d49c52a4102f6df7bcf8d0617ac475ed'], sizes: [512], label: 'MCPX Boot ROM' },
      { name: 'Complex_4627.bin', md5: ['ec00e31e746de2473acfe7903c5a4cb7'], sizes: [1048576], label: 'Flash BIOS' }
    ],
    extraHddFile: 'xbox_hdd.qcow2',
    notes: 'Required by xemu. Auto-synced with ~/.local/share/xemu/xemu/bios/.'
  },
  {
    id: 'bios_pcecd',
    name: 'NEC PC Engine / TurboGrafx-CD (syscard3.pce)',
    platform: 'NEC PC Engine',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'syscard3.pce', md5: ['38179df8f4ac870017db21ebcbf53114'], sizes: [262144], label: 'System Card 3.0' }
    ],
    notes: 'Required for PC Engine CD / TurboGrafx-CD disc images.'
  },
  {
    id: 'bios_3do',
    name: 'Panasonic 3DO BIOS (panafz10.bin)',
    platform: 'Panasonic 3DO',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'panafz10.bin', md5: ['f47264dd47fe30f73ab3c010015c155b'], sizes: [1048576], label: 'FZ-10' },
      { name: 'panafz1.bin', md5: ['c4eb372c7c8d98f91f0c0b7b71a42a1a'], sizes: [1048576], label: 'FZ-1' },
      { name: 'goldstar.bin', md5: ['8639fd5e549bd6238cfee79e3e749114'], sizes: [1048576], label: 'GoldStar' }
    ],
    notes: 'Required by Opera 3DO core (any one of FZ-10, FZ-1, or GoldStar).'
  },
  {
    id: 'bios_lynx',
    name: 'Atari Lynx Boot ROM (lynxboot.img)',
    platform: 'Atari Lynx',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'lynxboot.img', md5: ['fcd403db69f54290b51035d82f835e7b'], sizes: [512], label: 'Boot ROM' }
    ],
    notes: 'Optional with Handy core HLE boot.'
  },
  {
    id: 'bios_coleco',
    name: 'ColecoVision BIOS (colecovision.rom)',
    platform: 'ColecoVision',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'colecovision.rom', md5: ['2c66f5911e5b42b8ebe113403548eee7'], sizes: [8192], label: 'BIOS ROM' }
    ],
    notes: 'Required by Gearcoleco / blueMSX ColecoVision.'
  },
  {
    id: 'bios_intellivision',
    name: 'Mattel Intellivision (exec.bin + grom.bin)',
    platform: 'Mattel Intellivision',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'exec.bin', md5: ['62e761035cb657903761800f4437b8af'], sizes: [8192], label: 'EXEC' },
      { name: 'grom.bin', md5: ['0cd5946c6473e42e8e4c2137785e427f'], sizes: [2048], label: 'GROM' }
    ],
    notes: 'Required by FreeIntv.'
  },
  {
    id: 'bios_channelf',
    name: 'Fairchild Channel F (sl31253.bin + sl31254.bin)',
    platform: 'Fairchild Channel F',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'sl31253.bin', md5: ['ac9804d4c0e9d07e33472e3726ed15c3'], sizes: [1024], label: 'SL31253' },
      { name: 'sl31254.bin', md5: ['da98f4bb3242ab80d76629021027585a'], sizes: [1024], label: 'SL31254' }
    ],
    notes: 'Required by FreeChaF.'
  },
  {
    id: 'bios_neogeo',
    name: 'SNK Neo Geo BIOS (neogeo.zip)',
    platform: 'Arcade',
    downloadSource: 'user_backup',
    required: false,
    targetDir: 'retroarch_fbneo',
    files: [
      { name: 'neogeo.zip', md5: [], sizes: [], label: 'Neo Geo BIOS Pack' }
    ],
    notes: 'Checked in system/fbneo/, system/, and Arcade ROM directories.'
  },
  {
    id: 'bios_gba_nds',
    name: 'Nintendo GBA / DS BIOS (Optional HLE Fallback)',
    platform: 'Nintendo Game Boy Advance',
    downloadSource: 'user_backup',
    hleCoreName: 'mgba_libretro.so',
    required: false,
    targetDir: 'retroarch_system',
    files: [
      { name: 'gba_bios.bin', md5: ['a860e8c0b6d573d191e4ec7db1b1e4f6'], sizes: [16384], label: 'GBA BIOS' },
      { name: 'bios7.bin', md5: ['df692a80a5b1bc90728bc3dfc76cd948'], sizes: [16384], label: 'NDS ARM7' },
      { name: 'bios9.bin', md5: ['a392174eb3e572fed6447e956bde4b25'], sizes: [4096], label: 'NDS ARM9' }
    ],
    notes: 'Optional — mGBA & melonDS include built-in HLE BIOS fallbacks.'
  }
];

function getBiosDirs(options = {}) {
  const homeDir = options.homeDir || os.homedir();
  const raSys = options.retroarchSystemDir || path.join(homeDir, '.config', 'retroarch', 'system');
  const raCores = options.retroarchCoresDir || path.join(homeDir, '.config', 'retroarch', 'cores');
  return {
    homeDir,
    retroarch_system: raSys,
    retroarch_cores: raCores,
    retroarch_dc: path.join(raSys, 'dc'),
    retroarch_fbneo: path.join(raSys, 'fbneo'),
    retroarch_pcsx2_bios: path.join(raSys, 'pcsx2', 'bios'),
    duckstation_bios: path.join(homeDir, '.local', 'share', 'duckstation', 'bios'),
    pcsx2_bios: path.join(homeDir, '.config', 'PCSX2', 'bios'),
    rpcs3_dir: path.join(homeDir, '.config', 'rpcs3'),
    xemu_bios: path.join(homeDir, '.local', 'share', 'xemu', 'xemu', 'bios'),
    xemu_hdd: path.join(homeDir, '.local', 'share', 'xemu', 'xemu', 'hdd')
  };
}

function safeReadText(filePath) {
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  } catch (_) {
    return '';
  }
}

function computeFileMd5(filePath) {
  const hash = crypto.createHash('md5');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex').toLowerCase();
}

function isQcow2File(filePath) {
  let fd = null;
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size < 4 * 1024 * 1024) return false;
    fd = fs.openSync(filePath, 'r');
    const magic = Buffer.alloc(4);
    fs.readSync(fd, magic, 0, 4, 0);
    return magic.toString('hex') === '514649fb';
  } catch (_) {
    return false;
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch (_) {}
    }
  }
}

function findBinary(names, extraPaths = []) {
  const list = Array.isArray(names) ? names : [names];
  const home = os.homedir();
  const pathDirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const searchDirs = Array.from(new Set([
    ...pathDirs,
    '/usr/bin',
    '/usr/local/bin',
    '/bin',
    '/sbin',
    '/usr/sbin',
    path.join(home, '.local', 'bin'),
    path.join(home, 'Applications'),
    path.join(home, '.local', 'share', 'flatpak', 'exports', 'bin'),
    '/var/lib/flatpak/exports/bin'
  ]));

  for (const p of extraPaths) {
    if (p && fs.existsSync(p)) return p;
  }
  for (const name of list) {
    if (path.isAbsolute(name)) {
      if (fs.existsSync(name)) return name;
      continue;
    }
    for (const dir of searchDirs) {
      const cand = path.join(dir, name);
      try {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
      } catch (_) {}
    }
  }
  return null;
}

let _ldconfigCache = null;
function getLdconfigText() {
  if (_ldconfigCache !== null) return _ldconfigCache;
  for (const bin of ['/sbin/ldconfig', '/usr/bin/ldconfig', 'ldconfig']) {
    try {
      const out = execFileSync(bin, ['-p'], { encoding: 'utf8', timeout: 2500, stdio: ['ignore', 'pipe', 'ignore'] });
      if (out) {
        _ldconfigCache = out;
        return out;
      }
    } catch (_) {}
  }
  _ldconfigCache = '';
  return '';
}

function findSharedLib(sonames, { multilib32 = false } = {}) {
  const list = Array.isArray(sonames) ? sonames : [sonames];
  const dirs = multilib32
    ? ['/usr/lib32', '/lib32', '/usr/lib/i386-linux-gnu', '/lib/i386-linux-gnu', '/usr/lib']
    : ['/usr/lib', '/usr/lib64', '/lib', '/lib64', '/usr/lib/x86_64-linux-gnu', '/lib/x86_64-linux-gnu'];

  for (const dir of dirs) {
    if (multilib32 && dir === '/usr/lib') continue;
    for (const name of list) {
      const cand = path.join(dir, name);
      if (fs.existsSync(cand)) return cand;
    }
  }
  const ldText = getLdconfigText();
  if (ldText) {
    for (const line of ldText.split(/\r?\n/)) {
      const trimmed = line.trim();
      for (const name of list) {
        if (!trimmed.startsWith(name + ' ')) continue;
        const is32 = !trimmed.includes('x86-64') && !trimmed.includes('64bit') && (trimmed.includes('i386') || trimmed.includes('lib32') || trimmed.includes('(libc6)'));
        if (multilib32 && is32) return trimmed.split('=>')[1]?.trim() || name;
        if (!multilib32 && !is32) return trimmed.split('=>')[1]?.trim() || name;
      }
    }
  }
  return null;
}

function hasFlatpakApp(appId) {
  const dirs = [
    path.join(os.homedir(), '.local', 'share', 'flatpak', 'exports', 'bin'),
    '/var/lib/flatpak/exports/bin',
    path.join(os.homedir(), '.var', 'app')
  ];
  for (const d of dirs) {
    if (fs.existsSync(path.join(d, appId))) return path.join(d, appId);
  }
  return null;
}

function detectDistro() {
  const raw = safeReadText('/etc/os-release');
  const kv = {};
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    kv[k] = v;
  }
  const id = (kv.ID || '').toLowerCase();
  const idLike = (kv.ID_LIKE || '').toLowerCase();
  const token = `${id} ${idLike}`;

  const managers = {
    pacman: Boolean(findBinary('pacman')),
    yay: Boolean(findBinary('yay')),
    paru: Boolean(findBinary('paru')),
    apt: Boolean(findBinary('apt-get') || findBinary('apt')),
    dnf: Boolean(findBinary('dnf')),
    zypper: Boolean(findBinary('zypper')),
    flatpak: Boolean(findBinary('flatpak'))
  };

  let family = 'generic';
  if (/(arch|endeavouros|manjaro|cachyos|garuda|steamos)/.test(token) || managers.pacman) family = 'arch';
  else if (/(debian|ubuntu|mint|pop|elementary|zorin|kali)/.test(token) || managers.apt) family = 'debian';
  else if (/(fedora|rhel|centos|nobara|rocky|almalinux|bazzite)/.test(token) || managers.dnf) family = 'fedora';
  else if (/(suse|opensuse|tumbleweed|leap)/.test(token) || managers.zypper) family = 'opensuse';

  return {
    id: id || 'linux',
    idLike,
    prettyName: kv.PRETTY_NAME || `${os.type()} ${os.release()}`,
    versionId: kv.VERSION_ID || '',
    family,
    managers
  };
}

function findCoreFile(coreName, coresDir) {
  const dirs = [coresDir, '/usr/lib/libretro', '/usr/local/lib/libretro'].filter(Boolean);
  for (const d of dirs) {
    const cand = path.join(d, coreName);
    if (fs.existsSync(cand)) return cand;
  }
  return null;
}

function countLibretroCores(coresDir) {
  const seen = new Set();
  for (const d of [coresDir, '/usr/lib/libretro', '/usr/local/lib/libretro']) {
    if (!d || !fs.existsSync(d)) continue;
    try {
      for (const f of fs.readdirSync(d)) {
        if (f.endsWith('_libretro.so')) seen.add(f);
      }
    } catch (_) {}
  }
  return seen.size;
}

function findInstalledProtons(homeDir) {
  const roots = [
    path.join(homeDir, '.local', 'share', 'Steam', 'steamapps', 'common'),
    path.join(homeDir, '.steam', 'root', 'steamapps', 'common'),
    path.join(homeDir, '.local', 'share', 'Steam', 'compatibilitytools.d'),
    path.join(homeDir, '.steam', 'root', 'compatibilitytools.d'),
    path.join(homeDir, '.var', 'app', 'com.valvesoftware.Steam', 'data', 'Steam', 'steamapps', 'common'),
    path.join(homeDir, '.var', 'app', 'com.valvesoftware.Steam', 'data', 'Steam', 'compatibilitytools.d'),
    '/usr/share/steam/compatibilitytools.d'
  ];
  const found = new Set();
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    try {
      for (const entry of fs.readdirSync(r)) {
        if (/proton/i.test(entry)) found.add(entry);
      }
    } catch (_) {}
  }
  return Array.from(found).sort();
}

function checkKernelDriver(modNames, pathHints = []) {
  for (const m of modNames) {
    if (fs.existsSync(path.join('/sys/module', m))) {
      return { loaded: true, detail: `Kernel module active: ${m}` };
    }
  }
  const rel = os.release();
  const modBase = path.join('/lib/modules', rel, 'kernel');
  if (fs.existsSync(modBase)) {
    for (const relHint of pathHints) {
      for (const ext of ['', '.ko', '.ko.zst', '.ko.xz', '.ko.gz']) {
        if (fs.existsSync(path.join(modBase, relHint + ext))) {
          return { loaded: true, detail: `Kernel driver available: ${path.basename(relHint)}` };
        }
      }
    }
  }
  return { loaded: false, detail: `Driver not detected (${modNames.join(', ')})` };
}

function checkControllerUdevRules() {
  const dirs = ['/usr/lib/udev/rules.d', '/lib/udev/rules.d', '/etc/udev/rules.d'];
  const matches = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    try {
      for (const f of fs.readdirSync(d)) {
        if (/(game-devices|steam-input|steam-controller|70-joydev|dualsense|playstation|xbox|8bitdo|nintendo)/i.test(f)) {
          matches.push(f);
        }
      }
    } catch (_) {}
  }
  return Array.from(new Set(matches));
}

function findCaseInsensitiveFile(dir, targetName) {
  if (!dir || !fs.existsSync(dir)) return null;
  const exact = path.join(dir, targetName);
  if (fs.existsSync(exact)) return exact;
  const lower = targetName.toLowerCase();
  try {
    for (const f of fs.readdirSync(dir)) {
      if (f.toLowerCase() === lower) return path.join(dir, f);
    }
  } catch (_) {}
  return null;
}

function auditConsoleBios(options = {}) {
  const dirs = getBiosDirs(options);
  const romDirs = Array.isArray(options.romDirectories) ? options.romDirectories : [];
  const items = [];

  for (const spec of CONSOLE_BIOS_CATALOG) {
    let status = 'missing';
    let detail = '';
    const foundFiles = [];
    const missingFiles = [];

    if (spec.id === 'bios_ps3') {
      const verFile = path.join(dirs.rpcs3_dir, 'dev_flash', 'vsh', 'etc', 'version.txt');
      const pupFile = path.join(dirs.rpcs3_dir, 'PS3UPDAT.PUP');
      if (fs.existsSync(verFile)) {
        status = 'ready';
        detail = `PS3 firmware installed (${safeReadText(verFile).trim().slice(0, 48) || 'dev_flash present'})`;
        foundFiles.push(verFile);
      } else if (fs.existsSync(pupFile)) {
        status = 'ready';
        detail = 'PS3UPDAT.PUP downloaded (ready for rpcs3 --headless --installfw)';
        foundFiles.push(pupFile);
      } else {
        detail = 'PS3UPDAT.PUP not installed — click Download Official Firmware';
      }
    } else if (spec.officialType === 'libretro_asset') {
      let ok = true;
      for (const rel of (spec.checkRelPaths || [])) {
        if (!fs.existsSync(path.join(dirs.retroarch_system, rel))) ok = false;
        else foundFiles.push(path.join(dirs.retroarch_system, rel));
      }
      if (!ok && Array.isArray(spec.altAbsPaths)) {
        for (const abs of spec.altAbsPaths) {
          if (fs.existsSync(abs)) {
            ok = true;
            foundFiles.push(abs);
            break;
          }
        }
      }
      if (ok) {
        status = 'ready';
        detail = `Installed in ${foundFiles[0]}`;
      } else {
        detail = `Missing ${spec.assetZip} — 1-click official download available`;
      }
    } else if (spec.id === 'bios_ps2') {
      const checkDirs = [dirs.pcsx2_bios, dirs.retroarch_pcsx2_bios];
      const scphFound = [];
      for (const d of checkDirs) {
        if (!fs.existsSync(d)) continue;
        try {
          for (const f of fs.readdirSync(d)) {
            if (/^scph.*\.bin$/i.test(f)) {
              const full = path.join(d, f);
              if (fs.statSync(full).size >= 4000000) scphFound.push(f);
            }
          }
        } catch (_) {}
      }
      if (scphFound.length > 0) {
        status = 'ready';
        detail = `Found ${Array.from(new Set(scphFound)).slice(0, 3).join(', ')}`;
        foundFiles.push(...Array.from(new Set(scphFound)));
      } else {
        detail = 'No 4 MB PS2 SCPH-*.BIN found in ~/.config/PCSX2/bios/';
      }
    } else if (spec.id === 'bios_neogeo') {
      const cands = [
        path.join(dirs.retroarch_fbneo, 'neogeo.zip'),
        path.join(dirs.retroarch_system, 'neogeo.zip'),
        ...romDirs.map(r => path.join(r, 'Arcade', 'neogeo.zip'))
      ];
      const hit = cands.find(p => fs.existsSync(p));
      if (hit) {
        status = 'ready';
        detail = `Found at ${hit}`;
        foundFiles.push(hit);
      } else {
        detail = 'neogeo.zip not found in system/fbneo/, system/, or Arcade/';
      }
    } else if (Array.isArray(spec.files)) {
      const searchDirs = [dirs[spec.targetDir], ...(spec.syncDirs || []).map(k => dirs[k])].filter(Boolean);
      for (const fSpec of spec.files) {
        let hitPath = null;
        for (const d of searchDirs) {
          const cand = findCaseInsensitiveFile(d, fSpec.name);
          if (cand) {
            hitPath = cand;
            break;
          }
        }
        if (hitPath) foundFiles.push(path.basename(hitPath));
        else missingFiles.push(fSpec.name);
      }

      if (spec.id === 'bios_xbox') {
        const hasCoreBios = !missingFiles.includes('mcpx_1.0.bin') && !missingFiles.includes('Complex_4627.bin');
        const hddPath = path.join(dirs.xemu_hdd, 'xbox_hdd.qcow2');
        const hasHdd = fs.existsSync(hddPath) && isQcow2File(hddPath);
        if (hasCoreBios && hasHdd) {
          status = 'ready';
          detail = 'MCPX, Complex_4627 & valid QCOW2 HDD verified';
        } else if (hasCoreBios) {
          status = 'missing';
          detail = 'BIOS present; xbox_hdd.qcow2 missing or invalid';
        } else {
          detail = `Missing: ${missingFiles.join(', ')}${hasHdd ? '' : ', xbox_hdd.qcow2'}`;
        }
      } else if (foundFiles.length > 0 && (spec.id === 'bios_ps1' || spec.id === 'bios_segacd' || spec.id === 'bios_saturn' || spec.id === 'bios_3do' || spec.id === 'bios_dreamcast' || spec.id === 'bios_gba_nds')) {
        status = 'ready';
        detail = `Found: ${Array.from(new Set(foundFiles)).join(', ')}`;
      } else if (missingFiles.length === 0 && foundFiles.length > 0) {
        status = 'ready';
        detail = `Verified: ${foundFiles.join(', ')}`;
      } else if (spec.hleCoreName && findCoreFile(spec.hleCoreName, dirs.retroarch_cores)) {
        status = 'hle_ready';
        detail = `HLE fallback ready via ${spec.hleCoreName} (external dump optional)`;
      } else {
        detail = `Missing: ${missingFiles.join(', ')}`;
      }
    }

    items.push({
      id: spec.id,
      category: 'bios',
      name: spec.name,
      platform: spec.platform,
      level: spec.downloadSource === 'official' ? 'recommended' : 'optional',
      status,
      detail,
      notes: spec.notes,
      downloadSource: spec.downloadSource,
      officialType: spec.officialType || null,
      assetZip: spec.assetZip || null,
      hleCoreZip: spec.hleCoreZip || null,
      foundFiles,
      missingFiles,
      fixAction: spec.downloadSource === 'official'
        ? (spec.id === 'bios_ps3' ? 'download-ps3-fw' : 'download-official-asset')
        : (spec.hleCoreZip && status === 'missing' ? 'install-hle-core' : 'scan-local-bios'),
      packages: {}
    });
  }

  return items;
}

function auditSystemDependencies(options = {}) {
  const homeDir = options.homeDir || os.homedir();
  const dirs = getBiosDirs(options);
  const distro = detectDistro();
  const checks = [];

  const pushCheck = (entry) => {
    checks.push({
      packages: {},
      fixAction: null,
      detail: '',
      notes: '',
      ...entry
    });
  };

  // 1. CORE RUNTIME, ARCHIVE & DOWNLOAD TOOLS
  const hasUnzip = findBinary('unzip');
  pushCheck({
    id: 'unzip', category: 'core', name: 'unzip (Archive Extractor)', level: 'required',
    status: hasUnzip ? 'ready' : 'missing',
    detail: hasUnzip || 'Required for 1-Click Libretro core installs & .zip ROM extraction',
    packages: { arch: 'unzip', debian: 'unzip', fedora: 'unzip', opensuse: 'unzip' }
  });

  const has7z = findBinary(['7z', '7za', '7zz']);
  pushCheck({
    id: 'p7zip', category: 'core', name: '7-Zip (7z / 7za)', level: 'required',
    status: has7z ? 'ready' : 'missing',
    detail: has7z || 'Required for .7z ROMs & local [BIOS] archive extraction',
    packages: { arch: 'p7zip', debian: 'p7zip-full', fedora: 'p7zip p7zip-plugins', opensuse: 'p7zip-full' }
  });

  const hasTar = findBinary('tar');
  const hasZstd = findBinary('zstd');
  pushCheck({
    id: 'tar_zstd', category: 'core', name: 'tar + gzip / zstd', level: 'required',
    status: (hasTar && hasZstd) ? 'ready' : 'missing',
    detail: (hasTar && hasZstd) ? `${hasTar} + ${hasZstd}` : 'Required for save backups & BIOS bundle export/import',
    packages: { arch: 'tar zstd', debian: 'tar zstd', fedora: 'tar zstd', opensuse: 'tar zstd' }
  });

  const hasCurl = findBinary('curl');
  pushCheck({
    id: 'curl', category: 'core', name: 'curl (HTTP Range Downloader)', level: 'required',
    status: hasCurl ? 'ready' : 'missing',
    detail: hasCurl || 'Required for high-speed segmented ROM downloads & mirror probing',
    packages: { arch: 'curl', debian: 'curl', fedora: 'curl', opensuse: 'curl' }
  });

  const hasFuse2 = findSharedLib(['libfuse.so.2']);
  const hasDevFuse = fs.existsSync('/dev/fuse');
  pushCheck({
    id: 'fuse2', category: 'core', name: 'FUSE 2 (libfuse.so.2 for AppImages)', level: 'required',
    status: (hasFuse2 && hasDevFuse) ? 'ready' : 'missing',
    detail: (hasFuse2 && hasDevFuse) ? `${hasFuse2} + /dev/fuse` : 'Required on vanilla Ubuntu/Arch to run .AppImage emulators & launcher AppImage',
    packages: { arch: 'fuse2', debian: 'libfuse2', fedora: 'fuse-libs', opensuse: 'libfuse2' }
  });

  const hasXdg = findBinary('xdg-open');
  pushCheck({
    id: 'xdg_utils', category: 'core', name: 'xdg-utils (xdg-open)', level: 'required',
    status: hasXdg ? 'ready' : 'missing',
    detail: hasXdg || 'Required for opening external links, manuals & folders',
    packages: { arch: 'xdg-utils', debian: 'xdg-utils', fedora: 'xdg-utils', opensuse: 'xdg-utils' }
  });

  const hasUnrar = findBinary(['unrar', 'unrar-free']);
  pushCheck({
    id: 'unrar', category: 'core', name: 'unrar (.rar ROM Extraction)', level: 'recommended',
    status: hasUnrar ? 'ready' : 'missing',
    detail: hasUnrar || 'Recommended for extracting .rar archives automatically',
    packages: { arch: 'unrar', debian: 'unrar-free', fedora: 'unrar', opensuse: 'unrar' }
  });

  const hasPdf = findBinary('pdftotext');
  pushCheck({
    id: 'poppler', category: 'core', name: 'Poppler (pdftotext)', level: 'recommended',
    status: hasPdf ? 'ready' : 'missing',
    detail: hasPdf || 'Recommended for importing .pdf game lists & instruction manuals',
    packages: { arch: 'poppler', debian: 'poppler-utils', fedora: 'poppler-utils', opensuse: 'poppler-tools' }
  });

  const hasRsync = findBinary('rsync');
  pushCheck({
    id: 'rsync', category: 'core', name: 'rsync (Cloud Save Sync)', level: 'recommended',
    status: hasRsync ? 'ready' : 'missing',
    detail: hasRsync || 'Recommended for fast multi-device save synchronization',
    packages: { arch: 'rsync', debian: 'rsync', fedora: 'rsync', opensuse: 'rsync' }
  });

  const hasPy = findBinary('python3');
  const hasUv = findBinary('uv');
  pushCheck({
    id: 'python_uv', category: 'core', name: 'Python 3 + uv (Optional Plugin & Helper Toolchain)', level: 'optional',
    status: (hasPy && hasUv) ? 'ready' : 'missing',
    detail: (hasPy && hasUv) ? `${hasPy} + ${hasUv}` : 'Optional for third-party plugins and Python helper scripts',
    packages: { arch: 'python uv', debian: 'python3', fedora: 'python3 uv', opensuse: 'python3' }
  });

  // 2. GRAPHICS, VULKAN, 32-BIT MULTILIB, DISPLAY & AUDIO
  const disp = process.env.WAYLAND_DISPLAY
    ? `Wayland (${process.env.WAYLAND_DISPLAY})`
    : (process.env.DISPLAY ? `X11 (${process.env.DISPLAY})` : null);
  pushCheck({
    id: 'display_session', category: 'graphics', name: 'Display Session (Wayland / X11)', level: 'required',
    status: disp ? 'ready' : 'missing',
    detail: disp || 'No WAYLAND_DISPLAY or DISPLAY detected (headless session)'
  });

  if (process.env.WAYLAND_DISPLAY) {
    const hasXw = findBinary('Xwayland');
    pushCheck({
      id: 'xwayland', category: 'graphics', name: 'Xwayland (X11 Emulator Support)', level: 'recommended',
      status: hasXw ? 'ready' : 'missing',
      detail: hasXw || 'Recommended on Wayland so X11-only emulators (xemu, xenia) display cleanly',
      packages: { arch: 'xorg-xwayland', debian: 'xwayland', fedora: 'xorg-x11-server-Xwayland', opensuse: 'xwayland' }
    });
  }

  const hasGL = findSharedLib(['libGL.so.1']);
  const hasEGL = findSharedLib(['libEGL.so.1']);
  pushCheck({
    id: 'opengl_mesa', category: 'graphics', name: 'OpenGL & EGL (Mesa)', level: 'required',
    status: (hasGL && hasEGL) ? 'ready' : 'missing',
    detail: (hasGL && hasEGL) ? `${hasGL}, ${hasEGL}` : 'Required for Electron UI, RetroArch, PCSX2 & Dolphin rendering',
    packages: { arch: 'mesa', debian: 'libgl1-mesa-dri libegl1', fedora: 'mesa-dri-drivers', opensuse: 'Mesa' }
  });

  const hasVk64 = findSharedLib(['libvulkan.so.1']);
  const icdDir = '/usr/share/vulkan/icd.d';
  let icdFiles = [];
  if (fs.existsSync(icdDir)) {
    try { icdFiles = fs.readdirSync(icdDir).filter(f => f.endsWith('.json')); } catch (_) {}
  }
  pushCheck({
    id: 'vulkan_64', category: 'graphics', name: 'Vulkan 64-bit Loader & GPU ICD', level: 'required',
    status: (hasVk64 && icdFiles.length > 0) ? 'ready' : 'missing',
    detail: (hasVk64 && icdFiles.length > 0)
      ? `Active ICDs: ${icdFiles.slice(0, 3).join(', ')}${icdFiles.length > 3 ? ` (+${icdFiles.length - 3})` : ''}`
      : 'Install Vulkan loader + GPU driver (RADV/ANV/NVIDIA) for DXVK, RPCS3, DuckStation & PCSX2',
    packages: { arch: 'vulkan-icd-loader', debian: 'libvulkan1 mesa-vulkan-drivers', fedora: 'vulkan-loader mesa-vulkan-drivers', opensuse: 'libvulkan1' }
  });

  const hasVk32 = findSharedLib(['libvulkan.so.1'], { multilib32: true });
  const hasGL32 = findSharedLib(['libGL.so.1'], { multilib32: true });
  pushCheck({
    id: 'vulkan_32_multilib', category: 'graphics', name: '32-bit Multilib Vulkan & OpenGL (Proton/Steam)', level: 'recommended',
    status: (hasVk32 && hasGL32) ? 'ready' : 'missing',
    detail: (hasVk32 && hasGL32) ? '32-bit Vulkan/OpenGL ready for Windows games via Wine/Proton/Steam' : 'Enable multilib (lib32) for 32-bit Windows games in Proton, Wine & Steam',
    packages: {
      arch: 'lib32-vulkan-icd-loader lib32-mesa',
      debian: 'mesa-vulkan-drivers:i386 libgl1-mesa-dri:i386',
      fedora: 'vulkan-loader.i686 mesa-dri-drivers.i686',
      opensuse: 'libvulkan1-32bit Mesa-32bit'
    }
  });

  const runtimeDir = process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid ? process.getuid() : 1000}`;
  const hasAudioSocket = fs.existsSync(path.join(runtimeDir, 'pipewire-0')) || fs.existsSync(path.join(runtimeDir, 'pulse', 'native'));
  const hasAudioBin = findBinary(['pipewire', 'pulseaudio']);
  pushCheck({
    id: 'audio_stack', category: 'graphics', name: 'Audio Stack (PipeWire / PulseAudio)', level: 'required',
    status: (hasAudioSocket || (hasAudioBin && fs.existsSync('/dev/snd'))) ? 'ready' : 'missing',
    detail: hasAudioSocket ? 'Live audio server socket active' : (hasAudioBin ? `Installed (${hasAudioBin})` : 'PipeWire or PulseAudio needed for game audio'),
    packages: { arch: 'pipewire pipewire-pulse', debian: 'pipewire pipewire-pulse', fedora: 'pipewire pipewire-pulseaudio', opensuse: 'pipewire pipewire-pulseaudio' }
  });

  // 3. PROTON, WINE & PC STORE RUNNERS
  const hasSteam = findBinary('steam') || hasFlatpakApp('com.valvesoftware.Steam');
  pushCheck({
    id: 'steam', category: 'proton', name: 'Steam Client', level: 'recommended',
    status: hasSteam ? 'ready' : 'missing',
    detail: hasSteam || 'Needed for Steam library import, Steam Input & Valve Proton',
    packages: { arch: 'steam', debian: 'steam-installer', fedora: 'steam', opensuse: 'steam', flatpak: 'com.valvesoftware.Steam' }
  });

  const protons = findInstalledProtons(homeDir);
  pushCheck({
    id: 'proton', category: 'proton', name: 'Valve Proton / GE-Proton', level: 'recommended',
    status: protons.length > 0 ? 'ready' : 'missing',
    detail: protons.length > 0 ? `Detected: ${protons.slice(0, 3).join(', ')}${protons.length > 3 ? ` (+${protons.length - 3})` : ''}` : 'Enable Steam Play or install GE-Proton / ProtonUp-Qt for Windows games',
    packages: { aur: 'proton-ge-custom-bin', flatpak: 'net.davidotek.pupgui2' }
  });

  const hasWine = findBinary(['wine', 'wine64']);
  const hasWinetricks = findBinary('winetricks');
  pushCheck({
    id: 'wine', category: 'proton', name: 'Wine + Winetricks', level: 'recommended',
    status: (hasWine && hasWinetricks) ? 'ready' : 'missing',
    detail: (hasWine && hasWinetricks) ? `${hasWine} + ${hasWinetricks}` : 'Recommended for standalone Windows .exe games & prefix dependencies',
    packages: { arch: 'wine winetricks', debian: 'wine winetricks', fedora: 'wine winetricks', opensuse: 'wine winetricks' }
  });

  const hasUmu = findBinary('umu-run');
  pushCheck({
    id: 'umu_launcher', category: 'proton', name: 'UMU Launcher (Proton Outside Steam)', level: 'optional',
    status: hasUmu ? 'ready' : 'missing',
    detail: hasUmu || 'Optional unified Proton runner for non-Steam Windows games',
    packages: { aur: 'umu-launcher', fedora: 'umu-launcher' }
  });

  const hasGamescope = findBinary('gamescope');
  pushCheck({
    id: 'gamescope', category: 'proton', name: 'Gamescope Micro-Compositor (FSR/HDR)', level: 'optional',
    status: hasGamescope ? 'ready' : 'missing',
    detail: hasGamescope || 'Optional for Couch Mode FSR upscaling, HDR & frame pacing',
    packages: { arch: 'gamescope', debian: 'gamescope', fedora: 'gamescope', opensuse: 'gamescope' }
  });

  const pcStoresFound = [];
  if (findBinary('heroic') || hasFlatpakApp('com.heroicgameslauncher.hgl')) pcStoresFound.push('Heroic');
  if (findBinary('lutris') || hasFlatpakApp('net.lutris.Lutris')) pcStoresFound.push('Lutris');
  if (findBinary('bottles') || hasFlatpakApp('com.usebottles.bottles')) pcStoresFound.push('Bottles');
  pushCheck({
    id: 'pc_stores', category: 'proton', name: 'PC Store Launchers (Heroic / Lutris / Bottles)', level: 'optional',
    status: pcStoresFound.length > 0 ? 'ready' : 'missing',
    detail: pcStoresFound.length > 0 ? `Detected: ${pcStoresFound.join(', ')}` : 'Optional for Epic, GOG & Amazon Games integration',
    packages: { arch: 'lutris', flatpak: 'com.heroicgameslauncher.hgl' }
  });

  // 4. CONTROLLER DRIVERS, KERNEL MODULES, UDEV & BLUETOOTH
  const xboxDrv = checkKernelDriver(['xpad', 'xone', 'hid_xpadneo'], ['drivers/input/joystick/xpad']);
  pushCheck({
    id: 'kernel_xbox_driver', category: 'controllers', name: 'Xbox Controller Kernel Driver (xpad / xone / xpadneo)', level: 'recommended',
    status: xboxDrv.loaded ? 'ready' : 'missing',
    detail: xboxDrv.detail,
    packages: { aur: 'xpadneo-dkms' }
  });

  const psDrv = checkKernelDriver(['hid_playstation', 'hid_sony'], ['drivers/hid/hid-playstation', 'drivers/hid/hid-sony']);
  pushCheck({
    id: 'kernel_playstation_driver', category: 'controllers', name: 'PlayStation Driver (DualSense / DualShock 4)', level: 'recommended',
    status: psDrv.loaded ? 'ready' : 'missing',
    detail: psDrv.detail
  });

  const ninDrv = checkKernelDriver(['hid_nintendo'], ['drivers/hid/hid-nintendo']);
  pushCheck({
    id: 'kernel_nintendo_driver', category: 'controllers', name: 'Nintendo Driver (Switch Pro / Joy-Con)', level: 'recommended',
    status: ninDrv.loaded ? 'ready' : 'missing',
    detail: ninDrv.detail
  });

  const udevRules = checkControllerUdevRules();
  pushCheck({
    id: 'controller_udev_rules', category: 'controllers', name: 'Controller udev Rules (game-devices-udev / steam-devices)', level: 'recommended',
    status: udevRules.length > 0 ? 'ready' : 'missing',
    detail: udevRules.length > 0 ? `Found: ${udevRules.slice(0, 3).join(', ')}` : 'Install udev rules so non-root users can access Xbox/DualSense/8BitDo controllers',
    packages: { arch: 'game-devices-udev', aur: 'game-devices-udev', debian: 'steam-devices', fedora: 'steam-devices', opensuse: 'steam-devices' }
  });

  let uinputWritable = false;
  try {
    if (fs.existsSync('/dev/uinput')) {
      fs.accessSync('/dev/uinput', fs.constants.R_OK | fs.constants.W_OK);
      uinputWritable = true;
    }
  } catch (_) {}
  const devInputOk = fs.existsSync('/dev/input');
  pushCheck({
    id: 'uinput_permissions', category: 'controllers', name: '/dev/input & /dev/uinput Permissions', level: 'recommended',
    status: (devInputOk && uinputWritable) ? 'ready' : 'missing',
    detail: (devInputOk && uinputWritable)
      ? '/dev/input present and /dev/uinput writable'
      : 'Add user to "input" group & install udev rules for Steam Input / remapping',
    packages: { arch: 'game-devices-udev', debian: 'steam-devices', fedora: 'steam-devices', opensuse: 'steam-devices' }
  });

  const hasSdl = findSharedLib(['libSDL2-2.0.so.0', 'libSDL3.so.0']);
  pushCheck({
    id: 'sdl_gamepad', category: 'controllers', name: 'SDL2 / SDL3 Gamepad Library', level: 'recommended',
    status: hasSdl ? 'ready' : 'missing',
    detail: hasSdl || 'Needed for PCSX2, DuckStation, RPCS3 & Dolphin controller hotplug',
    packages: { arch: 'sdl2 sdl3', debian: 'libsdl2-2.0-0', fedora: 'SDL2', opensuse: 'libSDL2-2_0-0' }
  });

  const hasBt = findBinary('bluetoothctl');
  pushCheck({
    id: 'bluetooth_controllers', category: 'controllers', name: 'Bluetooth Stack (Wireless Gamepads)', level: 'optional',
    status: (hasBt && fs.existsSync('/sys/class/bluetooth')) ? 'ready' : 'missing',
    detail: (hasBt && fs.existsSync('/sys/class/bluetooth')) ? 'bluetoothctl + adapter detected' : 'Optional for wireless Xbox, DualSense, Switch Pro & 8BitDo gamepads',
    packages: { arch: 'bluez bluez-utils', debian: 'bluez', fedora: 'bluez', opensuse: 'bluez' }
  });

  // 5. RETROARCH, LIBRETRO CORES & STANDALONE EMULATORS
  const hasRa = findBinary('retroarch') || hasFlatpakApp('org.libretro.RetroArch');
  pushCheck({
    id: 'retroarch', category: 'emulators', name: 'RetroArch (Multi-System Core Host)', level: 'required',
    status: hasRa ? 'ready' : 'missing',
    detail: hasRa || 'Required for 30+ console, handheld, arcade & microcomputer cores',
    packages: { arch: 'retroarch', debian: 'retroarch', fedora: 'retroarch', opensuse: 'retroarch', flatpak: 'org.libretro.RetroArch' }
  });

  const coreCount = countLibretroCores(dirs.retroarch_cores);
  pushCheck({
    id: 'libretro_cores_pool', category: 'emulators', name: 'Libretro Emulator Cores', level: 'recommended',
    status: coreCount >= 15 ? 'ready' : 'missing',
    detail: `${coreCount} Libretro .so cores detected across system & ~/.config/retroarch/cores/`,
    fixAction: 'install-missing-cores'
  });

  const standaloneEmus = [
    { id: 'duckstation', name: 'DuckStation Qt (PlayStation 1)', bins: ['duckstation-qt', 'duckstation.AppImage'], flatpak: 'org.duckstation.DuckStation', level: 'recommended', packages: { aur: 'duckstation-gpl', flatpak: 'org.duckstation.DuckStation' } },
    { id: 'pcsx2', name: 'PCSX2 Qt (PlayStation 2)', bins: ['pcsx2-qt', 'pcsx2', 'pcsx2.AppImage'], flatpak: 'net.pcsx2.PCSX2', level: 'recommended', packages: { arch: 'pcsx2', flatpak: 'net.pcsx2.PCSX2' } },
    { id: 'rpcs3', name: 'RPCS3 (PlayStation 3)', bins: ['rpcs3', 'rpcs3.AppImage'], extra: ['/opt/rpcs3/usr/bin/rpcs3'], flatpak: 'net.rpcs3.RPCS3', level: 'recommended', packages: { aur: 'rpcs3-bin', flatpak: 'net.rpcs3.RPCS3' } },
    { id: 'dolphin', name: 'Dolphin Emulator (GameCube / Wii)', bins: ['dolphin-emu'], flatpak: 'org.DolphinEmu.dolphin-emu', level: 'recommended', packages: { arch: 'dolphin-emu', debian: 'dolphin-emu', fedora: 'dolphin-emu', opensuse: 'dolphin-emu', flatpak: 'org.DolphinEmu.dolphin-emu' } },
    { id: 'xemu', name: 'xemu (Original Xbox)', bins: ['xemu', 'xemu.AppImage'], flatpak: 'app.xemu.xemu', level: 'recommended', packages: { aur: 'xemu-bin', flatpak: 'app.xemu.xemu' } },
    { id: 'xenia', name: 'Xenia Canary (Xbox 360 / XBLA)', bins: ['xenia-canary', 'xenia-canary.AppImage', 'xenia_canary_linux.AppImage'], level: 'recommended', packages: { aur: 'xenia-canary-bin' } },
    { id: 'n3ds', name: 'Nintendo 3DS (Azahar / Lime3DS / Citra)', bins: ['azahar', 'lime3ds', 'citra-qt'], core: 'citra_libretro.so', flatpak: 'org.azahar_emu.Azahar', level: 'optional', packages: { flatpak: 'org.azahar_emu.Azahar' } },
    { id: 'switch_emu', name: 'Nintendo Switch (Ryujinx / Suyu / Eden)', bins: ['ryujinx', 'Ryujinx', 'suyu', 'eden', 'Ryujinx.AppImage'], level: 'optional', packages: {} },
    { id: 'cemu', name: 'Cemu (Nintendo Wii U)', bins: ['cemu', 'Cemu', 'Cemu.AppImage'], flatpak: 'info.cemu.Cemu', level: 'optional', packages: { aur: 'cemu', flatpak: 'info.cemu.Cemu' } },
    { id: 'vita3k', name: 'Vita3K (PlayStation Vita)', bins: ['vita3k', 'Vita3K', 'Vita3K.AppImage'], level: 'optional', packages: {} },
    { id: 'mame_scummvm', name: 'MAME / PPSSPP / ScummVM', bins: ['mame', 'ppsspp', 'scummvm'], level: 'optional', packages: { arch: 'mame ppsspp scummvm', debian: 'mame scummvm', fedora: 'mame scummvm' } }
  ];

  for (const emu of standaloneEmus) {
    const binHit = findBinary(emu.bins, emu.extra || []);
    const fpHit = emu.flatpak ? hasFlatpakApp(emu.flatpak) : null;
    const coreHit = emu.core ? findCoreFile(emu.core, dirs.retroarch_cores) : null;
    const hit = binHit || fpHit || coreHit;
    pushCheck({
      id: emu.id, category: 'emulators', name: emu.name, level: emu.level,
      status: hit ? 'ready' : 'missing',
      detail: hit || 'Not installed',
      packages: emu.packages
    });
  }

  // 6. ROM COMPRESSION, PERFORMANCE GOVERNOR & HUD TOOLS
  const hasChdman = findBinary('chdman');
  pushCheck({
    id: 'chdman', category: 'tools', name: 'chdman (CHD Disc Compressor)', level: 'optional',
    status: hasChdman ? 'ready' : 'missing',
    detail: hasChdman || 'Optional for Space Saver .iso/.cue → .chd compression',
    packages: { arch: 'mame-tools', debian: 'mame-tools', fedora: 'mame-tools' }
  });

  const hasDolphinTool = findBinary('dolphintool');
  pushCheck({
    id: 'dolphintool', category: 'tools', name: 'dolphintool (RVZ Disc Compressor)', level: 'optional',
    status: hasDolphinTool ? 'ready' : 'missing',
    detail: hasDolphinTool || 'Optional for GameCube/Wii .iso → .rvz compression',
    packages: { arch: 'dolphin-emu', debian: 'dolphin-emu', fedora: 'dolphin-emu', opensuse: 'dolphin-emu' }
  });

  const hasGamemode = findBinary('gamemoderun');
  pushCheck({
    id: 'gamemode', category: 'tools', name: 'GameMode (CPU Performance Governor)', level: 'optional',
    status: hasGamemode ? 'ready' : 'missing',
    detail: hasGamemode || 'Optional automatic CPU governor tuning during gameplay',
    packages: { arch: 'gamemode lib32-gamemode', debian: 'gamemode', fedora: 'gamemode', opensuse: 'gamemode' }
  });

  const hasMangohud = findBinary('mangohud');
  pushCheck({
    id: 'mangohud', category: 'tools', name: 'MangoHud (FPS & Frametime Overlay)', level: 'optional',
    status: hasMangohud ? 'ready' : 'missing',
    detail: hasMangohud || 'Optional Vulkan/OpenGL FPS, temperature & frametime HUD',
    packages: { arch: 'mangohud lib32-mangohud', debian: 'mangohud', fedora: 'mangohud', opensuse: 'mangohud' }
  });

  const hasXdotool = findBinary('xdotool');
  pushCheck({
    id: 'xdotool', category: 'tools', name: 'xdotool (X11 Window Focus Helper)', level: 'optional',
    status: hasXdotool ? 'ready' : 'missing',
    detail: hasXdotool || 'Optional helper for X11 window management',
    packages: { arch: 'xdotool', debian: 'xdotool', fedora: 'xdotool', opensuse: 'xdotool' }
  });

  // 7. CONSOLE BIOS & FIRMWARE
  const biosChecks = auditConsoleBios(options);
  checks.push(...biosChecks);

  const summary = {
    total: checks.length,
    ready: checks.filter(c => c.status === 'ready').length,
    hleReady: checks.filter(c => c.status === 'hle_ready').length,
    missingRequired: checks.filter(c => c.status === 'missing' && c.level === 'required').length,
    missingRecommended: checks.filter(c => c.status === 'missing' && c.level === 'recommended').length,
    missingOptional: checks.filter(c => c.status === 'missing' && c.level === 'optional').length,
    biosTotal: biosChecks.length,
    biosReady: biosChecks.filter(c => c.status === 'ready').length,
    biosHleReady: biosChecks.filter(c => c.status === 'hle_ready').length,
    biosMissing: biosChecks.filter(c => c.status === 'missing').length
  };

  const report = {
    generatedAt: new Date().toISOString(),
    distro,
    kernel: os.release(),
    arch: os.arch(),
    checks,
    summary
  };
  report.installCommands = generateInstallCommands(report);
  return report;
}

function generateInstallCommands(report) {
  const buckets = { arch: new Set(), aur: new Set(), debian: new Set(), fedora: new Set(), opensuse: new Set(), flatpak: new Set() };
  for (const c of (report?.checks || [])) {
    if (c.status !== 'missing' || !c.packages) continue;
    for (const key of Object.keys(buckets)) {
      if (typeof c.packages[key] === 'string' && c.packages[key].trim()) {
        for (const pkg of c.packages[key].trim().split(/\s+/)) {
          if (/^[a-zA-Z0-9@._:+/-]+$/.test(pkg)) buckets[key].add(pkg);
        }
      }
    }
  }
  const archList = Array.from(buckets.arch).join(' ');
  const aurList = Array.from(buckets.aur).join(' ');
  const debList = Array.from(buckets.debian).join(' ');
  const fedList = Array.from(buckets.fedora).join(' ');
  const suseList = Array.from(buckets.opensuse).join(' ');
  const fpList = Array.from(buckets.flatpak).join(' ');

  return {
    arch: [
      archList ? `sudo pacman -S --needed ${archList}` : '# All official Arch packages already installed!',
      aurList ? `yay -S --needed ${aurList}` : ''
    ].filter(Boolean).join('\n'),
    debian: debList
      ? `sudo dpkg --add-architecture i386\nsudo apt update\nsudo apt install -y ${debList}`
      : '# All Debian/Ubuntu packages already installed!',
    fedora: fedList
      ? `sudo dnf install -y ${fedList}`
      : '# All Fedora packages already installed!',
    opensuse: suseList
      ? `sudo zypper install -y ${suseList}`
      : '# All openSUSE packages already installed!',
    flatpak: fpList
      ? `flatpak install -y flathub ${fpList}`
      : '# All optional Flatpak apps already installed!'
  };
}

function buildBootstrapScript(report, targetFamily = 'auto') {
  const family = targetFamily === 'auto'
    ? (report?.distro?.family && report.distro.family !== 'generic' ? report.distro.family : 'arch')
    : targetFamily;
  const cmds = report?.installCommands || generateInstallCommands(report);
  const selected = cmds[family] || cmds.arch || '';
  return [
    '#!/usr/bin/env bash',
    '# Generated by Linux Game Launcher v1.0 — System & BIOS Readiness Doctor',
    `# Distro profile: ${family} | Generated: ${new Date().toISOString()}`,
    'set -euo pipefail',
    '',
    'echo "Installing missing dependencies for Linux Game Launcher..."',
    selected,
    '',
    'echo "Done! Re-run ./launch-linux-game-launcher.sh --doctor to verify."',
    ''
  ].join('\n');
}

function isSafeExternalHttpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch (_) {
    return { ok: false, error: 'Invalid URL format' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('127.') ||
    host.startsWith('169.254.') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: `Blocked loopback/metadata host: ${host}` };
  }
  return { ok: true, url: parsed.toString() };
}

function downloadUrlToFile(rawUrl, destPath, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 6) return reject(new Error('Too many redirects'));
    const check = isSafeExternalHttpUrl(rawUrl);
    if (!check.ok) return reject(new Error(check.error));
    const parsed = new URL(check.url);
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.get(parsed, { headers: { 'User-Agent': 'LinuxGameLauncher/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, parsed).toString();
        return downloadUrlToFile(nextUrl, destPath, redirectCount + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} downloading ${parsed.hostname}`));
      }
      const out = fs.createWriteStream(destPath);
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve(destPath)));
      out.on('error', (err) => {
        try { fs.unlinkSync(destPath); } catch (_) {}
        reject(err);
      });
    });
    req.setTimeout(120000, () => req.destroy(new Error('Download timed out')));
    req.on('error', reject);
  });
}

function fetchTextSimple(rawUrl, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) return reject(new Error('Too many redirects'));
    const check = isSafeExternalHttpUrl(rawUrl);
    if (!check.ok) return reject(new Error(check.error));
    const parsed = new URL(check.url);
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.get(parsed, { headers: { 'User-Agent': 'LinuxGameLauncher/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return fetchTextSimple(new URL(res.headers.location, parsed).toString(), redirectCount + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.setTimeout(20000, () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
  });
}

function syncCrossEmulatorBios(options = {}) {
  const dirs = getBiosDirs(options);
  const synced = [];
  const copyIfMissing = (src, dst) => {
    if (!fs.existsSync(src) || fs.existsSync(dst)) return;
    try {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      synced.push(dst);
    } catch (_) {}
  };

  // PS1 RetroArch <-> DuckStation + case heal
  for (const name of ['scph5500.bin', 'scph5501.bin', 'scph5502.bin']) {
    const raHit = findCaseInsensitiveFile(dirs.retroarch_system, name);
    const dsHit = findCaseInsensitiveFile(dirs.duckstation_bios, name);
    if (raHit && !fs.existsSync(path.join(dirs.retroarch_system, name))) copyIfMissing(raHit, path.join(dirs.retroarch_system, name));
    if (raHit && !dsHit) copyIfMissing(raHit, path.join(dirs.duckstation_bios, name));
    if (dsHit && !raHit) copyIfMissing(dsHit, path.join(dirs.retroarch_system, name));
  }

  // PS2 PCSX2 <-> RetroArch
  if (fs.existsSync(dirs.pcsx2_bios)) {
    try {
      for (const f of fs.readdirSync(dirs.pcsx2_bios)) {
        if (/^scph.*\.bin$/i.test(f)) copyIfMissing(path.join(dirs.pcsx2_bios, f), path.join(dirs.retroarch_pcsx2_bios, f));
      }
    } catch (_) {}
  }

  // Xbox xemu <-> RetroArch
  for (const name of ['mcpx_1.0.bin', 'Complex_4627.bin']) {
    const xeHit = findCaseInsensitiveFile(dirs.xemu_bios, name);
    const raHit = findCaseInsensitiveFile(dirs.retroarch_system, name);
    if (xeHit && !raHit) copyIfMissing(xeHit, path.join(dirs.retroarch_system, name));
    if (raHit && !xeHit) copyIfMissing(raHit, path.join(dirs.xemu_bios, name));
  }

  return synced;
}

async function installBlueMsxAssets(systemDir) {
  const targetDir = systemDir || getBiosDirs().retroarch_system;
  fs.mkdirSync(targetDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-bluemsx-'));
  const tmpZip = path.join(tmpDir, 'blueMSX.zip');
  try {
    await downloadUrlToFile(`${LIBRETRO_SYSTEM_ASSETS_BASE}/blueMSX.zip`, tmpZip);
    execFileSync('unzip', ['-oq', tmpZip, 'Machines/*', 'Databases/*', '-d', targetDir], { stdio: 'ignore', timeout: 60000 });
    return { success: true, targetDir, asset: 'blueMSX.zip' };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
}

async function provisionOfficialBiosAndAssets(options = {}) {
  const dirs = getBiosDirs(options);
  const includePs3Firmware = Boolean(options.includePs3Firmware);
  const targetId = options.targetId || null;
  fs.mkdirSync(dirs.retroarch_system, { recursive: true });

  const installed = [];
  const errors = [];
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-official-bios-'));

  try {
    for (const spec of CONSOLE_BIOS_CATALOG) {
      if (targetId && spec.id !== targetId) continue;

      if (spec.id === 'bios_ps3' && (includePs3Firmware || targetId === 'bios_ps3')) {
        try {
          const verFile = path.join(dirs.rpcs3_dir, 'dev_flash', 'vsh', 'etc', 'version.txt');
          if (!fs.existsSync(verFile) || targetId === 'bios_ps3') {
            const listTxt = await fetchTextSimple(SONY_PS3_UPDATELIST_URL);
            const match = listTxt.match(/ImageVersion=[^\n]*\r?\n[^]*?(http:\/\/[^\s]+PS3UPDAT\.PUP)/i) || listTxt.match(/(https?:\/\/[^\s]+PS3UPDAT\.PUP)/i);
            if (!match) throw new Error('Could not parse Sony PS3UPDAT.PUP URL from updatelist');
            fs.mkdirSync(dirs.rpcs3_dir, { recursive: true });
            const pupPath = path.join(dirs.rpcs3_dir, 'PS3UPDAT.PUP');
            await downloadUrlToFile(match[1], pupPath);
            const rpcs3Bin = findBinary('rpcs3', ['/opt/rpcs3/usr/bin/rpcs3']);
            if (rpcs3Bin) {
              try {
                spawnSync(rpcs3Bin, ['--headless', '--installfw', pupPath], { stdio: 'ignore', timeout: 120000 });
              } catch (_) {}
            }
            installed.push('PS3UPDAT.PUP');
          }
        } catch (err) {
          errors.push(`PS3 firmware: ${err.message}`);
        }
        continue;
      }

      if (spec.officialType === 'libretro_asset') {
        const alreadyPresent = (spec.checkRelPaths || []).every(rel => fs.existsSync(path.join(dirs.retroarch_system, rel)));
        if (alreadyPresent && !targetId) continue;
        try {
          const localZip = path.join(tmpRoot, `${spec.id}.zip`);
          await downloadUrlToFile(`${LIBRETRO_SYSTEM_ASSETS_BASE}/${spec.assetZip}`, localZip);
          const args = ['-oq', localZip, ...(spec.extractSubdirs || []), '-d', dirs.retroarch_system];
          execFileSync('unzip', args, { stdio: 'ignore', timeout: 60000 });
          installed.push(decodeURIComponent(spec.assetZip));
        } catch (err) {
          errors.push(`${spec.name}: ${err.message}`);
        }
      }

      if (spec.id === 'bios_saturn' && (targetId === 'bios_saturn' || !findCoreFile('yabause_libretro.so', dirs.retroarch_cores))) {
        const hasRealSaturn = findCaseInsensitiveFile(dirs.retroarch_system, 'sega_101.bin') || findCaseInsensitiveFile(dirs.retroarch_system, 'mpr-17933.bin');
        if (!hasRealSaturn) {
          try {
            fs.mkdirSync(dirs.retroarch_cores, { recursive: true });
            const coreZip = path.join(tmpRoot, 'yabause_libretro.so.zip');
            await downloadUrlToFile(`${LIBRETRO_CORES_BASE}/yabause_libretro.so.zip`, coreZip);
            execFileSync('unzip', ['-oq', coreZip, '-d', dirs.retroarch_cores], { stdio: 'ignore', timeout: 60000 });
            installed.push('yabause_libretro.so (Saturn HLE)');
          } catch (err) {
            errors.push(`Saturn HLE core: ${err.message}`);
          }
        }
      }
    }

    const synced = syncCrossEmulatorBios(options);
    return { success: errors.length === 0 || installed.length > 0, installed, synced, errors };
  } finally {
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) {}
  }
}

function buildMd5LookupMap() {
  const md5Map = new Map();
  const nameMap = new Map();
  for (const spec of CONSOLE_BIOS_CATALOG) {
    if (!Array.isArray(spec.files)) continue;
    for (const f of spec.files) {
      nameMap.set(f.name.toLowerCase(), { spec, fileSpec: f });
      for (const h of (f.md5 || [])) {
        md5Map.set(h.toLowerCase(), { spec, fileSpec: f });
      }
    }
  }
  return { md5Map, nameMap };
}

function scanAndImportBiosFromPaths(searchPaths, options = {}) {
  const dirs = getBiosDirs(options);
  const { md5Map, nameMap } = buildMd5LookupMap();
  const imported = [];
  const skipped = [];
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-bios-scan-'));
  let maxExtracted = 250;

  const tryInstallCandidate = (filePath) => {
    let st;
    try {
      st = fs.lstatSync(filePath);
      if (st.isSymbolicLink() || !st.isFile()) return;
    } catch (_) {
      return;
    }
    if (st.size > 12 * 1024 * 1024) return;

    const base = path.basename(filePath);
    const lower = base.toLowerCase();
    let match = null;

    if (st.size <= 5 * 1024 * 1024) {
      try {
        const md5 = computeFileMd5(filePath);
        if (md5Map.has(md5)) match = md5Map.get(md5);
      } catch (_) {}
    }

    if (!match && nameMap.has(lower)) {
      const cand = nameMap.get(lower);
      if (!cand.fileSpec.sizes || cand.fileSpec.sizes.length === 0 || cand.fileSpec.sizes.includes(st.size)) {
        match = cand;
      }
    }

    if (!match && /^scph.*\.bin$/i.test(base) && st.size >= 4000000 && st.size <= 4300000) {
      const dest = path.join(dirs.pcsx2_bios, base);
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dirs.pcsx2_bios, { recursive: true });
        fs.copyFileSync(filePath, dest);
        imported.push({ name: base, platform: 'Sony PlayStation 2', dest });
      }
      return;
    }

    if (!match && lower === 'xbox_hdd.qcow2' && isQcow2File(filePath)) {
      const dest = path.join(dirs.xemu_hdd, 'xbox_hdd.qcow2');
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dirs.xemu_hdd, { recursive: true });
        fs.copyFileSync(filePath, dest);
        imported.push({ name: 'xbox_hdd.qcow2', platform: 'Microsoft Xbox', dest });
      }
      return;
    }

    if (!match) return;
    const targetDir = dirs[match.spec.targetDir] || dirs.retroarch_system;
    const dest = path.join(targetDir, match.fileSpec.name);
    if (fs.existsSync(dest)) {
      skipped.push(match.fileSpec.name);
      return;
    }
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(filePath, dest);
    imported.push({ name: match.fileSpec.name, platform: match.spec.platform, dest });
    for (const syncKey of (match.spec.syncDirs || [])) {
      const sd = dirs[syncKey];
      if (sd) {
        fs.mkdirSync(sd, { recursive: true });
        const sdest = path.join(sd, match.fileSpec.name);
        if (!fs.existsSync(sdest)) fs.copyFileSync(filePath, sdest);
      }
    }
  };

  const walk = (targetPath, depth = 0) => {
    if (depth > 3 || !targetPath || !fs.existsSync(targetPath)) return;
    let st;
    try {
      st = fs.lstatSync(targetPath);
      if (st.isSymbolicLink()) return;
    } catch (_) {
      return;
    }
    if (st.isDirectory()) {
      let entries = [];
      try { entries = fs.readdirSync(targetPath); } catch (_) { return; }
      for (const e of entries) {
        walk(path.join(targetPath, e), depth + 1);
      }
      return;
    }
    const lower = targetPath.toLowerCase();
    if (/\.(zip|7z)$/.test(lower) && maxExtracted > 0) {
      if (path.basename(lower) === 'neogeo.zip') {
        tryInstallCandidate(targetPath);
        return;
      }
      maxExtracted--;
      const subTmp = path.join(tmpRoot, `arc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      fs.mkdirSync(subTmp, { recursive: true });
      try {
        if (lower.endsWith('.7z') && findBinary('7z')) {
          spawnSync('7z', ['e', '-y', `-o${subTmp}`, targetPath], { stdio: 'ignore', timeout: 15000 });
        } else if (lower.endsWith('.zip') && findBinary('unzip')) {
          spawnSync('unzip', ['-oq', '-j', targetPath, '-d', subTmp], { stdio: 'ignore', timeout: 15000 });
        }
        if (fs.existsSync(subTmp)) {
          for (const ef of fs.readdirSync(subTmp)) {
            tryInstallCandidate(path.join(subTmp, ef));
          }
        }
      } catch (_) {}
      return;
    }
    if (/(\.tar\.gz|\.tgz)$/.test(lower) && maxExtracted > 0) {
      maxExtracted--;
      const subTmp = path.join(tmpRoot, `tar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      fs.mkdirSync(subTmp, { recursive: true });
      try {
        spawnSync('tar', ['-xzf', targetPath, '-C', subTmp], { stdio: 'ignore', timeout: 20000 });
        walk(subTmp, depth + 1);
      } catch (_) {}
      return;
    }
    tryInstallCandidate(targetPath);
  };

  try {
    for (const sp of (searchPaths || [])) {
      walk(sp, 0);
    }
    const synced = syncCrossEmulatorBios(options);
    return { success: true, imported, skipped, synced };
  } finally {
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) {}
  }
}

async function downloadBiosBundleFromUrl(bundleUrl, options = {}) {
  const check = isSafeExternalHttpUrl(bundleUrl);
  if (!check.ok) return { success: false, error: check.error };

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-bios-url-'));
  try {
    const parsed = new URL(check.url);
    const rawName = path.basename(parsed.pathname) || 'bios_bundle.zip';
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'bios_bundle.zip';
    const destFile = path.join(tmpDir, safeName);
    await downloadUrlToFile(check.url, destFile);
    const res = scanAndImportBiosFromPaths([destFile], options);
    return {
      success: res.imported.length > 0 || res.skipped.length > 0,
      imported: res.imported,
      skipped: res.skipped,
      synced: res.synced,
      error: (res.imported.length === 0 && res.skipped.length === 0)
        ? 'Downloaded file did not contain any matching MD5-verified BIOS images.'
        : null
    };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
}

function exportVerifiedBiosBundle(destPath, options = {}) {
  const dirs = getBiosDirs(options);
  const tmpStage = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-bios-export-'));
  const included = [];
  try {
    for (const spec of CONSOLE_BIOS_CATALOG) {
      if (!Array.isArray(spec.files)) continue;
      const searchDirs = [dirs[spec.targetDir], ...(spec.syncDirs || []).map(k => dirs[k])].filter(Boolean);
      for (const fSpec of spec.files) {
        for (const d of searchDirs) {
          const hit = findCaseInsensitiveFile(d, fSpec.name);
          if (hit && fs.statSync(hit).isFile()) {
            const out = path.join(tmpStage, fSpec.name);
            if (!fs.existsSync(out)) {
              fs.copyFileSync(hit, out);
              included.push(fSpec.name);
            }
            break;
          }
        }
      }
    }
    if (fs.existsSync(dirs.pcsx2_bios)) {
      for (const f of fs.readdirSync(dirs.pcsx2_bios)) {
        if (/^scph.*\.bin$/i.test(f)) {
          const src = path.join(dirs.pcsx2_bios, f);
          const out = path.join(tmpStage, f);
          if (!fs.existsSync(out) && fs.statSync(src).isFile()) {
            fs.copyFileSync(src, out);
            included.push(f);
          }
        }
      }
    }
    const hdd = path.join(dirs.xemu_hdd, 'xbox_hdd.qcow2');
    if (fs.existsSync(hdd) && isQcow2File(hdd)) {
      fs.copyFileSync(hdd, path.join(tmpStage, 'xbox_hdd.qcow2'));
      included.push('xbox_hdd.qcow2');
    }

    if (included.length === 0) {
      return { success: false, error: 'No verified BIOS files found to export.' };
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    execFileSync('tar', ['-czf', destPath, '-C', tmpStage, ...included], { stdio: 'ignore', timeout: 60000 });
    return { success: true, bundlePath: destPath, count: included.length, files: included };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    try { fs.rmSync(tmpStage, { recursive: true, force: true }); } catch (_) {}
  }
}

async function runCliDoctor(cliArgs = [], options = {}) {
  const asJson = cliArgs.includes('--json');
  const doProvision = cliArgs.includes('--provision-bios');
  let provisionResult = null;
  if (doProvision) {
    provisionResult = await provisionOfficialBiosAndAssets(options);
    const localPaths = [...(options.romDirectories || []), path.join(os.homedir(), 'Downloads')];
    const scanRes = scanAndImportBiosFromPaths(localPaths, options);
    provisionResult.scanImported = scanRes.imported;
  }

  const report = auditSystemDependencies(options);
  if (provisionResult) report.provisionResult = provisionResult;

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return report;
  }

  console.log('=== Linux Game Launcher v1.0 — System, Driver & BIOS Readiness Doctor ===');
  console.log(`OS:      ${report.distro.prettyName} (family: ${report.distro.family})`);
  console.log(`Kernel:  ${report.kernel} (${report.arch})`);
  console.log(
    `Summary: ${report.summary.ready} ready | ${report.summary.hleReady} HLE fallback | ` +
    `${report.summary.missingRequired} missing required | ${report.summary.missingRecommended} missing recommended | ` +
    `BIOS ${report.summary.biosReady}/${report.summary.biosTotal} verified (+${report.summary.biosHleReady} HLE)`
  );
  if (provisionResult) {
    console.log(`Provisioned official assets: ${provisionResult.installed.join(', ') || 'none needed'}`);
    if (provisionResult.scanImported?.length) {
      console.log(`Imported local BIOS files: ${provisionResult.scanImported.map(i => i.name).join(', ')}`);
    }
  }
  console.log('');

  const catLabels = {
    core: 'Core Runtime & Archive Tools',
    graphics: 'Graphics, Vulkan, Multilib & Audio',
    proton: 'Windows Games: Proton, Wine & Stores',
    controllers: 'Controller Drivers, udev & Bluetooth',
    emulators: 'RetroArch, Cores & Standalone Emulators',
    tools: 'Compression, Governor & HUD Tools',
    bios: 'Console BIOS, Firmware & System Assets'
  };

  for (const cat of Object.keys(catLabels)) {
    const rows = report.checks.filter(c => c.category === cat);
    if (rows.length === 0) continue;
    console.log(`--- ${catLabels[cat]} ---`);
    for (const r of rows) {
      const tag = r.status === 'ready'
        ? '[OK]  '
        : (r.status === 'hle_ready' ? '[HLE] ' : (r.level === 'required' ? '[REQ] ' : (r.level === 'recommended' ? '[REC] ' : '[OPT] ')));
      console.log(`  ${tag} ${r.name}`);
      if (r.status === 'missing') console.log(`         -> ${r.detail}`);
    }
    console.log('');
  }

  const fam = report.distro.family === 'generic' ? 'arch' : report.distro.family;
  if (report.installCommands[fam]) {
    console.log(`--- Suggested Install Commands (${fam}) ---`);
    console.log(report.installCommands[fam]);
    console.log('');
  }
  return report;
}

module.exports = {
  CONSOLE_BIOS_CATALOG,
  detectDistro,
  auditConsoleBios,
  auditSystemDependencies,
  generateInstallCommands,
  buildBootstrapScript,
  isSafeExternalHttpUrl,
  syncCrossEmulatorBios,
  installBlueMsxAssets,
  provisionOfficialBiosAndAssets,
  scanAndImportBiosFromPaths,
  downloadBiosBundleFromUrl,
  exportVerifiedBiosBundle,
  runCliDoctor
};

if (require.main === module) {
  runCliDoctor(process.argv.slice(2)).catch((err) => {
    console.error('Doctor error:', err.message);
    process.exit(1);
  });
}
