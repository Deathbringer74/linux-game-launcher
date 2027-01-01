# Contributing to Linux Game Launcher

Thanks for helping improve Linux Game Launcher!

## Development Workflow

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/<your-username>/linux-game-launcher.git
   cd linux-game-launcher
   npm install
   ```
2. Run the app in development mode:
   ```bash
   npm start            # Desktop Mode
   npm run couch-mode   # 10-Foot Couch Mode (Controller UI)
   ```
3. Verify code syntax and automated tests before opening a pull request:
   ```bash
   node -c main.js && node -c preload.js && node -c build-native.js
   npm test
   ```
4. Build the standalone native Linux bundle:
   ```bash
   npm run build:native
   ```

## Security Expectations
- Keep Electron `nodeIntegration: false`, `contextIsolation: true`, and `webSecurity: true`.
- Register every new IPC channel explicitly in `preload.js` (`ALLOWED_INVOKE_CHANNELS` / `ALLOWED_SEND_CHANNELS` / `ALLOWED_EVENT_CHANNELS`).
- Escape dynamic HTML/JS attribute/image sinks via `escapeHtml`, `escapeJsAttr`, and `safeImgSrc`.
- Never use `{ shell: true }` in `child_process` calls.
- Never commit ROMs, BIOS files, credentials, or personal configuration directories.
