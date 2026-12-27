#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required to run the frontend. Install Node.js and npm first." >&2
  exit 1
fi

if [[ ! -d "$PROJECT_ROOT/frontend/node_modules" ]]; then
  echo "Frontend dependencies are missing. Run 'npm install' in frontend/ first." >&2
  exit 1
fi

(
  exec bash "$PROJECT_ROOT/backend/start_backend.sh"
) &
BACKEND_PID=$!

(
  cd "$PROJECT_ROOT/frontend"
  exec npm run dev -- --host 127.0.0.1
) &
FRONTEND_PID=$!

cleanup() {
  trap - EXIT INT TERM
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Backend:  http://127.0.0.1:${DAIT_PORT:-8000}"
echo "Frontend: http://127.0.0.1:5173"
echo "Press Ctrl+C to stop both services."

wait -n "$BACKEND_PID" "$FRONTEND_PID"
