from fastapi import APIRouter

from app.api.v1.endpoints import businesses, competitors, monitors, scans, changes, insights, telegram, olostep, snapshots, settings

api_router = APIRouter()

api_router.include_router(businesses.router, prefix="/businesses", tags=["businesses"])
api_router.include_router(competitors.router, prefix="/competitors", tags=["competitors"])
api_router.include_router(monitors.router, prefix="/monitors", tags=["monitors"])
api_router.include_router(scans.router, prefix="/scans", tags=["scans"])
api_router.include_router(changes.router, prefix="/changes", tags=["changes"])
api_router.include_router(insights.router, prefix="/insights", tags=["insights"])
api_router.include_router(telegram.router, prefix="/telegram", tags=["telegram"])
api_router.include_router(olostep.router, tags=["olostep"])
api_router.include_router(snapshots.router, prefix="/snapshots", tags=["snapshots"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])