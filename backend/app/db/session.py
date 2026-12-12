from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.models import base  # noqa: F401  # Import models to register them with Base.metadata

settings = get_settings()

# Configure engine with appropriate pool settings for production
engine_args = {
    "echo": settings.debug,
    "future": True,
}

# Use NullPool for serverless environments or when using PgBouncer
# For regular PostgreSQL, use QueuePool (default) with appropriate settings
if settings.database_url.startswith("postgresql+asyncpg://"):
    engine_args["pool_pre_ping"] = True
    engine_args["pool_size"] = 5
    engine_args["max_overflow"] = 10

engine = create_async_engine(settings.database_url, **engine_args)
async_session = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        yield session