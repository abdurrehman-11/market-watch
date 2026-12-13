import uuid
from enum import Enum as PyEnum

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, func, JSON, Index, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ScanStatus(str, PyEnum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    PARTIAL = "partial"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    # Always stored normalized (stripped + lowercased) by the API schemas.
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    businesses: Mapped[list["Business"]] = relationship(back_populates="owner")


def normalize_email(email: str) -> str:
    return email.strip().lower()


class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Nullable for migration compatibility: pre-auth rows have NULL and are
    # invisible to every user until backfilled to a specific account.
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    website: Mapped[str | None] = mapped_column(Text, nullable=True)
    industry: Mapped[str | None] = mapped_column(String(100), nullable=True)
    location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User | None"] = relationship(back_populates="businesses")
    competitors: Mapped[list["Competitor"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    monitors: Mapped[list["Monitor"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    scan_runs: Mapped[list["ScanRun"]] = relationship(back_populates="business", cascade="all, delete-orphan")


class Competitor(Base):
    __tablename__ = "competitors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    business_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    website: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(String(50), default="olostep_search")
    discovered_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_scanned_at: Mapped[object | None] = mapped_column(DateTime(timezone=True), nullable=True)

    business: Mapped["Business"] = relationship(back_populates="competitors")
    monitors: Mapped[list["Monitor"]] = relationship(back_populates="competitor", cascade="all, delete-orphan")
    snapshots: Mapped[list["ProductSnapshot"]] = relationship(back_populates="competitor", cascade="all, delete-orphan")


class Monitor(Base):
    __tablename__ = "monitors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    business_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"))
    competitor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("competitors.id", ondelete="SET NULL"), nullable=True)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    selector: Mapped[str | None] = mapped_column(Text, nullable=True)
    cron: Mapped[str] = mapped_column(String(50), default="0 */6 * * *")
    enabled: Mapped[bool] = mapped_column(default=True)
    last_checked_at: Mapped[object | None] = mapped_column(DateTime(timezone=True), nullable=True)

    business: Mapped["Business"] = relationship(back_populates="monitors")
    competitor: Mapped["Competitor | None"] = relationship(back_populates="monitors")
    changes: Mapped[list["Change"]] = relationship(back_populates="monitor", cascade="all, delete-orphan")


class ScanRun(Base):
    __tablename__ = "scan_runs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    business_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"))
    status: Mapped[ScanStatus] = mapped_column(Enum(ScanStatus), default=ScanStatus.PENDING)
    competitors_scanned: Mapped[int] = mapped_column(default=0)
    pages_scraped: Mapped[int] = mapped_column(default=0)
    products_extracted: Mapped[int] = mapped_column(default=0)
    changes_detected: Mapped[int] = mapped_column(default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    completed_at: Mapped[object | None] = mapped_column(DateTime(timezone=True), nullable=True)

    business: Mapped["Business"] = relationship(back_populates="scan_runs")
    snapshots: Mapped[list["ProductSnapshot"]] = relationship(back_populates="scan_run", cascade="all, delete-orphan")


class ProductSnapshot(Base):
    __tablename__ = "product_snapshots"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_run_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("scan_runs.id", ondelete="CASCADE"))
    competitor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("competitors.id", ondelete="CASCADE"))
    product_name: Mapped[str | None] = mapped_column(String(500), nullable=True)
    product_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    price: Mapped[str | None] = mapped_column(String(50), nullable=True)
    currency: Mapped[str | None] = mapped_column(String(10), nullable=True)
    availability: Mapped[str] = mapped_column(String(20), default="unknown")
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    collected_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    is_demo_data: Mapped[bool] = mapped_column(default=False)
    extraction_method: Mapped[str] = mapped_column(String(50), default="regex")
    raw_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    scan_run: Mapped["ScanRun"] = relationship(back_populates="snapshots")
    competitor: Mapped["Competitor"] = relationship(back_populates="snapshots")

    __table_args__ = (
        Index("ix_product_snapshots_competitor_collected", "competitor_id", "collected_at"),
        Index("ix_product_snapshots_product_url", "product_url"),
    )


class Change(Base):
    __tablename__ = "changes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    monitor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("monitors.id", ondelete="CASCADE"))
    field: Mapped[str] = mapped_column(String(100), nullable=False)
    old_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    new_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    diff: Mapped[str] = mapped_column(Text, nullable=False)
    detected_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ai_explained: Mapped[bool] = mapped_column(default=False)

    monitor: Mapped["Monitor"] = relationship(back_populates="changes")
    insight: Mapped["Insight | None"] = relationship(back_populates="change", uselist=False, cascade="all, delete-orphan")


class Insight(Base):
    __tablename__ = "insights"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    change_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("changes.id", ondelete="CASCADE"), nullable=True)
    business_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="strategic_recommendation")
    severity: Mapped[str] = mapped_column(String(20), default="low")
    actionable: Mapped[bool] = mapped_column(default=False)
    confidence: Mapped[float] = mapped_column(default=0.5)
    evidence_refs: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())

    change: Mapped["Change | None"] = relationship(back_populates="insight")
    business: Mapped["Business"] = relationship()


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    business_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"), unique=True)
    
    # Telegram settings
    telegram_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Event-based notification preferences
    notify_scan_complete: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_price_increase: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_price_decrease: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_availability_change: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_new_insight: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    business: Mapped["Business"] = relationship()