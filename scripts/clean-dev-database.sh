#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
DATABASE="$PROJECT_ROOT/backend/dait.db"
STORAGE="$PROJECT_ROOT/backend/storage"
BACKUP_ROOT="$PROJECT_ROOT/scripts/database-backups"
FILES=("$DATABASE" "$DATABASE-wal" "$DATABASE-shm" "$DATABASE-journal")

found_data=false
for file in "${FILES[@]}"; do
  if [[ -e "$file" ]]; then
    found_data=true
    break
  fi
done
if [[ -d "$STORAGE" ]]; then
  found_data=true
fi

if [[ "$found_data" != true ]]; then
  echo "No repository-local development database or storage was found. Nothing was changed."
  exit 0
fi

echo "This resets only repository-local development data:"
echo "  $DATABASE"
echo "  $STORAGE"
echo "Storage will be backed up before removal."
echo "It does not touch the installed DAIT profile."
echo "Stop the development backend before continuing."
read -r -p "Type RESET to back up and remove the development database and storage: " confirmation
if [[ "$confirmation" != "RESET" ]]; then
  echo "Cancelled. Nothing was changed."
  exit 0
fi

stamp="$(date +%Y%m%d-%H%M%S)"
backup_dir="$BACKUP_ROOT/dev-reset-$stamp"
if ! mkdir -p -- "$BACKUP_ROOT" || ! mkdir -- "$backup_dir"; then
  echo "Could not create a new backup directory: $backup_dir" >&2
  exit 1
fi

for file in "${FILES[@]}"; do
  if [[ -e "$file" ]]; then
    cp -p -- "$file" "$backup_dir/"
  fi
done

if [[ -d "$STORAGE" ]]; then
  cp -a -- "$STORAGE" "$backup_dir/"
fi

for file in "${FILES[@]}"; do
  if [[ -e "$file" ]]; then
    rm -- "$file"
  fi
done

if [[ -d "$STORAGE" ]]; then
  rm -rf -- "$STORAGE"
fi

echo "Development database and storage reset. Backup: $backup_dir"
