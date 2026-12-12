from fastapi import APIRouter

router = APIRouter()


@router.post("/test")
async def telegram_test():
    return {"ok": False, "message_id": None}
