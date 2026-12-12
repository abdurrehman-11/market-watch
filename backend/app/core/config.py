from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Market Watch"
    debug: bool = False

    database_url: str = "sqlite+aiosqlite:///./market_watch.db"

    olostep_api_key: str | None = None
    olostep_base_url: str = "https://api.olostep.com"

    openai_api_key: str | None = None
    openai_base_url: str | None = None
    openai_model: str = "gpt-4o-mini"

    telegram_bot_token: str | None = None
    telegram_chat_id: str | None = None

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
