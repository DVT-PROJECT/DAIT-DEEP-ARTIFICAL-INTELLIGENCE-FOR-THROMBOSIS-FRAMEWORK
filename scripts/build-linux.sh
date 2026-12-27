#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
BACKEND_PYTHON="${DAIT_PYTHON:-$PROJECT_ROOT/backend/.venv/bin/python}"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "Run this script on Linux (or inside a Linux VM/container) to build the AppImage." >&2
  exit 1
fi

for command_name in node npm; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "$command_name is required. Install Node.js 22 and npm first." >&2
    exit 1
  fi
done

if [[ ! -x "$BACKEND_PYTHON" ]]; then
  echo "Backend Python environment not found: $BACKEND_PYTHON" >&2
  echo "Create backend/.venv with Python 3.11 and install backend/requirements.txt and backend/build-requirements.txt." >&2
  exit 1
fi

if ! "$BACKEND_PYTHON" -c 'import sys; assert sys.version_info[:2] == (3, 11)'; then
  echo "The desktop backend build requires Python 3.11." >&2
  exit 1
fi

if [[ ! -d "$PROJECT_ROOT/frontend/node_modules" || ! -d "$PROJECT_ROOT/electron/node_modules" ]]; then
  echo "Frontend and Electron dependencies are missing. Run npm ci in frontend/ and electron/ first." >&2
  exit 1
fi

if [[ ! -f "$PROJECT_ROOT/linux/512x512.png" ]]; then
  echo "Linux application icon not found: $PROJECT_ROOT/linux/512x512.png" >&2
  exit 1
fi

(
  cd "$PROJECT_ROOT/electron"
  DAIT_PYTHON="$BACKEND_PYTHON" npm run dist:linux
)
