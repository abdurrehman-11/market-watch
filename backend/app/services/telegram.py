import logging
from typing import Optional
from dataclasses import dataclass

import httpx
from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class TelegramResult:
    ok: bool
    message_id: Optional[int] = None
    error: Optional[str] = None
    retryable: bool = False


class TelegramError(Exception):
    def __init__(self, message: str, code: str = "telegram_error", retryable: bool = False):
        super().__init__(message)
        self.message = message
        self.code = code
        self.retryable = retryable


class TelegramService:
    def __init__(self):
        self.settings = get_settings()
        self.bot_token = self.settings.telegram_bot_token
        self.chat_id = self.settings.telegram_chat_id
        self.base_url = "https://api.telegram.org/bot"
        self.timeout = httpx.Timeout(10.0, connect=5.0)

    def is_configured(self) -> bool:
        return bool(self.bot_token and self.chat_id)

    async def send_message(self, text: str, parse_mode: str = "HTML") -> TelegramResult:
        if not self.is_configured():
            logger.warning("Telegram not configured - skipping message")
            return TelegramResult(ok=False, error="Telegram not configured")

        url = f"{self.base_url}{self.bot_token}/sendMessage"
        payload = {
            "chat_id": self.chat_id,
            "text": text,
            "parse_mode": parse_mode,
            "disable_web_page_preview": True,
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(url, json=payload)
        except httpx.TimeoutException:
            logger.warning("Telegram request timed out")
            return TelegramResult(ok=False, error="Request timed out", retryable=True)
        except httpx.RequestError as e:
            logger.warning(f"Telegram request failed: {e}")
            return TelegramResult(ok=False, error=f"Request failed: {str(e)}", retryable=True)

        if response.status_code == 200:
            data = response.json()
            if data.get("ok"):
                message_id = data.get("result", {}).get("message_id")
                logger.info(f"Telegram message sent successfully: {message_id}")
                return TelegramResult(ok=True, message_id=message_id)
            else:
                error_desc = data.get("description", "Unknown error")
                logger.warning(f"Telegram API error: {error_desc}")
                return TelegramResult(ok=False, error=error_desc)

        if response.status_code == 429:
            logger.warning("Telegram rate limit exceeded")
            return TelegramResult(ok=False, error="Rate limit exceeded", retryable=True)

        if response.status_code == 401:
            logger.error("Telegram invalid bot token")
            return TelegramResult(ok=False, error="Invalid bot token")

        if response.status_code == 403:
            logger.warning("Telegram bot blocked or no permission to send to chat")
            return TelegramResult(ok=False, error="Bot blocked or no permission")

        if response.status_code == 400:
            error_text = response.text
            if "chat not found" in error_text.lower():
                logger.warning("Telegram chat not found")
                return TelegramResult(ok=False, error="Chat not found")
            logger.warning(f"Telegram bad request: {error_text}")
            return TelegramResult(ok=False, error=f"Bad request: {error_text}")

        logger.error(f"Telegram HTTP {response.status_code}: {response.text}")
        return TelegramResult(ok=False, error=f"HTTP {response.status_code}")

    async def send_test_message(self) -> TelegramResult:
        text = (
            "<b>Market Watch</b> ✅\n"
            "Test notification - your Telegram integration is working!"
        )
        return await self.send_message(text)

    def format_scan_complete(self, business_name: str, competitors_scanned: int, pages_scraped: int, products_extracted: int, changes_detected: int) -> str:
        lines = [
            "<b>Market Watch</b> — <b>Scan Complete</b>",
            f"Business: {business_name}",
            f"Competitors scanned: {competitors_scanned}",
            f"Pages scraped: {pages_scraped}",
            f"Products extracted: {products_extracted}",
            f"Changes detected: {changes_detected}",
        ]
        return "\n".join(lines)

    def format_price_change(self, business_name: str, competitor_name: str, product_name: str, old_price: str, new_price: str, currency: str, change_type: str, source_url: str) -> str:
        emoji = "📈" if change_type == "increase" else "📉"
        lines = [
            f"<b>Market Watch</b> — {emoji} <b>Price {change_type.capitalize()}</b>",
            f"Business: {business_name}",
            f"Competitor: {competitor_name}",
            f"Product: {product_name}",
            f"Old price: {old_price} {currency}",
            f"New price: {new_price} {currency}",
            f"Source: <a href=\"{source_url}\">{source_url}</a>",
        ]
        return "\n".join(lines)

    def format_availability_change(self, business_name: str, competitor_name: str, product_name: str, old_availability: str, new_availability: str, source_url: str) -> str:
        lines = [
            "<b>Market Watch</b> — 🔄 <b>Availability Change</b>",
            f"Business: {business_name}",
            f"Competitor: {competitor_name}",
            f"Product: {product_name}",
            f"Old: {old_availability}",
            f"New: {new_availability}",
            f"Source: <a href=\"{source_url}\">{source_url}</a>",
        ]
        return "\n".join(lines)

    def format_new_insight(self, business_name: str, insight_title: str, insight_summary: str, severity: str, source_url: Optional[str] = None) -> str:
        severity_emoji = {"low": "ℹ️", "medium": "⚠️", "high": "🚨"}.get(severity, "ℹ️")
        lines = [
            f"<b>Market Watch</b> — {severity_emoji} <b>New Insight</b>",
            f"Business: {business_name}",
            f"Title: {insight_title}",
            f"Summary: {insight_summary}",
            f"Severity: {severity.capitalize()}",
        ]
        if source_url:
            lines.append(f"Source: <a href=\"{source_url}\">{source_url}</a>")
        return "\n".join(lines)


_telegram_service: Optional[TelegramService] = None


def get_telegram_service() -> TelegramService:
    global _telegram_service
    if _telegram_service is None:
        _telegram_service = TelegramService()
    return _telegram_service