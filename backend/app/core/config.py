from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "SandShield AI"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    DEMO_MODE: bool = True
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'storage' / 'sandshield.db').as_posix()}"
    STORAGE_DIR: str = str(BASE_DIR / "storage")
    MAX_UPLOAD_MB: int = 15
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # Optional Copernicus Data Space Ecosystem (Sentinel Hub) OAuth2 credentials.
    # Demo Mode works without them; live Sentinel-2 acquisition needs both values.
    SENTINEL_CLIENT_ID: str = ""
    SENTINEL_CLIENT_SECRET: str = ""
    # Backwards-compatible names used in earlier .env files
    SENTINEL_HUB_CLIENT_ID: str = ""
    SENTINEL_HUB_CLIENT_SECRET: str = ""
    SENTINEL_TOKEN_URL: str = (
        "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
    )
    SENTINEL_CATALOG_URL: str = "https://sh.dataspace.copernicus.eu/api/v1/catalog/1.0.0/search"
    SENTINEL_PROCESS_URL: str = "https://sh.dataspace.copernicus.eu/process/v1"
    SENTINEL_SETUP_URL: str = "https://dataspace.copernicus.eu/"
    SENTINEL_MAX_CLOUD_PCT: float = 40.0
    SENTINEL_TIMEOUT_S: float = 60.0

    DISCLAIMER_TEXT: str = (
        "SandShield AI identifies potentially suspicious geospatial changes. "
        "Satellite-based detections do not independently establish illegal mining. "
        "All findings require verification by authorized personnel."
    )

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def storage_path(self) -> Path:
        path = Path(self.STORAGE_DIR)
        if not path.is_absolute():
            path = BASE_DIR / path
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024

    @property
    def sentinel_client_id(self) -> str:
        return (self.SENTINEL_CLIENT_ID or self.SENTINEL_HUB_CLIENT_ID).strip()

    @property
    def sentinel_client_secret(self) -> str:
        return (self.SENTINEL_CLIENT_SECRET or self.SENTINEL_HUB_CLIENT_SECRET).strip()

    @property
    def sentinel_configured(self) -> bool:
        return bool(self.sentinel_client_id and self.sentinel_client_secret)


settings = Settings()
