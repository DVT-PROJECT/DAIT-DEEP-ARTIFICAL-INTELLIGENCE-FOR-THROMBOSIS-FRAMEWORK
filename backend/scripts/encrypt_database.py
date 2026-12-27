"""Encrypt an existing plaintext SQLite database with SQLCipher.

Usage:
  DAIT_DB_KEY='strong-secret' ./.venv/bin/python scripts/encrypt_database.py
"""

from __future__ import annotations

import os
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path

import sqlcipher3


backend_dir = Path(__file__).resolve().parents[1]
source = backend_dir / os.getenv("DAIT_SQLITE_PATH", "dait.db")
if not source.is_absolute():
    source = (backend_dir / source).resolve()
key = os.getenv("DAIT_DB_KEY", "")
if not key:
    raise SystemExit("DAIT_DB_KEY is required")
if not source.exists():
    raise SystemExit(f"Database not found: {source}")

stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
backup = source.with_name(f"{source.name}.plaintext-backup-{stamp}")
encrypted = source.with_name(f"{source.name}.encrypted-{stamp}")

plain = sqlite3.connect(source)
try:
    cipher = sqlcipher3.connect(encrypted)
    try:
        escaped_key = key.replace("'", "''")
        cipher.execute(f"PRAGMA key = '{escaped_key}'")
        cipher.execute(f"ATTACH DATABASE ? AS plaintext KEY ''", (str(source),))
        cipher.execute("SELECT sqlcipher_export('main', 'plaintext')")
        cipher.execute("DETACH DATABASE plaintext")
        cipher.commit()
    finally:
        cipher.close()
finally:
    plain.close()

shutil.copy2(source, backup)
os.replace(encrypted, source)
print(f"Encrypted database written: {source}")
print(f"Plaintext backup retained: {backup}")
