from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List
import uuid

from app.db.session import get_session
from app.models.base import Competitor, Business
from app.schemas import Competitor as CompetitorSchema, CompetitorCreate
from app.schemas.olostep import SearchRequest, ErrorResponse
from app.services.olostep import search_competitors, OlostepError

router = APIRouter()


@router.post("/discover")
async def discover_competitors(request: SearchRequest):
    try:
        result = await search_competitors(
            query=request.query,
            limit=request.limit,
            include_domains=request.include_domains,
            exclude_domains=request.exclude_domains,
            fast_mode=request.fast_mode,
        )
        return result
    except OlostepError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail=ErrorResponse(error=e.message, code=e.code, status_code=e.status_code).model_dump(),
        )


@router.get("", response_model=List[CompetitorSchema])
async def list_competitors(
    business_id: Optional[uuid.UUID] = Query(None),
    session: AsyncSession = Depends(get_session)
):
    """List competitors for a business. Uses first business if none specified."""
    if business_id is None:
        result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
        business = result.scalar_one_or_none()
        if not business:
            return []
        business_id = business.id

    stmt = select(Competitor).where(Competitor.business_id == business_id).order_by(Competitor.discovered_at.desc())
    result = await session.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=CompetitorSchema, status_code=201)
async def create_competitor(
    data: CompetitorCreate,
    session: AsyncSession = Depends(get_session)
):
    """Create a new competitor for a business."""
    # Verify business exists
    result = await session.execute(select(Business).where(Business.id == data.business_id))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    # Check for duplicate website
    existing = await session.execute(
        select(Competitor).where(
            Competitor.business_id == data.business_id,
            Competitor.website == data.website
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Competitor with this website already exists for this business")

    competitor = Competitor(
        business_id=data.business_id,
        name=data.name,
        website=data.website,
        source=data.source,
    )
    session.add(competitor)
    await session.commit()
    await session.refresh(competitor)
    return competitor