import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import Business


async def get_owned_business(
    session: AsyncSession, business_id: uuid.UUID, owner_id: uuid.UUID
) -> Business:
    """Return the business only if it belongs to the user.

    Businesses owned by someone else — and pre-auth businesses with a NULL
    owner_id — are deliberately indistinguishable from nonexistent ones.
    """
    result = await session.execute(
        select(Business).where(
            Business.id == business_id,
            Business.owner_id == owner_id,
        )
    )
    business = result.scalar_one_or_none()
    if business is None:
        raise HTTPException(status_code=404, detail="Business not found")
    return business


async def get_first_owned_business(
    session: AsyncSession, owner_id: uuid.UUID
) -> Business | None:
    """Return the user's earliest business, or None if they have none."""
    result = await session.execute(
        select(Business)
        .where(Business.owner_id == owner_id)
        .order_by(Business.created_at)
        .limit(1)
    )
    return result.scalar_one_or_none()
