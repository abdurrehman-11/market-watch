from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import Optional
from uuid import UUID

from app.db.session import get_session
from app.models.base import ScanRun
from app.schemas import ScanRun, ScanResult, ScanRunResponse
from app.services.scan import run_scan

router = APIRouter()


@router.post("/run")
async def run_scan_endpoint(
    request: ScanRun,
    session: AsyncSession = Depends(get_session),
) -> ScanResult:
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
):
    """Get scan runs for a business, ordered by most recent first."""
    stmt = select(ScanRun).where(
        ScanRun.business_id == business_id
    ).order_by(desc(ScanRun.started_at)).limit(limit)
    result = await session.execute(stmt)
    scan_runs = result.scalars().all()
    return [ScanRunResponse.model_validate(s) for s in scan_runs]