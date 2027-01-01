#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: ./push-to-github.sh <github-username> [repo-name] [--https]"
  exit 1
fi

GH_USER="$1"
REPO_NAME="${2:-linux-game-launcher}"
USE_HTTPS="${3:-}"
SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
cd "$SCRIPT_DIR"

if [[ "$USE_HTTPS" == "--https" ]]; then
  REMOTE_URL="https://github.com/${GH_USER}/${REPO_NAME}.git"
else
  REMOTE_URL="git@github.com:${GH_USER}/${REPO_NAME}.git"
fi

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REMOTE_URL"
else
  git remote add origin "$REMOTE_URL"
fi

echo "Pushing main branch to $REMOTE_URL ..."
git push -u origin main
echo "Done! Repository live at https://github.com/${GH_USER}/${REPO_NAME}"
