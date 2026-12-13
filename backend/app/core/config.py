from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings
from pydantic import field_validator


class Settings(BaseSettings):
    app_name: str = "Market Watch"
    debug: bool = False

    # Authentication - SECRET_KEY must be set via environment in every
    # real deployment; there is intentionally no default value.
    secret_key: str = ""
    access_token_expire_minutes: int = 60 * 24

    # Database - supports both SQLite (local) and PostgreSQL (production)
    database_url: str = "sqlite+aiosqlite:///./market_watch.db"

    # Olostep API
    olostep_api_key: str | None = None
    olostep_base_url: str = "https://api.olostep.com"

    # LLM Provider
    llm_provider: str = "openai"  # "openai" or "gemini"

    # OpenAI-compatible LLM
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    openai_model: str = "gpt-4o-mini"

    # Gemini LLM
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.8-flash"

    # Telegram
    telegram_bot_token: str | None = None
    telegram_chat_id: str | None = None

    # CORS - comma-separated list of allowed origins
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Server
    host: str = "0.0.0.0"
    port: int = 8000

    @field_validator("debug")
    @classmethod
    def validate_debug(cls, v: bool) -> bool:
        # Warn if debug is enabled in production
        import os
        if v and os.getenv("RENDER") == "true":
            import warnings
            warnings.warn("DEBUG mode is enabled in production environment", RuntimeWarning)
        return v

    @field_validator("allowed_origins")
    @classmethod
    def parse_allowed_origins(cls, v: str) -> List[str]:
        return [origin.strip() for origin in v.split(",") if origin.strip()]

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, v: str) -> str:
        # Ensure PostgreSQL URLs use the correct async driver
        if v.startswith("postgresql://"):
            return v.replace("postgresql://", "postgresql+asyncpg://", 1)
        if v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql+asyncpg://", 1)
        return v

    @field_validator("llm_provider")
    @classmethod
    def validate_llm_provider(cls, v: str) -> str:
        if v not in ("openai", "gemini"):
            raise ValueError("llm_provider must be 'openai' or 'gemini'")
        return v

    model_config = {
        "env_file": ".env",
        "case_sensitive": False,
        "extra": "ignore",
    }


@lru_cache
def get_settings() -> Settings:
    return Settings()