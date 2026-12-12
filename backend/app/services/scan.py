import logging
from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import (
    Competitor,
    Monitor,
    ScanRun,
    ProductSnapshot,
    ScanStatus,
    Change,
)
from app.services.olostep import map_website, scrape_page, OlostepError
from app.services.product_extraction import extract_product_from_scrape
from app.services.ai_insights import generate_insight_for_change

logger = logging.getLogger(__name__)


MAX_COMPETITORS_PER_RUN = 3
MAX_SCRAPES_PER_RUN = 10
PRODUCT_URL_PATTERNS = [
    "/product/",
    "/products/",
    "/item/",
    "/items/",
    "/shop/",
    "/store/",
    "/catalog/",
    "/p/",
    "/pd/",
]


class ScanService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def run_scan(self, business_id: UUID, monitor_ids: Optional[list[UUID]] = None) -> ScanRun:
        scan_run = ScanRun(
            business_id=business_id,
            status=ScanStatus.RUNNING,
        )
        self.session.add(scan_run)
        await self.session.flush()

        try:
            competitors = await self._get_competitors_to_scan(business_id, monitor_ids)
            if not competitors:
                scan_run.status = ScanStatus.COMPLETED
                scan_run.completed_at = datetime.utcnow()
                scan_run.error_message = "No competitors to scan"
                await self.session.commit()
                return scan_run

            scan_run.competitors_scanned = len(competitors)
            all_snapshots = []
            scraped_urls = set()
            scrape_count = 0

            for competitor in competitors:
                if scrape_count >= MAX_SCRAPES_PER_RUN:
                    break

                try:
                    product_urls = await self._discover_product_urls(competitor)
                    logger.info(f"Discovered {len(product_urls)} product URLs for {competitor.name}")

                    for url in product_urls:
                        if scrape_count >= MAX_SCRAPES_PER_RUN:
                            break
                        if url in scraped_urls:
                            continue
                        scraped_urls.add(url)

                        try:
                            scrape_response = await scrape_page(
                                url_to_scrape=url,
                                formats=["markdown", "html"],
                                timeout=30,
                            )
                            scrape_count += 1

                            extraction_result = extract_product_from_scrape(scrape_response)
                            
                            for obs in extraction_result.observations:
                                snapshot = self._create_snapshot(
                                    scan_run=scan_run,
                                    competitor=competitor,
                                    observation=obs,
                                )
                                all_snapshots.append(snapshot)
                                self.session.add(snapshot)

                            scan_run.products_extracted += len(extraction_result.observations)

                            if extraction_result.extraction_errors:
                                logger.warning(f"Extraction errors for {url}: {extraction_result.extraction_errors}")

                        except OlostepError as e:
                            logger.error(f"Scrape failed for {url}: {e.message}")
                            continue
                        except Exception as e:
                            logger.error(f"Unexpected error scraping {url}: {str(e)}")
                            continue

                    competitor.last_scanned_at = datetime.utcnow()

                except OlostepError as e:
                    logger.error(f"Map failed for {competitor.name}: {e.message}")
                    continue
                except Exception as e:
                    logger.error(f"Unexpected error mapping {competitor.name}: {str(e)}")
                    continue

            await self.session.flush()
            scan_run.pages_scraped = scrape_count

            changes_detected = await self._detect_and_record_changes(scan_run, all_snapshots)
            scan_run.changes_detected = changes_detected

            scan_run.status = ScanStatus.COMPLETED if changes_detected >= 0 else ScanStatus.PARTIAL
            scan_run.completed_at = datetime.utcnow()

            await self.session.commit()
            return scan_run

        except Exception as e:
            logger.exception(f"Scan run failed: {str(e)}")
            scan_run.status = ScanStatus.FAILED
            scan_run.error_message = str(e)
            scan_run.completed_at = datetime.utcnow()
            await self.session.commit()
            return scan_run

    async def _get_competitors_to_scan(
        self, 
        business_id: UUID, 
        monitor_ids: Optional[list[UUID]] = None
    ) -> list[Competitor]:
        if monitor_ids:
            stmt = select(Competitor).join(Monitor).where(
                Monitor.id.in_(monitor_ids),
                Monitor.business_id == business_id
            ).limit(MAX_COMPETITORS_PER_RUN)
        else:
            stmt = select(Competitor).where(
                Competitor.business_id == business_id
            ).limit(MAX_COMPETITORS_PER_RUN)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def _discover_product_urls(self, competitor: Competitor) -> list[str]:
        include_urls = [f"{pattern}**" for pattern in PRODUCT_URL_PATTERNS]
        
        map_response = await map_website(
            url=competitor.website,
            include_urls=include_urls,
            top_n=MAX_SCRAPES_PER_RUN,
        )
        return map_response.urls

    def _create_snapshot(
        self,
        scan_run: ScanRun,
        competitor: Competitor,
        observation,
    ) -> ProductSnapshot:
        return ProductSnapshot(
            scan_run_id=scan_run.id,
            competitor_id=competitor.id,
            product_name=observation.product_name,
            product_url=observation.product_url,
            price=str(observation.price) if observation.price else None,
            currency=observation.currency.value if observation.currency else None,
            availability=observation.availability.value,
            source_url=observation.source_url,
            collected_at=observation.collected_at,
            is_demo_data=observation.is_demo_data,
            extraction_method=observation.extraction_method,
            raw_data=None,
        )

    async def _detect_and_record_changes(self, scan_run: ScanRun, new_snapshots: list[ProductSnapshot]) -> int:
        changes_detected = 0
        created_changes = []

        for snapshot in new_snapshots:
            if not snapshot.product_name or not snapshot.price:
                continue

            stmt = select(ProductSnapshot).where(
                ProductSnapshot.competitor_id == snapshot.competitor_id,
                ProductSnapshot.product_name == snapshot.product_name,
                ProductSnapshot.id != snapshot.id,
            ).order_by(ProductSnapshot.collected_at.desc()).limit(1)

            result = await self.session.execute(stmt)
            previous = result.scalar_one_or_none()

            if not previous:
                logger.info(f"New product discovered: {snapshot.product_name}")
                changes_detected += 1
                continue

            if previous.currency and snapshot.currency and previous.currency != snapshot.currency:
                logger.warning(f"Currency mismatch for {snapshot.product_name}: {previous.currency} vs {snapshot.currency}")
                continue

            try:
                prev_price = Decimal(previous.price) if previous.price else None
                curr_price = Decimal(snapshot.price) if snapshot.price else None

                price_changed = False
                availability_changed = False
                field_changed = None
                old_value = None
                new_value = None
                diff_text = ""

                if prev_price and curr_price:
                    if curr_price > prev_price:
                        logger.info(f"Price increase: {snapshot.product_name} {prev_price} -> {curr_price}")
                        price_changed = True
                        field_changed = "price"
                        old_value = str(prev_price)
                        new_value = str(curr_price)
                        diff_text = f"Price increased from {prev_price} to {curr_price} {snapshot.currency or ''}"
                        changes_detected += 1
                    elif curr_price < prev_price:
                        logger.info(f"Price decrease: {snapshot.product_name} {prev_price} -> {curr_price}")
                        price_changed = True
                        field_changed = "price"
                        old_value = str(prev_price)
                        new_value = str(curr_price)
                        diff_text = f"Price decreased from {prev_price} to {curr_price} {snapshot.currency or ''}"
                        changes_detected += 1

                if previous.availability != snapshot.availability:
                    logger.info(f"Availability change: {snapshot.product_name} {previous.availability} -> {snapshot.availability}")
                    availability_changed = True
                    if not field_changed:
                        field_changed = "availability"
                        old_value = previous.availability
                        new_value = snapshot.availability
                    diff_text = f"Availability changed from {previous.availability} to {snapshot.availability}"
                    changes_detected += 1

                if price_changed or availability_changed:
                    # Find a monitor for this competitor to associate with the change
                    from app.models.base import Monitor
                    monitor_stmt = select(Monitor).where(
                        Monitor.competitor_id == snapshot.competitor_id,
                        Monitor.business_id == scan_run.business_id,
                    ).limit(1)
                    monitor_result = await self.session.execute(monitor_stmt)
                    monitor = monitor_result.scalar_one_or_none()

                    if monitor:
                        change = Change(
                            monitor_id=monitor.id,
                            field=field_changed,
                            old_value=old_value,
                            new_value=new_value,
                            diff=diff_text,
                        )
                        self.session.add(change)
                        await self.session.flush()
                        created_changes.append(change)

            except Exception as e:
                logger.error(f"Error comparing prices for {snapshot.product_name}: {str(e)}")

        # Generate AI insights for created changes
        for change in created_changes:
            try:
                await generate_insight_for_change(self.session, change)
            except Exception as e:
                logger.warning(f"Failed to generate insight for change {change.id}: {e}")

        return changes_detected


async def run_scan(session: AsyncSession, business_id: UUID, monitor_ids: Optional[list[UUID]] = None) -> ScanRun:
    service = ScanService(session)
    return await service.run_scan(business_id, monitor_ids)