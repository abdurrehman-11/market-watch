import logging
import json
from typing import Optional
from uuid import UUID
from dataclasses import dataclass

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import (
    ProductSnapshot,
    Change,
    Insight,
    Competitor,
    Business,
    NotificationPreference,
)
from app.services.llm_service import get_llm_service, LLMError
from app.services.telegram import get_telegram_service

logger = logging.getLogger(__name__)


class InsightCategory(str):
    PRICE_INTELLIGENCE = "price_intelligence"
    AVAILABILITY_INTELLIGENCE = "availability_intelligence"
    COMPETITIVE_THREAT = "competitive_threat"
    COMPETITIVE_OPPORTUNITY = "competitive_opportunity"
    STRATEGIC_RECOMMENDATION = "strategic_recommendation"


class InsightSeverity(str):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


@dataclass
class ChangeContext:
    change: Change
    monitor_url: str
    competitor_name: str
    competitor_website: str
    product_name: str | None
    old_value: str | None
    new_value: str | None
    field: str


@dataclass
class InsightResult:
    title: str
    summary: str
    category: str
    severity: str
    business_impact: str
    recommended_action: str
    supporting_evidence: list[str]
    source_urls: list[str]
    confidence: float
    raw_explanation: str


class AIInsightService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.llm = get_llm_service()

    async def generate_insight_for_change(self, change: Change) -> Insight | None:
        if not self.llm.is_available():
            logger.info("LLM not available, skipping insight generation")
            return None

        context = await self._build_change_context(change)
        if not context:
            logger.warning(f"Could not build context for change {change.id}")
            return None

        try:
            insight_result = await self._generate_change_insight(context)
            
            insight = Insight(
                change_id=change.id,
                business_id=context.change.monitor.business_id if context.change.monitor else None,
                title=insight_result.title,
                explanation=insight_result.raw_explanation,
                category=insight_result.category,
                severity=insight_result.severity,
                actionable=bool(insight_result.recommended_action),
                confidence=insight_result.confidence,
                evidence_refs={
                    "supporting_evidence": insight_result.supporting_evidence,
                    "source_urls": insight_result.source_urls,
                    "summary": insight_result.summary,
                    "business_impact": insight_result.business_impact,
                    "recommended_action": insight_result.recommended_action,
                },
            )
            self.session.add(insight)
            change.ai_explained = True
            await self.session.flush()
            
            # Send notification for new insight (fire and forget)
            try:
                await self._send_insight_notification(insight, context)
            except Exception as e:
                logger.warning(f"Failed to send insight notification: {e}")
            
            return insight

        except LLMError as e:
            logger.warning(f"LLM error generating insight for change {change.id}: {e.message}")
            return None
        except Exception as e:
            logger.exception(f"Unexpected error generating insight for change {change.id}: {e}")
            return None

    async def generate_strategic_insights(self, business_id: UUID) -> list[Insight]:
        if not self.llm.is_available():
            logger.info("LLM not available, skipping strategic insight generation")
            return []

        insights = []
        
        try:
            competitor_snapshots = await self._get_recent_competitor_snapshots(business_id)
            if not competitor_snapshots:
                return insights

            insight_result = await self._generate_strategic_insight(business_id, competitor_snapshots)
            
            insight = Insight(
                business_id=business_id,
                change_id=None,
                title=insight_result.title,
                explanation=insight_result.raw_explanation,
                category=insight_result.category,
                severity=insight_result.severity,
                actionable=bool(insight_result.recommended_action),
                confidence=insight_result.confidence,
                evidence_refs={
                    "supporting_evidence": insight_result.supporting_evidence,
                    "source_urls": insight_result.source_urls,
                    "summary": insight_result.summary,
                    "business_impact": insight_result.business_impact,
                    "recommended_action": insight_result.recommended_action,
                },
            )
            self.session.add(insight)
            await self.session.flush()
            insights.append(insight)
            
            # Send notification for new strategic insight (fire and forget)
            try:
                await self._send_insight_notification(insight, None)
            except Exception as e:
                logger.warning(f"Failed to send strategic insight notification: {e}")

        except LLMError as e:
            logger.warning(f"LLM error generating strategic insight: {e.message}")
        except Exception as e:
            logger.exception(f"Unexpected error generating strategic insight: {e}")

        return insights

    async def _send_insight_notification(self, insight: Insight, context: Optional[ChangeContext]):
        """Send Telegram notification for new insight if enabled."""
        prefs_stmt = select(NotificationPreference).where(NotificationPreference.business_id == insight.business_id)
        prefs_result = await self.session.execute(prefs_stmt)
        prefs = prefs_result.scalar_one_or_none()
        
        if not prefs or not prefs.telegram_enabled or not prefs.notify_new_insight:
            return
        
        telegram = get_telegram_service()
        if not telegram.is_configured():
            return
        
        # Get business name
        business_stmt = select(Business).where(Business.id == insight.business_id)
        business_result = await self.session.execute(business_stmt)
        business = business_result.scalar_one_or_none()
        business_name = business.name if business else "Unknown Business"
        
        # Get source URL
        source_url = None
        if context and context.monitor_url:
            source_url = context.monitor_url
        elif insight.evidence_refs and insight.evidence_refs.get("source_urls"):
            urls = insight.evidence_refs.get("source_urls", [])
            if urls:
                source_url = urls[0]
        
        try:
            text = telegram.format_new_insight(
                business_name=business_name,
                insight_title=insight.title,
                insight_summary=insight.evidence_refs.get("summary", "") if insight.evidence_refs else "",
                severity=insight.severity,
                source_url=source_url,
            )
            await telegram.send_message(text)
        except Exception as e:
            logger.warning(f"Failed to send insight notification: {e}")

    async def _build_change_context(self, change: Change) -> Optional[ChangeContext]:
        from app.models.base import Monitor, ProductSnapshot
        
        stmt = select(Monitor, Competitor).join(
            Competitor, Monitor.competitor_id == Competitor.id, isouter=True
        ).where(Monitor.id == change.monitor_id)
        result = await self.session.execute(stmt)
        row = result.first()
        
        if not row:
            return None
            
        monitor, competitor = row
        product_name = None
        
        if change.field == "price" or change.field == "availability":
            stmt = select(ProductSnapshot).where(
                ProductSnapshot.competitor_id == competitor.id
            ).order_by(ProductSnapshot.collected_at.desc()).limit(1)
            result = await self.session.execute(stmt)
            snapshot = result.scalar_one_or_none()
            if snapshot:
                product_name = snapshot.product_name

        return ChangeContext(
            change=change,
            monitor_url=monitor.url,
            competitor_name=competitor.name if competitor else "Unknown",
            competitor_website=competitor.website if competitor else "Unknown",
            product_name=product_name,
            old_value=change.old_value,
            new_value=change.new_value,
            field=change.field,
        )

    async def _generate_change_insight(self, context: ChangeContext) -> InsightResult:
        system_prompt = self._get_change_system_prompt()
        user_prompt = self._build_change_prompt(context)
        
        result = await self.llm.generate_structured_insight(
            prompt=user_prompt,
            system_prompt=system_prompt,
            temperature=0.3,
            max_tokens=1500,
        )
        
        return self._parse_insight_result(result, context)

    async def _generate_strategic_insight(self, business_id: UUID, snapshots: list[ProductSnapshot]) -> InsightResult:
        system_prompt = self._get_strategic_system_prompt()
        user_prompt = self._build_strategic_prompt(business_id, snapshots)
        
        result = await self.llm.generate_structured_insight(
            prompt=user_prompt,
            system_prompt=system_prompt,
            temperature=0.4,
            max_tokens=2000,
        )
        
        return self._parse_insight_result(result)

    def _get_change_system_prompt(self) -> str:
        return """You are an AI business analyst for Market Watch, a competitor intelligence platform for small businesses.

Your role is to explain detected changes in competitor pricing and availability, and provide actionable recommendations.

RULES:
1. ONLY use facts provided in the prompt. Never invent prices, availability, or competitor actions.
2. Distinguish clearly between OBSERVED FACTS and POSSIBLE EXPLANATIONS.
3. Use "likely", "may indicate", "could suggest" for explanations - never state speculation as fact.
4. If evidence is insufficient, say so explicitly.
5. Return valid JSON only.

Response format (JSON):
{
  "title": "Brief descriptive title",
  "summary": "2-3 sentence summary of what changed and why it matters",
  "category": "price_intelligence|availability_intelligence|competitive_threat|competitive_opportunity|strategic_recommendation",
  "severity": "low|medium|high",
  "business_impact": "Specific impact on the tracked business",
  "recommended_action": "Concrete next step the business should consider",
  "supporting_evidence": ["Evidence item 1", "Evidence item 2"],
  "source_urls": ["URL1", "URL2"],
  "confidence": 0.85,
  "raw_explanation": "Full detailed explanation for storage"
}"""

    def _get_strategic_system_prompt(self) -> str:
        return """You are an AI business strategist for Market Watch.

Analyze competitor pricing and availability patterns over time to identify strategic opportunities and threats for a small business.

RULES:
1. ONLY use data provided. Never invent trends or competitor behavior.
2. Identify PATTERNS across multiple observations, not single data points.
3. Distinguish OBSERVED PATTERNS from SPECULATION.
4. If data is insufficient for a conclusion, state that clearly.
5. Return valid JSON only.

Response format (JSON):
{
  "title": "Strategic insight title",
  "summary": "2-3 sentence summary of pattern and strategic implication",
  "category": "strategic_recommendation|competitive_threat|competitive_opportunity|price_intelligence|availability_intelligence",
  "severity": "low|medium|high",
  "business_impact": "Specific impact on the tracked business",
  "recommended_action": "Concrete strategic next step",
  "supporting_evidence": ["Pattern 1", "Pattern 2"],
  "source_urls": ["URL1", "URL2"],
  "confidence": 0.75,
  "raw_explanation": "Full detailed strategic analysis"
}"""

    def _build_change_prompt(self, context: ChangeContext) -> str:
        field_desc = {
            "price": "price",
            "availability": "availability/stock status",
        }.get(context.field, context.field)

        old_val = context.old_value or "unknown"
        new_val = context.new_value or "unknown"
        
        product_info = f"Product: {context.product_name}" if context.product_name else "Product: Unknown"
        
        return f"""CHANGE DETECTED:
- Competitor: {context.competitor_name} ({context.competitor_website})
- Monitored URL: {context.monitor_url}
- {product_info}
- Field Changed: {field_desc}
- Previous Value: {old_val}
- New Value: {new_val}
- Detected At: {context.change.detected_at.isoformat() if context.change.detected_at else 'unknown'}

Provide an insight explaining what changed, why it may matter, and what the tracked business should consider doing. Use the exact JSON format specified."""

    def _build_strategic_prompt(self, business_id: UUID, snapshots: list[ProductSnapshot]) -> str:
        competitor_data = {}
        for snap in snapshots:
            if snap.competitor_id not in competitor_data:
                competitor_data[snap.competitor_id] = {
                    "name": snap.competitor.name if snap.competitor else "Unknown",
                    "products": [],
                }
            if snap.product_name and snap.price:
                competitor_data[snap.competitor_id]["products"].append({
                    "name": snap.product_name,
                    "price": snap.price,
                    "currency": snap.currency,
                    "availability": snap.availability,
                    "collected_at": snap.collected_at.isoformat() if snap.collected_at else None,
                    "source_url": snap.source_url,
                })

        competitors_summary = []
        for comp_id, data in competitor_data.items():
            product_count = len(data["products"])
            competitors_summary.append(
                f"- {data['name']}: {product_count} products tracked"
            )

        return f"""STRATEGIC ANALYSIS REQUEST:
Business ID: {business_id}
Competitors Tracked: {len(competitor_data)}
Total Product Observations: {len(snapshots)}

Competitor Summary:
{chr(10).join(competitors_summary)}

Analyze pricing patterns, availability trends, and competitive positioning. Identify any strategic opportunities or threats. Use the exact JSON format specified."""

    def _parse_insight_result(self, result: dict, context: ChangeContext | None = None) -> InsightResult:
        source_urls = result.get("source_urls", [])
        if context and context.monitor_url and context.monitor_url not in source_urls:
            source_urls.append(context.monitor_url)
        
        return InsightResult(
            title=result.get("title", "AI Insight"),
            summary=result.get("summary", ""),
            category=result.get("category", "strategic_recommendation"),
            severity=result.get("severity", "low"),
            business_impact=result.get("business_impact", ""),
            recommended_action=result.get("recommended_action", ""),
            supporting_evidence=result.get("supporting_evidence", []),
            source_urls=source_urls,
            confidence=float(result.get("confidence", 0.5)),
            raw_explanation=result.get("raw_explanation", json.dumps(result)),
        )

    async def _get_recent_competitor_snapshots(self, business_id: UUID, limit: int = 50) -> list[ProductSnapshot]:
        from app.models.base import ScanRun
        from datetime import datetime, timedelta
        
        cutoff = datetime.utcnow() - timedelta(days=30)
        
        stmt = select(ProductSnapshot).join(
            ScanRun, ProductSnapshot.scan_run_id == ScanRun.id
        ).join(
            Competitor, ProductSnapshot.competitor_id == Competitor.id
        ).where(
            and_(
                ScanRun.business_id == business_id,
                ScanRun.completed_at >= cutoff,
                ProductSnapshot.product_name.isnot(None),
                ProductSnapshot.price.isnot(None),
            )
        ).order_by(ProductSnapshot.collected_at.desc()).limit(limit)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())


async def generate_insight_for_change(session: AsyncSession, change: Change) -> Insight | None:
    service = AIInsightService(session)
    return await service.generate_insight_for_change(change)


async def generate_strategic_insights(session: AsyncSession, business_id: UUID) -> list[Insight]:
    service = AIInsightService(session)
    return await service.generate_strategic_insights(business_id)