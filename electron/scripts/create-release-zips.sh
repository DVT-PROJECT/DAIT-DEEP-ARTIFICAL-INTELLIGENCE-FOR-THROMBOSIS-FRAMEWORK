#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PACKAGER="$SCRIPT_DIR/create-release-zips.py"

if command -v python3 >/dev/null 2>&1; then
  exec python3 "$PACKAGER"
fi
if command -v python >/dev/null 2>&1; then
  exec python "$PACKAGER"
fi

echo "Python 3 is required to create the ZIP archives." >&2
exit 1
