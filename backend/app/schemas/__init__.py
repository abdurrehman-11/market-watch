import re
import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.olostep import (
    SearchRequest,
    MapRequest,
    ScrapeRequest,
    ErrorResponse,
)

from app.services.olostep import (
    SearchLink,
    SearchResult,
    SearchResponse,
    MapResponse,
    ScrapeResponse,
)

from app.schemas.product import (
    ProductObservation,
    ExtractionResult,
    ValidationResult,
    AvailabilityStatus,
    Currency,
)

from app.models.base import ScanStatus

__all__ = [
    "UserCreate",
    "UserLogin",
    "UserOut",
    "TokenResponse",
    "BusinessBase",
    "BusinessCreate",
    "Business",
    "CompetitorBase",
    "CompetitorCreate",
    "Competitor",
    "MonitorBase",
    "MonitorCreate",
    "Monitor",
    "ChangeBase",
    "Change",
    "InsightBase",
    "Insight",
    "InsightGenerate",
    "InsightGenerateResponse",
    "ScanRun",
    "ScanRunResponse",
    "ScanResult",
    "TelegramTest",
    "SearchRequest",
    "MapRequest",
    "ScrapeRequest",
    "SearchLink",
    "SearchResult",
    "SearchResponse",
    "MapResponse",
    "ScrapeResponse",
    "ErrorResponse",
    "ProductObservation",
    "ExtractionResult",
    "ValidationResult",
    "AvailabilityStatus",
    "Currency",
    "ScanStatus",
    "ProductSnapshot",
]


class InsightGenerate(BaseModel):
    business_id: uuid.UUID
    change_ids: Optional[list[uuid.UUID]] = None
    generate_strategic: bool = True


class InsightGenerateResponse(BaseModel):
    insights_created: int
    insight_ids: list[uuid.UUID]


class BusinessBase(BaseModel):
    name: str
    website: Optional[str] = None
    industry: Optional[str] = None
    location: Optional[str] = None


class BusinessCreate(BusinessBase):
    pass


class Business(BusinessBase):
    id: uuid.UUID
    owner_id: Optional[uuid.UUID] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CompetitorBase(BaseModel):
    name: str
    website: str
    source: str = "olostep_search"


class CompetitorCreate(CompetitorBase):
    business_id: uuid.UUID


class Competitor(CompetitorBase):
    id: uuid.UUID
    business_id: uuid.UUID
    discovered_at: datetime
    last_scanned_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class MonitorBase(BaseModel):
    business_id: uuid.UUID
    competitor_id: Optional[uuid.UUID] = None
    url: str
    selector: Optional[str] = None
    cron: str = "0 */6 * * *"


class MonitorCreate(MonitorBase):
    pass


class Monitor(MonitorBase):
    id: uuid.UUID
    enabled: bool = True
    last_checked_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ChangeBase(BaseModel):
    monitor_id: uuid.UUID
    field: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    diff: str


class Change(ChangeBase):
    id: uuid.UUID
    detected_at: datetime
    ai_explained: bool = False

    model_config = ConfigDict(from_attributes=True)


class InsightBase(BaseModel):
    business_id: uuid.UUID
    change_id: Optional[uuid.UUID] = None
    title: str
    explanation: str
    category: str = "strategic_recommendation"
    severity: str = "low"
    actionable: bool = False
    confidence: float = 0.5
    evidence_refs: Optional[dict] = None


class Insight(InsightBase):
    id: uuid.UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ScanRun(BaseModel):
    business_id: uuid.UUID
    monitor_ids: Optional[list[uuid.UUID]] = None


class ScanResult(BaseModel):
    scans_run: int
    changes_detected: int
    changes: list[Change]


class TelegramTest(BaseModel):
    chat_id: str
    bot_token: str
    message: str = "Market Watch is connected!"


class ScanRunResponse(BaseModel):
    id: uuid.UUID
    business_id: uuid.UUID
    status: ScanStatus
    competitors_scanned: int
    pages_scraped: int
    products_extracted: int
    changes_detected: int
    error_message: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ProductSnapshot(BaseModel):
    id: uuid.UUID
    scan_run_id: uuid.UUID
    competitor_id: uuid.UUID
    product_name: Optional[str] = None
    product_url: Optional[str] = None
    price: Optional[str] = None
    currency: Optional[str] = None
    availability: str
    source_url: str
    collected_at: datetime
    is_demo_data: bool
    extraction_method: str

    model_config = ConfigDict(from_attributes=True)


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_email(value: str) -> str:
    normalized = value.strip().lower()
    if len(normalized) > 320 or not _EMAIL_RE.match(normalized):
        raise ValueError("Invalid email address")
    return normalized


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be empty")
        return v

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _validate_email(v)


class UserLogin(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _validate_email(v)


class UserOut(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
