#!/usr/bin/env bash
# ==============================================================================
# Linux Game Launcher v1.0 — Top-Level Standalone E2E Test Suite Runner
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/e2e/run_all.sh" "$@"
