from fastapi import APIRouter, Depends

from app.api.v1.endpoints import businesses, competitors, monitors, scans, changes, insights, telegram, olostep, snapshots, settings, auth
from app.core.security import get_current_user

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])

# Every business-related router requires a valid bearer token. Endpoints
# additionally enforce per-user ownership of the businesses they touch.
_auth_dependency = [Depends(get_current_user)]

api_router.include_router(businesses.router, prefix="/businesses", tags=["businesses"], dependencies=_auth_dependency)
api_router.include_router(competitors.router, prefix="/competitors", tags=["competitors"], dependencies=_auth_dependency)
api_router.include_router(monitors.router, prefix="/monitors", tags=["monitors"], dependencies=_auth_dependency)
api_router.include_router(scans.router, prefix="/scans", tags=["scans"], dependencies=_auth_dependency)
api_router.include_router(changes.router, prefix="/changes", tags=["changes"], dependencies=_auth_dependency)
api_router.include_router(insights.router, prefix="/insights", tags=["insights"], dependencies=_auth_dependency)
api_router.include_router(telegram.router, prefix="/telegram", tags=["telegram"], dependencies=_auth_dependency)
api_router.include_router(olostep.router, dependencies=_auth_dependency)
api_router.include_router(snapshots.router, prefix="/snapshots", tags=["snapshots"], dependencies=_auth_dependency)
api_router.include_router(settings.router, prefix="/settings", tags=["settings"], dependencies=_auth_dependency)
