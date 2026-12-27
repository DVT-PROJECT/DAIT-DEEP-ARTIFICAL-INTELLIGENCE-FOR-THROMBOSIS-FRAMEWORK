import os
import shutil
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker

from .settings import settings

if settings.db_encryption_required and not settings.db_key:
    raise RuntimeError("DAIT_DB_KEY is required when DAIT_DB_ENCRYPTION_REQUIRED=true")

sqlite_path = Path(settings.sqlite_path).expanduser()
if not sqlite_path.is_absolute():
    sqlite_path = Path.cwd() / sqlite_path
sqlite_path.parent.mkdir(parents=True, exist_ok=True)

# Preserve databases from earlier container builds that used /app/dait.db
# before switching SQLite to the persistent /app/dait_data mount.
legacy_sqlite_path = Path.cwd() / "dait.db"
if (
    os.environ.get("DAIT_DESKTOP_MODE") != "1"
    and sqlite_path != legacy_sqlite_path
    and not sqlite_path.exists()
    and legacy_sqlite_path.is_file()
):
    shutil.copy2(legacy_sqlite_path, sqlite_path)
    legacy_wal_path = Path(f"{legacy_sqlite_path}-wal")
    if legacy_wal_path.is_file():
        shutil.copy2(legacy_wal_path, Path(f"{sqlite_path}-wal"))

SQLALCHEMY_DATABASE_URL = (
    URL.create(
        "sqlite+pysqlcipher",
        username="",
        password=settings.db_key,
        database=str(sqlite_path),
    )
    if settings.db_key
    else f"sqlite:///{sqlite_path}"
)

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
