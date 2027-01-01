#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
APP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/scalable/apps"

if [[ "${1:-}" == "--uninstall" || "${1:-}" == "--remove" ]]; then
  rm -f "$APP_DIR/LinuxGameLauncher.desktop"
  rm -f "$ICON_DIR/linux-game-launcher.svg"
  echo "Removed desktop launcher and icon from ${XDG_DATA_HOME:-$HOME/.local/share}"
  exit 0
fi

mkdir -p "$APP_DIR" "$ICON_DIR"
if [[ -f "$SCRIPT_DIR/assets/linux-game-launcher.svg" ]]; then
  cp -f "$SCRIPT_DIR/assets/linux-game-launcher.svg" "$ICON_DIR/linux-game-launcher.svg"
fi

sed "s|@INSTALL_DIR@|${SCRIPT_DIR}|g" "$SCRIPT_DIR/LinuxGameLauncher.desktop.in" > "$APP_DIR/LinuxGameLauncher.desktop"
chmod +x "$APP_DIR/LinuxGameLauncher.desktop"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor" >/dev/null 2>&1 || true
fi
echo "Installed desktop launchers to $APP_DIR and icon to $ICON_DIR"
