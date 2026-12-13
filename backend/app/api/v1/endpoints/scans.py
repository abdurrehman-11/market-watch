from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from uuid import UUID

from app.api.v1.deps import get_owned_business
from app.core.security import get_current_user
from app.db.session import get_session
from app.models.base import ScanRun as ScanRunModel, User
from app.schemas import ScanRun, ScanResult, ScanRunResponse
from app.services.scan import run_scan

router = APIRouter()


@router.post("/run")
async def run_scan_endpoint(
    request: ScanRun,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> ScanResult:
    await get_owned_business(session, request.business_id, current_user.id)

    scan_run = await run_scan(session, request.business_id, request.monitor_ids)

    changes = []
    if scan_run.status.value == "failed":
        raise HTTPException(status_code=500, detail=scan_run.error_message or "Scan failed")

    return ScanResult(
        scans_run=1,
        changes_detected=scan_run.changes_detected,
        changes=changes,
    )


@router.get("/runs", response_model=list[ScanRunResponse])
async def list_scan_runs(
    business_id: UUID = Query(...),
    limit: int = Query(20, ge=1, le=100),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get scan runs for a business, ordered by most recent first."""
    await get_owned_business(session, business_id, current_user.id)

    stmt = select(ScanRunModel).where(
        ScanRunModel.business_id == business_id
    ).order_by(desc(ScanRunModel.started_at)).limit(limit)
    result = await session.execute(stmt)
    scan_runs = result.scalars().all()
    return [ScanRunResponse.model_validate(s) for s in scan_runs]
