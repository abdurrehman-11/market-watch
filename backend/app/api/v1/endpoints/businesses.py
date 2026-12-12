from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid

from app.db.session import get_session
from app.models.base import Business
from app.schemas import BusinessCreate, Business as BusinessSchema

router = APIRouter()


@router.get("", response_model=List[BusinessSchema])
async def list_businesses(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Business).order_by(Business.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=BusinessSchema, status_code=status.HTTP_201_CREATED)
async def create_business(data: BusinessCreate, session: AsyncSession = Depends(get_session)):
    business = Business(
        name=data.name,
        website=data.website,
        industry=data.industry,
        location=data.location,
    )
    session.add(business)
    await session.commit()
    await session.refresh(business)
    return business


@router.get("/{business_id}", response_model=BusinessSchema)
async def get_business(business_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Business).where(Business.id == business_id))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    return business


@router.patch("/{business_id}", response_model=BusinessSchema)
async def update_business(business_id: uuid.UUID, data: BusinessCreate, session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Business).where(Business.id == business_id))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    
    business.name = data.name
    business.website = data.website
    business.industry = data.industry
    business.location = data.location
    
    await session.commit()
    await session.refresh(business)
    return business


@router.delete("/{business_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_business(business_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Business).where(Business.id == business_id))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    
    await session.delete(business)
    await session.commit()