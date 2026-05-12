from pathlib import Path
from pydantic_settings import BaseSettings


def _resolve_env_file() -> Path:
    config_path = Path(__file__).resolve()
    candidates = [
        # Local checkout: <repo>/backend/app/core/config.py -> <repo>/.env
        config_path.parents[3] / ".env",
        # Docker container: /app/app/core/config.py -> /app/.env
        config_path.parents[2] / ".env",
        Path.cwd() / ".env",
        Path.cwd().parent / ".env",
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return candidates[0]


ENV_FILE = _resolve_env_file()


class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    FERNET_KEY: str
    APP_URL: str = "http://localhost:8000"
    OPENAI_API_KEY: str | None = None
    OPENAI_MODEL: str = "gpt-4.1"
    ENVIRONMENT: str = "development"
    CORS_ALLOWED_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    model_config = {"env_file": str(ENV_FILE), "extra": "ignore"}


settings = Settings()
