from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.schemas import ScanRun, ScanResult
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