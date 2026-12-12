from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_session
from app.models.base import ProductSnapshot
from app.schemas import ProductSnapshot as ProductSnapshotSchema

router = APIRouter()


@router.get("")
async def list_snapshots(session: AsyncSession = Depends(get_session)):
    stmt = select(ProductSnapshot).order_by(ProductSnapshot.collected_at.desc()).limit(100)
    result = await session.execute(stmt)
    snapshots = result.scalars().all()
    return [ProductSnapshotSchema.model_validate(s) for s in snapshots]