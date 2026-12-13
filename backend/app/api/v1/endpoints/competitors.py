from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List
import uuid

from app.api.v1.deps import get_first_owned_business, get_owned_business
from app.core.security import get_current_user
from app.db.session import get_session
from app.models.base import Competitor, User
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
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """List competitors for a business. Uses the user's first business if none specified."""
    if business_id is None:
        business = await get_first_owned_business(session, current_user.id)
        if not business:
            return []
        business_id = business.id
    else:
        await get_owned_business(session, business_id, current_user.id)

    stmt = select(Competitor).where(Competitor.business_id == business_id).order_by(Competitor.discovered_at.desc())
    result = await session.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=CompetitorSchema, status_code=201)
async def create_competitor(
    data: CompetitorCreate,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Create a new competitor for a business."""
    # Verify the business exists and belongs to the current user
    await get_owned_business(session, data.business_id, current_user.id)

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