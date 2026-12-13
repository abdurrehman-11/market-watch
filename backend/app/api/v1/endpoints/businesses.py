from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid

from app.api.v1.deps import get_owned_business
from app.core.security import get_current_user
from app.db.session import get_session
from app.models.base import Business, User
from app.schemas import BusinessCreate, Business as BusinessSchema

router = APIRouter()


@router.get("", response_model=List[BusinessSchema])
async def list_businesses(
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Business)
        .where(Business.owner_id == current_user.id)
        .order_by(Business.created_at.desc())
    )
    return result.scalars().all()


@router.post("", response_model=BusinessSchema, status_code=status.HTTP_201_CREATED)
async def create_business(
    data: BusinessCreate,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    business = Business(
        name=data.name,
        website=data.website,
        industry=data.industry,
        location=data.location,
        owner_id=current_user.id,
    )
    session.add(business)
    await session.commit()
    await session.refresh(business)
    return business


@router.get("/{business_id}", response_model=BusinessSchema)
async def get_business(
    business_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    return await get_owned_business(session, business_id, current_user.id)


@router.patch("/{business_id}", response_model=BusinessSchema)
async def update_business(
    business_id: uuid.UUID,
    data: BusinessCreate,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    business = await get_owned_business(session, business_id, current_user.id)

    business.name = data.name
    business.website = data.website
    business.industry = data.industry
    business.location = data.location

    await session.commit()
    await session.refresh(business)
    return business


@router.delete("/{business_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_business(
    business_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    business = await get_owned_business(session, business_id, current_user.id)

    await session.delete(business)
    await session.commit()
