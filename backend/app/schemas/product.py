from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, Field, field_validator
from enum import Enum


class AvailabilityStatus(str, Enum):
    IN_STOCK = "in_stock"
    OUT_OF_STOCK = "out_of_stock"
    UNKNOWN = "unknown"


class Currency(str, Enum):
    USD = "USD"
    EUR = "EUR"
    GBP = "GBP"
    CAD = "CAD"
    AUD = "AUD"
    JPY = "JPY"
    CNY = "CNY"
    INR = "INR"
    BRL = "BRL"
    MXN = "MXN"
    UNKNOWN = "UNKNOWN"


class ProductObservation(BaseModel):
    product_name: Optional[str] = Field(default=None, description="Name of the product")
    product_url: Optional[str] = Field(default=None, description="URL of the product page")
    price: Optional[Decimal] = Field(default=None, description="Price as decimal")
    currency: Optional[Currency] = Field(default=Currency.UNKNOWN, description="Currency code")
    availability: AvailabilityStatus = Field(default=AvailabilityStatus.UNKNOWN, description="Stock status")
    source_url: str = Field(..., description="Source URL where data was extracted")
    collected_at: datetime = Field(default_factory=datetime.utcnow, description="Collection timestamp")
    is_demo_data: bool = Field(default=False, description="Whether this is demo/mock data")
    extraction_method: str = Field(default="llm", description="Method used: regex, llm, manual")

    @field_validator("price", mode="before")
    @classmethod
    def validate_price(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = v.replace(",", "").replace("$", "").replace("€", "").replace("£", "").strip()
            try:
                return Decimal(cleaned)
            except Exception:
                return None
        if isinstance(v, (int, float, Decimal)):
            return Decimal(str(v))
        return None

    @field_validator("currency", mode="before")
    @classmethod
    def validate_currency(cls, v):
        if v is None:
            return Currency.UNKNOWN
        if isinstance(v, str):
            v_upper = v.upper().strip()
            try:
                return Currency(v_upper)
            except ValueError:
                return Currency.UNKNOWN
        if isinstance(v, Currency):
            return v
        return Currency.UNKNOWN

    @field_validator("availability", mode="before")
    @classmethod
    def validate_availability(cls, v):
        if v is None:
            return AvailabilityStatus.UNKNOWN
        if isinstance(v, str):
            v_lower = v.lower().strip()
            if v_lower in ("in_stock", "in stock", "available", "instock", "yes"):
                return AvailabilityStatus.IN_STOCK
            if v_lower in ("out_of_stock", "out of stock", "unavailable", "outofstock", "no", "sold out"):
                return AvailabilityStatus.OUT_OF_STOCK
        if isinstance(v, AvailabilityStatus):
            return v
        return AvailabilityStatus.UNKNOWN


class ExtractionResult(BaseModel):
    observations: list[ProductObservation]
    raw_content: str
    source_url: str
    extraction_errors: list[str] = []


class ValidationResult(BaseModel):
    is_valid: bool
    errors: list[str]
    warnings: list[str]
    observation: Optional[ProductObservation] = None