from fastapi import APIRouter, HTTPException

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


@router.get("")
async def list_competitors():
    return []