const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_INVOKE_CHANNELS = new Set([
  'apply-performance-profile',
  'apply-shader-preset',
  'audit-all-platforms',
  'audit-system-dependencies',
  'auto-provision-all-bios',
  'batch-match-game-requests',
  'cancel-batch-art-scrape',
  'cancel-download',
  'check-core-updates',
  'check-game-emulator',
  'clean-media-cache',
  'clear-debug-logs',
  'clear-finished-downloads',
  'convert-rom-to-chd',
  'create-saves-backup',
  'delete-smart-playlist',
  'detect-steam-info',
  'detect-system-emulators',
  'dismiss-download',
  'download-and-cache-art',
  'download-bios-from-url',
  'download-console-bios',
  'download-remote-game',
  'export-mirror-finder-report',
  'export-bios-bundle',
  'export-dependency-script',
  'export-to-steam',
  'fetch-netplay-lobbies',
  'generate-ai-boxart',
  'get-active-downloads',
  'get-all-performance-profiles',
  'get-chiptune-catalog',
  'get-cloud-sync-config',
  'get-fullscreen-state',
  'get-game-cheats',
  'get-game-controller-config',
  'get-game-manual',
  'get-game-video-snap',
  'get-game-walkthrough',
  'get-gamepad-profiles',
  'get-high-scores',
  'get-installed-plugins',
  'get-media-cache-stats',
  'get-performance-profile',
  'get-qam-status',
  'get-recent-request-lists',
  'get-retroachievements-config',
  'get-shader-presets',
  'get-smart-playlists',
  'get-sound-fx-presets',
  'get-system-diagnostics',
  'get-theme-presets',
  'ia-auth-login',
  'ia-auth-logout',
  'ia-auth-status',
  'import-local-image-file',
  'import-platform-xml',
  'import-steam-games',
  'inspect-save-file-hex',
  'install-all-missing-cores',
  'install-bluemsx-assets',
  'install-libretro-core',
  'install-standalone-emulator',
  'install-voice-chat-app',
  'launch-netplay-session',
  'launch-pc-store-game',
  'launch-voice-chat-app',
  'list-saves-backups',
  'load-all-launchbox-library',
  'load-persisted-library',
  'load-preset-requests-list',
  'load-settings',
  'normalize-game-title',
  'open-config-folder',
  'open-browser-search',
  'open-online-art-source',
  'open-path',
  'open-the-cover-project',
  'parse-game-requests-file',
  'patch-save-hex-byte',
  'pause-download',
  'probe-game-mirrors',
  'provision-official-bios',
  'research-emulator-settings',
  'resolve-arcade-name',
  'restore-saves-backup',
  'resume-download',
  'retroachievements-connect',
  'retroachievements-scan',
  'run-cloud-save-sync',
  'save-canvas-image',
  'save-cloud-sync-config',
  'save-game-cheats',
  'save-game-controller-config',
  'save-gamepad-profile',
  'save-high-score',
  'save-persisted-library',
  'save-settings',
  'save-smart-playlist',
  'save-sound-fx-settings',
  'save-walkthrough-notes',
  'scan-compressible-roms',
  'scan-local-bios',
  'scan-launchbox-platforms',
  'scan-pc-stores',
  'scan-steam-games',
  'scan-voice-chat-apps',
  'search-online-boxart',
  'search-online-cheats',
  'search-console-bios',
  'search-remote-games',
  'search-wikipedia-art',
  'send-emulator-action',
  'set-discord-rpc-enabled',
  'set-fullscreen',
  'show-open-image-dialog',
  'show-open-bios-dialog',
  'show-open-requests-file-dialog',
  'show-open-rom-dialog',
  'show-open-xml-dialog',
  'start-batch-art-scrape',
  'toggle-fullscreen'
]);

const ALLOWED_SEND_CHANNELS = new Set([
  'launch-game',
  'kill-game',
  'minimize-window',
  'close-window'
]);

const ALLOWED_EVENT_CHANNELS = new Set([
  'batch-scrape-progress',
  'chd-conversion-progress',
  'download-complete',
  'download-error',
  'download-progress',
  'emulator-missing',
  'game-error',
  'game-exited',
  'game-started',
  'ia-auth-changed',
  'init-couch-mode',
  'init-play-id',
  'install-all-cores-progress',
  'voice-install-complete',
  'voice-install-output'
]);

const activePreloadInvocations = new Set();

contextBridge.exposeInMainWorld('electronAPI', {
  invoke(channel, ...args) {
    if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
      return Promise.reject(new Error(`Blocked unauthorized IPC invoke channel: ${channel}`));
    }
    const pending = ipcRenderer.invoke(channel, ...args);
    activePreloadInvocations.add(pending);
    pending.finally(() => activePreloadInvocations.delete(pending)).catch(() => {});
    return pending;
  },
  send(channel, ...args) {
    if (!ALLOWED_SEND_CHANNELS.has(channel)) {
      return;
    }
    ipcRenderer.send(channel, ...args);
  },
  on(channel, listener) {
    if (!ALLOWED_EVENT_CHANNELS.has(channel) || typeof listener !== 'function') {
      return () => {};
    }
    const wrapped = (_event, ...args) => listener({}, ...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  }
});
