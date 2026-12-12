from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

from app.services.telegram import get_telegram_service

router = APIRouter()


class TelegramTestRequest(BaseModel):
    chat_id: str
    bot_token: str
    message: str = "Market Watch is connected!"


class TelegramTestResponse(BaseModel):
    ok: bool
    message_id: Optional[int] = None
    error: Optional[str] = None


@router.post("/test", response_model=TelegramTestResponse)
async def telegram_test(request: TelegramTestRequest):
    """Send a test Telegram message with provided credentials (for testing before saving)."""
    from app.services.telegram import TelegramService
    
    # Create a temporary service with provided credentials
    temp_service = TelegramService()
    temp_service.bot_token = request.bot_token
    temp_service.chat_id = request.chat_id
    
    result = await temp_service.send_message(request.message)
    return TelegramTestResponse(ok=result.ok, message_id=result.message_id, error=result.error)


@router.post("/test-configured", response_model=TelegramTestResponse)
async def telegram_test_configured():
    """Send a test Telegram message using configured credentials from environment."""
    telegram = get_telegram_service()
    result = await telegram.send_test_message()
    return TelegramTestResponse(ok=result.ok, message_id=result.message_id, error=result.error)