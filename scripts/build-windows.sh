#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"

if ! grep -qi microsoft /proc/version 2>/dev/null; then
  echo "Run this script from WSL. The Windows backend must be built with Windows Python." >&2
  exit 1
fi

for command_name in powershell.exe wslpath iconv base64 sed; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Required WSL command not found: $command_name" >&2
    exit 1
  fi
done

if [[ ! -f "$PROJECT_ROOT/linux/512x512.png" ]]; then
  echo "Linux PNG icon not found: $PROJECT_ROOT/linux/512x512.png" >&2
  exit 1
fi

WINDOWS_PROJECT_ROOT="$(wslpath -w "$PROJECT_ROOT")"
if [[ ! "$WINDOWS_PROJECT_ROOT" =~ ^[A-Za-z]:\\ ]]; then
  echo "The project must be stored on a Windows drive (for example, /mnt/c/...)." >&2
  exit 1
fi

POWERSHELL_BUILD_ARGS=""
for arg in "$@"; do
  escaped_arg="${arg//\'/\'\'}"
  POWERSHELL_BUILD_ARGS+=" '$escaped_arg'"
done

WINDOWS_PROJECT_ROOT="${WINDOWS_PROJECT_ROOT//\'/\'\'}"
read -r -d '' POWERSHELL_SCRIPT <<'POWERSHELL' || true
$ErrorActionPreference = 'Stop'
$projectRoot = '__PROJECT_ROOT__'
$buildScript = Join-Path $projectRoot 'scripts\build-windows.bat'
if (-not (Test-Path $buildScript)) {
  throw "Windows build script not found: $buildScript"
}
& $buildScript__BUILD_ARGS__
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}
POWERSHELL

POWERSHELL_SCRIPT="${POWERSHELL_SCRIPT/__PROJECT_ROOT__/$WINDOWS_PROJECT_ROOT}"
POWERSHELL_SCRIPT="${POWERSHELL_SCRIPT/__BUILD_ARGS__/$POWERSHELL_BUILD_ARGS}"
ENCODED_SCRIPT="$(printf '%s' "$POWERSHELL_SCRIPT" | iconv -f UTF-8 -t UTF-16LE | base64 -w 0)"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -EncodedCommand "$ENCODED_SCRIPT"
