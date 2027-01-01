# Voice Chat Integration & Zero-Dependency Discord Rich Presence Architecture

---

## 1. Overview & Platform Taxonomy

This document outlines the architecture for detecting, launching, installing, and interfacing with gaming voice chat platforms on Linux, as well as the native zero-dependency implementation of Discord Rich Presence (RPC) over Unix Domain Sockets.

### Linux Gamer Voice Platforms Analyzed:
1. **Discord (Official Electron)**: Proprietary standard for multi-channel voice, video, text, and game detection.
2. **Vesktop (Vencord + Electron)**: Community-preferred client on Linux providing pipewire-based Wayland screen sharing with audio and lower resource overhead.
3. **Mumble**: FOSS ultra-low latency (<10ms) encrypted voice platform using the Opus codec with 3D positional audio.
4. **TeamSpeak 3 / 5**: Esports and MMO tournament voice standard with permission hierarchies and private hosting.
5. **WebCord**: Privacy-hardened Discord client built on Electron, isolating telemetry and proprietary trackers.
6. **Steam Voice Chat**: Built into the Steam Linux client for friends lists and multiplayer lobbies.

---

## 2. Multi-Platform Detection & Installation Subsystem

### Detection Algorithm (`scan-voice-chat-apps` in `main.js`)
The application executes a 3-tier discovery pipeline:
- **Tier 1 (Native Path Scanning)**: Resolves system binaries via `which <binary_name>` across `/usr/bin`, `/usr/local/bin`, `~/.local/bin`.
- **Tier 2 (Flatpak Registry Inspection)**: Queries `flatpak list --app --columns=application` to detect sandboxed user installations (e.g., `com.discordapp.Discord`, `dev.vencord.Vesktop`, `info.mumble.Mumble`).
- **Tier 3 (Active Process Detection)**: Executes `pgrep -f <identifier>` to report if any voice client is currently running in background memory.

### 1-Click Package Installation (`install-voice-chat-app`)
When an application is not installed, the UI provides a 1-click install button that triggers:
```javascript
const cmd = isFlatpak 
  ? `flatpak install --user -y flathub ${pkg.flatpakId}` 
  : (hasYay ? `yay -S --noconfirm ${pkg.yay}` : `pkexec pacman -S --noconfirm ${pkg.pacman}`);
```
The child process streams stdout and stderr events in real-time (`voice-install-output`) to an embedded terminal viewer in the modal.

---

## 3. Zero-Dependency Discord Rich Presence Protocol

### Unix Domain Socket Connection
Rather than requiring third-party Node.js packages (e.g. `discord-rpc`), the launcher implements a lightweight Unix socket client directly:
```javascript
const candidateSockets = [
  path.join(process.env.XDG_RUNTIME_DIR || '/run/user/' + process.getuid(), 'discord-ipc-0'),
  path.join(os.tmpdir(), 'discord-ipc-0'),
  '/tmp/discord-ipc-0'
];
```

### Framing & Handshake Protocol
Discord IPC uses a binary framing protocol consisting of:
- **Header**: 8 bytes (`Int32LE opcode`, `Int32LE payload_length`)
- **Body**: JSON UTF-8 encoded string.

1. **Handshake (`Opcode 0`)**:
   ```json
   { "v": 1, "client_id": "120000000000000000" }
   ```
2. **Activity Update (`Opcode 1`)**:
   ```json
   {
     "cmd": "SET_ACTIVITY",
     "args": {
       "pid": process.pid,
       "activity": {
         "details": "Super Mario World",
         "state": "Playing on Super Nintendo",
         "timestamps": { "start": 1726000000000 },
         "assets": {
           "large_image": "snes_icon",
           "large_text": "Super Nintendo",
           "small_image": "linux_logo",
           "small_text": "Linux Game Launcher"
         }
       }
     },
     "nonce": "1726000000"
   }
   ```
3. **State Wipe on Exit**: Sends `activity: null` on process termination to immediately clear user presence.

---

## 4. Web Audio API Real-Time Mic Sound Check & Oscilloscope

The client-side UI (`index.html`) leverages the HTML5 Web Audio API:
- **`navigator.mediaDevices.getUserMedia({ audio: true })`** captures local input.
- **`AudioContext.createAnalyser()`** generates 1024-point FFT frequency and time-domain byte arrays.
- **`CanvasRenderingContext2D`** draws real-time oscilloscope waveforms at 60 FPS.
- **RMS Volume Calculation**: Computes instantaneous root-mean-square decibel levels for real-time VU meter feedback.
- **Hardware Loopback**: Optional direct patch to `audioCtx.destination` allows users to test latency and microphone gain before launching multiplayer games.
