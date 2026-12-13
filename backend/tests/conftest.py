# ruff: noqa: E402  (imports must follow the SECRET_KEY env setup below)
import os

# Must be set before any app module (and therefore settings) is imported.
os.environ.setdefault("SECRET_KEY", "test-secret-key-only-for-tests-0123456789")

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import get_current_user
from app.db.base import Base
from app.db.session import get_session
from app.main import app
from app.models.base import User

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

# Precomputed Argon2id hash of "test-password-123" so the autouse fixture
# does not pay the hashing cost in every test.
TEST_USER_PASSWORD_HASH = (
    "$argon2id$v=19$m=65536,t=3,p=4$ZdR1a0DtGvZ9OYRPn9GBQA$45YbFiGmHHY2hNLx9bhNJRL8V9nKmEzwY9cKUToqxCo"
)


@pytest_asyncio.fixture(scope="function")
async def engine():
    engine = create_async_engine(
        TEST_DATABASE_URL,
        echo=False,
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture(scope="function")
async def session(engine) -> AsyncSession:
    async_session = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with async_session() as session:
        yield session


@pytest_asyncio.fixture(scope="function")
async def current_user(session: AsyncSession) -> User:
    user = User(
        name="Test User",
        email="test-user@example.com",
        password_hash=TEST_USER_PASSWORD_HASH,
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


@pytest.fixture(autouse=True)
def override_get_session(session: AsyncSession, current_user: User):
    def _get_session_override():
        yield session

    def _get_current_user_override():
        return current_user

    app.dependency_overrides[get_session] = _get_session_override
    app.dependency_overrides[get_current_user] = _get_current_user_override
    yield
    app.dependency_overrides.clear()
