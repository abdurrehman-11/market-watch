from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional
from datetime import datetime
from pydantic import BaseModel, HttpUrl, field_validator

from app.db.session import get_session
from app.models.base import (
    Business,
    Competitor,
    Monitor,
    ScanRun,
    ProductSnapshot,
    Change,
    Insight,
    NotificationPreference,
)
from app.core.config import get_settings
from app.services.telegram import get_telegram_service

router = APIRouter()


class IntegrationStatus(BaseModel):
    name: str
    configured: bool
    description: str


class ScanSettingsResponse(BaseModel):
    max_competitors_per_run: int = 3
    max_pages_per_competitor: int = 10
    default_cron: str = "0 */6 * * *"


class IntegrationStatusResponse(BaseModel):
    integrations: list[IntegrationStatus]


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    website: Optional[HttpUrl] = None
    industry: Optional[str] = None
    location: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Name cannot be empty")
            if len(v) > 200:
                raise ValueError("Name must be 200 characters or less")
        return v

    @field_validator("industry")
    @classmethod
    def validate_industry(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if len(v) > 100:
                raise ValueError("Industry must be 100 characters or less")
        return v

    @field_validator("location")
    @classmethod
    def validate_location(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if len(v) > 200:
                raise ValueError("Location must be 200 characters or less")
        return v


class NotificationPreferencesResponse(BaseModel):
    telegram_enabled: bool
    notify_scan_complete: bool
    notify_price_increase: bool
    notify_price_decrease: bool
    notify_availability_change: bool
    notify_new_insight: bool


class NotificationPreferencesUpdate(BaseModel):
    telegram_enabled: Optional[bool] = None
    notify_scan_complete: Optional[bool] = None
    notify_price_increase: Optional[bool] = None
    notify_price_decrease: Optional[bool] = None
    notify_availability_change: Optional[bool] = None
    notify_new_insight: Optional[bool] = None


class TelegramStatusResponse(BaseModel):
    configured: bool
    bot_token_set: bool
    chat_id_set: bool


class TelegramTestResponse(BaseModel):
    ok: bool
    message_id: Optional[int] = None
    error: Optional[str] = None


@router.get("/integrations", response_model=IntegrationStatusResponse)
async def get_integration_status():
    """Get status of external integrations (without exposing secrets)."""
    settings = get_settings()
    
    # Determine LLM provider and check appropriate API key
    llm_provider = settings.llm_provider
    if llm_provider == "gemini":
        llm_configured = bool(settings.gemini_api_key)
        llm_name = "Google Gemini"
        llm_description = "LLM for generating insights and recommendations (Gemini 3.8 Flash)"
    else:
        llm_configured = bool(settings.openai_api_key)
        llm_name = "OpenAI"
        llm_description = "LLM for generating insights and recommendations"
    
    return IntegrationStatusResponse(integrations=[
        IntegrationStatus(
            name="Olostep",
            configured=bool(settings.olostep_api_key),
            description="Search, Map, and Scrape APIs for competitor discovery and product extraction"
        ),
        IntegrationStatus(
            name=llm_name,
            configured=llm_configured,
            description=llm_description
        ),
        IntegrationStatus(
            name="Telegram",
            configured=bool(settings.telegram_bot_token and settings.telegram_chat_id),
            description="Bot notifications for scan results and alerts"
        ),
    ])


@router.get("/scan", response_model=ScanSettingsResponse)
async def get_scan_settings():
    """Get current scan configuration limits."""
    return ScanSettingsResponse()


@router.get("/profile")
async def get_profile(session: AsyncSession = Depends(get_session)):
    """Get the first business as the profile (since no auth system exists)."""
    result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
    business = result.scalar_one_or_none()
    if not business:
        return {"name": None, "website": None, "industry": None, "location": None, "created_at": None}
    return {
        "name": business.name,
        "website": business.website,
        "industry": business.industry,
        "location": business.location,
        "created_at": business.created_at.isoformat() if business.created_at else None,
    }


@router.patch("/profile")
async def update_profile(
    data: ProfileUpdate,
    session: AsyncSession = Depends(get_session)
):
    """Update the first business profile."""
    result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="No business found")
    
    if data.name is not None:
        business.name = data.name
    if data.website is not None:
        business.website = str(data.website)
    if data.industry is not None:
        business.industry = data.industry
    if data.location is not None:
        business.location = data.location
    
    await session.commit()
    await session.refresh(business)
    return {
        "name": business.name,
        "website": business.website,
        "industry": business.industry,
        "location": business.location,
        "created_at": business.created_at.isoformat() if business.created_at else None,
    }


def serialize(obj):
    if hasattr(obj, '__dict__'):
        return {k: serialize(v) for k, v in obj.__dict__.items() if not k.startswith('_')}
    elif isinstance(obj, (datetime,)):
        return obj.isoformat()
    elif isinstance(obj, (list, tuple)):
        return [serialize(item) for item in obj]
    elif isinstance(obj, dict):
        return {k: serialize(v) for k, v in obj.items()}
    else:
        return obj


@router.get("/export")
async def export_data(session: AsyncSession = Depends(get_session)):
    """Export all data for the first business."""
    result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="No business found")
    
    competitors_result = await session.execute(select(Competitor).where(Competitor.business_id == business.id))
    competitors = competitors_result.scalars().all()
    
    monitors_result = await session.execute(select(Monitor).where(Monitor.business_id == business.id))
    monitors = monitors_result.scalars().all()
    
    scans_result = await session.execute(select(ScanRun).where(ScanRun.business_id == business.id))
    scans = scans_result.scalars().all()
    
    snapshots_result = await session.execute(select(ProductSnapshot).join(ScanRun).where(ScanRun.business_id == business.id))
    snapshots = snapshots_result.scalars().all()
    
    changes_result = await session.execute(select(Change).join(Monitor).where(Monitor.business_id == business.id))
    changes = changes_result.scalars().all()
    
    insights_result = await session.execute(select(Insight).join(Change).join(Monitor).where(Monitor.business_id == business.id))
    insights = insights_result.scalars().all()
    
    return {
        "business": serialize(business),
        "competitors": [serialize(c) for c in competitors],
        "monitors": [serialize(m) for m in monitors],
        "scans": [serialize(s) for s in scans],
        "snapshots": [serialize(s) for s in snapshots],
        "changes": [serialize(c) for c in changes],
        "insights": [serialize(i) for i in insights],
        "exported_at": datetime.utcnow().isoformat(),
    }


