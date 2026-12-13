from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import Optional, List
import uuid

from app.api.v1.deps import get_first_owned_business, get_owned_business
from app.core.security import get_current_user
from app.db.session import get_session
from app.models.base import Insight, Change, Business, Monitor, User
from app.schemas import Insight as InsightSchema, InsightGenerate, InsightGenerateResponse
from app.services.ai_insights import generate_insight_for_change, generate_strategic_insights

router = APIRouter()


@router.get("", response_model=List[InsightSchema])
async def list_insights(
    business_id: Optional[uuid.UUID] = Query(None),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """List insights for a business. Uses the user's first business if none specified."""
    if business_id is None:
        business = await get_first_owned_business(session, current_user.id)
        if not business:
            return []
        business_id = business.id
    else:
        await get_owned_business(session, business_id, current_user.id)

    stmt = select(Insight).where(Insight.business_id == business_id).order_by(Insight.created_at.desc())
    result = await session.execute(stmt)
    return result.scalars().all()


@router.get("/{insight_id}", response_model=InsightSchema)
async def get_insight(
    insight_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get a specific insight by ID (only if it belongs to the current user)."""
    stmt = (
        select(Insight)
        .join(Business, Insight.business_id == Business.id)
        .where(
            Insight.id == insight_id,
            Business.owner_id == current_user.id,
        )
    )
    result = await session.execute(stmt)
    insight = result.scalar_one_or_none()
    if not insight:
        raise HTTPException(status_code=404, detail="Insight not found")
    return insight


@router.post("/generate", response_model=InsightGenerateResponse)
async def generate_insights(
    data: InsightGenerate,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Generate AI insights for a business owned by the current user."""
    await get_owned_business(session, data.business_id, current_user.id)

    insight_ids = []

    # Generate insights for specific changes if provided
    if data.change_ids:
        for change_id in data.change_ids:
            stmt = (
                select(Change)
                .join(Monitor, Change.monitor_id == Monitor.id)
                .where(
                    Change.id == change_id,
                    Monitor.business_id == data.business_id,
                )
                .options(selectinload(Change.monitor).selectinload(Monitor.competitor))
            )
            result = await session.execute(stmt)
            change = result.scalar_one_or_none()
            if change:
                insight = await generate_insight_for_change(session, change)
                if insight:
                    insight_ids.append(insight.id)
    
    # Generate strategic insights if requested
    if data.generate_strategic:
        strategic_insights = await generate_strategic_insights(session, data.business_id)
        insight_ids.extend([i.id for i in strategic_insights])
    
    await session.commit()
    
    return InsightGenerateResponse(
        insights_created=len(insight_ids),
        insight_ids=insight_ids
    )