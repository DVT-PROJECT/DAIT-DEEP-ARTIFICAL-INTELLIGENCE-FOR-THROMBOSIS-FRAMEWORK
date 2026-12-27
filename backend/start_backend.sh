#!/usr/bin/env bash
set -euo pipefail

BACKEND_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$BACKEND_DIR"

if [[ -x "$BACKEND_DIR/.venv/bin/uvicorn" ]]; then
  exec "$BACKEND_DIR/.venv/bin/uvicorn" app.main:app --reload --host 127.0.0.1 --port "${DAIT_PORT:-8000}"
fi

exec uvicorn app.main:app --reload --host 127.0.0.1 --port "${DAIT_PORT:-8000}"
