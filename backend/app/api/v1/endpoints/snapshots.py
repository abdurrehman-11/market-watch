from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import get_current_user
from app.db.session import get_session
from app.models.base import Business, ProductSnapshot, ScanRun, User
from app.schemas import ProductSnapshot as ProductSnapshotSchema

router = APIRouter()


@router.get("")
async def list_snapshots(
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """List snapshots belonging to the current user's businesses only."""
    stmt = (
        select(ProductSnapshot)
        .join(ScanRun, ProductSnapshot.scan_run_id == ScanRun.id)
        .join(Business, ScanRun.business_id == Business.id)
        .where(Business.owner_id == current_user.id)
        .order_by(ProductSnapshot.collected_at.desc())
        .limit(100)
    )
    result = await session.execute(stmt)
    snapshots = result.scalars().all()
    return [ProductSnapshotSchema.model_validate(s) for s in snapshots]
