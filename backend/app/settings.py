from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="DAIT_", env_file=".env", extra="ignore")

    app_name: str = "DAIT API"
    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    jwt_exp_minutes: int = 60 * 24

    sqlite_path: str = "dait.db"
    app_timezone: str = "Asia/Karachi"
    db_key: str = ""
    db_encryption_required: bool = False
    storage_key: str = ""
    storage_encryption_required: bool = False
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175,http://localhost:5176,http://127.0.0.1:5176,http://localhost:5177,http://127.0.0.1:5177,http://localhost:5178,http://127.0.0.1:5178,http://localhost:5179,http://127.0.0.1:5179,http://localhost:5180,http://127.0.0.1:5180,null"

    # Resolved relative to backend/app/.
    model_path: str = "../model/thrombus_model.onnx"
    image_size: int = 224
    training_python: str = "python3.12"
    converter_python: str = "python3.11"

    # Where uploaded study images are stored (relative to backend/ by default).
    storage_dir: str = "storage"

    # Set by packaged launcher; used for session heartbeats + /api/runtime.
    shutdown_token: str = ""
    idle_shutdown_seconds: int = Field(default=45, ge=15, le=600)


settings = Settings()
