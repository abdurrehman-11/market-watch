from fastapi import APIRouter

router = APIRouter()


@router.get("")
async def list_insights():
    return []
