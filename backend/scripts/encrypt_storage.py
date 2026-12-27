"""Encrypt existing uploaded study files in place.

Usage:
  DAIT_STORAGE_KEY='strong-secret' ./.venv/bin/python scripts/encrypt_storage.py
"""

from __future__ import annotations

import os
from pathlib import Path

from app.db import SessionLocal
from app.models import StudyImage
from app.storage_crypto import encrypt_file

secret = os.getenv("DAIT_STORAGE_KEY") or os.getenv("DAIT_DB_KEY")
if not secret:
    raise SystemExit("DAIT_STORAGE_KEY or DAIT_DB_KEY is required")

db = SessionLocal()
try:
    encrypted = 0
    for image in db.query(StudyImage).all():
        if not image.file_path:
            continue
        path = Path(image.file_path)
        if path.exists() and not path.read_bytes().startswith(b"DAITENC1"):
            encrypt_file(path, secret)
            encrypted += 1
    print(f"Encrypted {encrypted} uploaded file(s).")
finally:
    db.close()
