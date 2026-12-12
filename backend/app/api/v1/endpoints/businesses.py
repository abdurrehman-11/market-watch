from fastapi import APIRouter


router = APIRouter()


@router.get("")
async def list_businesses():
    return []


@router.post("", status_code=201)
async def create_business():
    return {}
