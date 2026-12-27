from __future__ import annotations

import hashlib
import os
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


MAGIC = b"DAITENC1"


def _key(secret: str) -> bytes:
    if not secret:
        raise RuntimeError("DAIT_STORAGE_KEY or DAIT_DB_KEY is required for encrypted file storage")
    return hashlib.sha256(secret.encode("utf-8")).digest()


def encrypt_bytes(data: bytes, secret: str) -> bytes:
    nonce = os.urandom(12)
    return MAGIC + nonce + AESGCM(_key(secret)).encrypt(nonce, data, MAGIC)


def decrypt_bytes(data: bytes, secret: str) -> bytes:
    if not data.startswith(MAGIC):
        return data
    nonce = data[len(MAGIC):len(MAGIC) + 12]
    ciphertext = data[len(MAGIC) + 12:]
    return AESGCM(_key(secret)).decrypt(nonce, ciphertext, MAGIC)


def encrypt_file(path: Path, secret: str) -> None:
    path.write_bytes(encrypt_bytes(path.read_bytes(), secret))
