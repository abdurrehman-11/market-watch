from fastapi import APIRouter

router = APIRouter()


@router.get("")
async def list_monitors():
    return []


@router.post("", status_code=201)
async def create_monitor():
    return {}
