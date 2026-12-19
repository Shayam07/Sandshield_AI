from pathlib import Path
from typing import Any, Dict, List
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "SandShield AI"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    DEMO_MODE: bool = False
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'storage' / 'sandshield.db').as_posix()}"
    STORAGE_DIR: str = str(BASE_DIR / "storage")
    MAX_UPLOAD_MB: int = 15
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    # Optional regex for extra allowed origins. Empty by default; list exact origins in CORS_ORIGINS.
    CORS_ORIGIN_REGEX: str = ""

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

    # Demonstration scope is fixed to Tamil Nadu. These values are not secrets and
    # are exposed to the UI so the map and settings forms stay consistent.
    DEMO_STATE: str = "Tamil Nadu"
    DEMO_DEFAULT_DISTRICT: str = "Erode"
    DEMO_MAP_CENTER_LAT: float = 11.4
    DEMO_MAP_CENTER_LNG: float = 78.6
    DEMO_MAP_ZOOM: int = 7
    DEMO_DISTRICTS: List[str] = [
        "Chengalpattu",
        "Coimbatore",
        "Dindigul",
        "Erode",
        "Karur",
        "Krishnagiri",
        "Madurai",
        "Namakkal",
        "Nilgiris",
        "Salem",
        "Sivaganga",
        "Thanjavur",
        "Theni",
        "Tirunelveli",
        "Tiruppur",
        "Trichy",
    ]

    # Notification administration. In production a token must be supplied in the
    # X-Admin-Token header. No token is bundled with the project.
    NOTIFICATIONS_ADMIN_TOKEN: str = ""
    NOTIFICATION_BASE_URL: str = ""

    # SMS provider: Twilio via HTTPS (httpx). Credentials are read only from env.
    SMS_PROVIDER: str = "disabled"  # disabled | twilio
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""

    # WhatsApp provider: Twilio WhatsApp sender (sandbox or approved number).
    # When set to twilio with valid credentials, approved alerts send real WhatsApp messages
    # even in demo mode. Every other channel keeps the demo no-send behaviour.
    WHATSAPP_PROVIDER: str = "disabled"  # disabled | twilio
    TWILIO_WHATSAPP_FROM: str = "+14155238886"

    # Login tokens are signed with this secret. When empty, a random secret is
    # generated for the running process. Set a fixed private value in production.
    AUTH_SECRET: str = ""

    # Email provider: SMTP via Python standard library. Credentials are env-only.
    EMAIL_PROVIDER: str = "disabled"  # disabled | smtp
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True

    DEMO_NOTIFICATION_TEXT: str = "Demo notification – not sent"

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

    @property
    def clean_demo_districts(self) -> List[str]:
        return sorted({d.strip() for d in self.DEMO_DISTRICTS if d.strip()})

    @property
    def sms_configured(self) -> bool:
        return self.SMS_PROVIDER.lower() == "twilio" and bool(
            self.TWILIO_ACCOUNT_SID and self.TWILIO_AUTH_TOKEN and self.TWILIO_FROM_NUMBER
        )

    @property
    def whatsapp_configured(self) -> bool:
        return self.WHATSAPP_PROVIDER.lower() == "twilio" and bool(
            self.TWILIO_ACCOUNT_SID and self.TWILIO_AUTH_TOKEN and self.TWILIO_WHATSAPP_FROM
        )

    @property
    def email_configured(self) -> bool:
        return self.EMAIL_PROVIDER.lower() == "smtp" and bool(
            self.SMTP_HOST and self.SMTP_FROM_EMAIL and self.SMTP_PORT > 0
        )

    def notification_integration_status(self) -> Dict[str, Any]:
        """Provider names and missing env-var names only; never return secret values."""
        sms_missing: List[str] = []
        if self.SMS_PROVIDER.lower() == "twilio":
            for name, value in (
                ("TWILIO_ACCOUNT_SID", self.TWILIO_ACCOUNT_SID),
                ("TWILIO_AUTH_TOKEN", self.TWILIO_AUTH_TOKEN),
                ("TWILIO_FROM_NUMBER", self.TWILIO_FROM_NUMBER),
            ):
                if not value:
                    sms_missing.append(name)

        email_missing: List[str] = []
        if self.EMAIL_PROVIDER.lower() == "smtp":
            for name, value in (
                ("SMTP_HOST", self.SMTP_HOST),
                ("SMTP_FROM_EMAIL", self.SMTP_FROM_EMAIL),
            ):
                if not value:
                    email_missing.append(name)

        return {
            "sms": {
                "provider": self.SMS_PROVIDER,
                "configured": self.sms_configured,
                "missing_env": sms_missing,
            },
            "email": {
                "provider": self.EMAIL_PROVIDER,
                "configured": self.email_configured,
                "missing_env": email_missing,
            },
            "whatsapp": {
                "provider": self.WHATSAPP_PROVIDER,
                "configured": self.whatsapp_configured,
                "missing_env": [
                    name
                    for name, value in (
                        ("TWILIO_ACCOUNT_SID", self.TWILIO_ACCOUNT_SID),
                        ("TWILIO_AUTH_TOKEN", self.TWILIO_AUTH_TOKEN),
                        ("TWILIO_WHATSAPP_FROM", self.TWILIO_WHATSAPP_FROM),
                    )
                    if self.WHATSAPP_PROVIDER.lower() == "twilio" and not value
                ],
            },
            "admin_token_required": (not self.DEMO_MODE) and bool(self.NOTIFICATIONS_ADMIN_TOKEN),
            "management_available": self.DEMO_MODE or bool(self.NOTIFICATIONS_ADMIN_TOKEN),
        }


settings = Settings()
