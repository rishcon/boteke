from pathlib import Path
from pydantic_settings import BaseSettings

# .env lives in the project root (one level above backend/)
ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    FERNET_KEY: str
    APP_URL: str = "http://localhost:8000"
    ENVIRONMENT: str = "development"
    CORS_ALLOWED_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    model_config = {"env_file": str(ENV_FILE), "extra": "ignore"}


settings = Settings()
