#!/usr/bin/env bash
# Linux Game Launcher v1.0 - Native Linux Launcher & Vanilla-System Doctor
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
cd "$SCRIPT_DIR"

show_help() {
  cat <<'EOF'
Linux Game Launcher v1.0

Usage:
  ./launch-linux-game-launcher.sh [options]

Options:
  --couch-mode            Launch directly into 10-foot Couch Mode controller UI
  --fullscreen, -f        Start window in fullscreen mode
  --windowed              Start window in windowed mode
  --play-id <id>          Immediately launch a game by library ID
  --doctor                Run the Vanilla-System Dependency & BIOS Doctor (CLI)
  --check-system          Alias for --doctor
  --check-deps            Alias for --doctor
  --provision-bios        Download official firmware/system packs & scan local [BIOS] archives
  --json                  Output --doctor report as machine-readable JSON
  --help, -h              Show this help message
EOF
}

IS_CLI_DIAG=0
for arg in "$@"; do
  case "$arg" in
    --help|-h)
      show_help
      exit 0
      ;;
    --doctor|--check-system|--check-deps|--provision-bios)
      IS_CLI_DIAG=1
      ;;
  esac
done

# Prefer running the CLI Doctor directly with Node.js when available
if [[ "$IS_CLI_DIAG" -eq 1 ]]; then
  if command -v node >/dev/null 2>&1 && [[ -f "$SCRIPT_DIR/src/system-doctor.js" ]]; then
    exec node "$SCRIPT_DIR/src/system-doctor.js" "$@"
  fi
  if [[ -x "$SCRIPT_DIR/dist/linux-game-launcher/linux-game-launcher" ]]; then
    exec "$SCRIPT_DIR/dist/linux-game-launcher/linux-game-launcher" "$@"
  fi
  echo "Error: Could not find Node.js or the standalone Linux Game Launcher binary to run --doctor." >&2
  exit 1
fi

EXTRA_FLAGS=()
# Automatically add --no-sandbox only on kernels restricting unprivileged user namespaces (e.g. Ubuntu 24.04 AppArmor)
# when chrome-sandbox lacks setuid root (4755).
need_no_sandbox_for() {
  local bin_dir="$1"
  if [[ -r /proc/sys/kernel/apparmor_restrict_unprivileged_userns ]] && [[ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" == "1" ]]; then
    local sb="${bin_dir}/chrome-sandbox"
    if [[ ! -u "$sb" ]]; then
      return 0
    fi
  fi
  return 1
}

# 1. Standalone native package in dist/linux-game-launcher
if [[ -x "$SCRIPT_DIR/dist/linux-game-launcher/linux-game-launcher" ]]; then
  if need_no_sandbox_for "$SCRIPT_DIR/dist/linux-game-launcher"; then
    EXTRA_FLAGS+=(--no-sandbox)
  fi
  exec "$SCRIPT_DIR/dist/linux-game-launcher/linux-game-launcher" "${EXTRA_FLAGS[@]}" "$@"
fi

# 2. Direct Electron runtime binary inside node_modules
if [[ -x "$SCRIPT_DIR/node_modules/electron/dist/electron" ]]; then
  if need_no_sandbox_for "$SCRIPT_DIR/node_modules/electron/dist"; then
    EXTRA_FLAGS+=(--no-sandbox)
  fi
  exec "$SCRIPT_DIR/node_modules/electron/dist/electron" "${EXTRA_FLAGS[@]}" "$SCRIPT_DIR" "$@"
fi

# 3. Local Electron wrapper binary
if [[ -x "$SCRIPT_DIR/node_modules/.bin/electron" ]]; then
  exec "$SCRIPT_DIR/node_modules/.bin/electron" "$SCRIPT_DIR" "$@"
fi

# 4. System-installed Electron binary
if command -v electron >/dev/null 2>&1; then
  exec electron "$SCRIPT_DIR" "$@"
fi

# 5. Fallback via npm start
if command -v npm >/dev/null 2>&1; then
  exec npm start -- "$@"
fi

echo "Error: No native launcher or Electron runtime found." >&2
echo "On a vanilla Linux system, run one of:" >&2
echo "  1) Download a prebuilt .AppImage / .deb / .tar.gz release" >&2
echo "  2) Or build from source: npm install && npm run build:native" >&2
echo "  3) Check missing system dependencies & BIOS files: ./launch-linux-game-launcher.sh --doctor" >&2
exit 1
