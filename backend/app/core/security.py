import uuid
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_session
from app.models.base import User

ALGORITHM = "HS256"
password_hash = PasswordHash.recommended()

# Valid Argon2id hash of a throwaway value, used only to spend comparable
# time when a login email does not exist (reduces user-enumeration timing).
DUMMY_PASSWORD_HASH = (
    "$argon2id$v=19$m=65536,t=3,p=4$T/YRWW0dAf4/Or4D8gE6fA$4IPODRBjr/6RD7qD8Za1caiOH3BJweEbFm8IXZ3EfVo"
)

bearer_scheme = HTTPBearer(auto_error=False)

_UNAUTHENTICATED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not authenticated",
    headers={"WWW-Authenticate": "Bearer"},
)


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, password_hash_value: str) -> bool:
    try:
        return password_hash.verify(password, password_hash_value)
    except Exception:
        return False


def require_secret_key() -> str:
    secret_key = get_settings().secret_key
    if not secret_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured: SECRET_KEY environment variable is not set",
        )
    return secret_key


def create_access_token(user_id: uuid.UUID) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "type": "access",
        "iat": now,
        "exp": expires_at,
    }
    return jwt.encode(payload, require_secret_key(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> uuid.UUID:
    try:
        payload = jwt.decode(token, require_secret_key(), algorithms=[ALGORITHM])
    except HTTPException:
        raise
    except jwt.PyJWTError:
        raise _UNAUTHENTICATED
    if payload.get("type") != "access":
        raise _UNAUTHENTICATED
    try:
        return uuid.UUID(str(payload.get("sub")))
    except (TypeError, ValueError):
        raise _UNAUTHENTICATED


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_session),
) -> User:
    if credentials is None:
        raise _UNAUTHENTICATED
    user_id = decode_access_token(credentials.credentials)
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise _UNAUTHENTICATED
    return user
