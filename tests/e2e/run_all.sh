#!/usr/bin/env bash
# ==============================================================================
# Linux Game Launcher v1.0 — E2E Test Suite Runner
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

export NODE_ENV=test

node "$SCRIPT_DIR/test_xbox_e2e.js" "$@"