@router.delete("/account")
async def delete_account():
    """Account deletion requires authentication - not available in single-user MVP."""
    raise HTTPException(
        status_code=501,
        detail="Account deletion requires authentication. This is a single-user MVP without user accounts. Use the Business DELETE endpoint (/api/v1/businesses/{id}) with explicit ID if needed."
    )


@router.get("/telegram/status", response_model=TelegramStatusResponse)
async def get_telegram_status():
    """Get Telegram connection status without exposing secrets."""
    settings = get_settings()
    return TelegramStatusResponse(
        configured=bool(settings.telegram_bot_token and settings.telegram_chat_id),
        bot_token_set=bool(settings.telegram_bot_token),
        chat_id_set=bool(settings.telegram_chat_id),
    )


@router.post("/telegram/test", response_model=TelegramTestResponse)
async def send_test_telegram():
    """Send a test Telegram notification."""
    telegram = get_telegram_service()
    result = await telegram.send_test_message()
    return TelegramTestResponse(ok=result.ok, message_id=result.message_id, error=result.error)


@router.get("/notifications", response_model=NotificationPreferencesResponse)
async def get_notification_preferences(session: AsyncSession = Depends(get_session)):
    """Get notification preferences for the first business."""
    result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
    business = result.scalar_one_or_none()
    if not business:
        # Return defaults if no business exists
        return NotificationPreferencesResponse(
            telegram_enabled=False,
            notify_scan_complete=True,
            notify_price_increase=True,
            notify_price_decrease=True,
            notify_availability_change=True,
            notify_new_insight=True,
        )
    
    prefs_result = await session.execute(
        select(NotificationPreference).where(NotificationPreference.business_id == business.id)
    )
    prefs = prefs_result.scalar_one_or_none()
    
    if not prefs:
        # Return defaults if no preferences exist yet
        return NotificationPreferencesResponse(
            telegram_enabled=False,
            notify_scan_complete=True,
            notify_price_increase=True,
            notify_price_decrease=True,
            notify_availability_change=True,
            notify_new_insight=True,
        )
    
    return NotificationPreferencesResponse(
        telegram_enabled=prefs.telegram_enabled,
        notify_scan_complete=prefs.notify_scan_complete,
        notify_price_increase=prefs.notify_price_increase,
        notify_price_decrease=prefs.notify_price_decrease,
        notify_availability_change=prefs.notify_availability_change,
        notify_new_insight=prefs.notify_new_insight,
    )


@router.patch("/notifications", response_model=NotificationPreferencesResponse)
async def update_notification_preferences(
    data: NotificationPreferencesUpdate,
    session: AsyncSession = Depends(get_session)
):
    """Update notification preferences for the first business."""
    result = await session.execute(select(Business).order_by(Business.created_at).limit(1))
    business = result.scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="No business found")
    
    prefs_result = await session.execute(
        select(NotificationPreference).where(NotificationPreference.business_id == business.id)
    )
    prefs = prefs_result.scalar_one_or_none()
    
    if not prefs:
        prefs = NotificationPreference(business_id=business.id)
        session.add(prefs)
    
    if data.telegram_enabled is not None:
        prefs.telegram_enabled = data.telegram_enabled
    if data.notify_scan_complete is not None:
        prefs.notify_scan_complete = data.notify_scan_complete
    if data.notify_price_increase is not None:
        prefs.notify_price_increase = data.notify_price_increase
    if data.notify_price_decrease is not None:
        prefs.notify_price_decrease = data.notify_price_decrease
    if data.notify_availability_change is not None:
        prefs.notify_availability_change = data.notify_availability_change
    if data.notify_new_insight is not None:
        prefs.notify_new_insight = data.notify_new_insight
    
    await session.commit()
    await session.refresh(prefs)
    
    return NotificationPreferencesResponse(
        telegram_enabled=prefs.telegram_enabled,
        notify_scan_complete=prefs.notify_scan_complete,
        notify_price_increase=prefs.notify_price_increase,
        notify_price_decrease=prefs.notify_price_decrease,
        notify_availability_change=prefs.notify_availability_change,
        notify_new_insight=prefs.notify_new_insight,
    )