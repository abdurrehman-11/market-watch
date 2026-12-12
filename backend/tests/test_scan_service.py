import pytest_asyncio
import pytest
from uuid import uuid4
from datetime import datetime
from unittest.mock import MagicMock, patch

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import (
    Business,
    Competitor,
    ScanRun,
    ProductSnapshot,
    ScanStatus,
)
from app.services.scan import ScanService


class MockOlostepMapResponse:
    def __init__(self, urls):
        self.urls = urls
        self.urls_count = len(urls)


class MockOlostepScrapeResponse:
    def __init__(self, markdown_content, html_content, url_to_scrape):
        self.result = MagicMock()
        self.result.markdown_content = markdown_content
        self.result.html_content = html_content
        self.result.text_content = None
        self.url_to_scrape = url_to_scrape


@pytest_asyncio.fixture
async def test_business(session: AsyncSession) -> Business:
    business = Business(name="Test Business", website="https://test.com")
    session.add(business)
    await session.commit()
    await session.refresh(business)
    return business


@pytest_asyncio.fixture
async def test_competitor(session: AsyncSession, test_business: Business) -> Competitor:
    competitor = Competitor(
        business_id=test_business.id,
        name="Test Competitor",
        website="https://competitor.com",
    )
    session.add(competitor)
    await session.commit()
    await session.refresh(competitor)
    return competitor


@pytest_asyncio.fixture
async def test_scan_run(session: AsyncSession, test_business: Business) -> ScanRun:
    scan_run = ScanRun(
        business_id=test_business.id,
        status=ScanStatus.RUNNING,
    )
    session.add(scan_run)
    await session.commit()
    await session.refresh(scan_run)
    return scan_run


@pytest_asyncio.fixture
async def scan_service(session: AsyncSession) -> ScanService:
    return ScanService(session)


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_creates_snapshots(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
        "https://competitor.com/product/2",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$99.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>$99.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.status == ScanStatus.COMPLETED
    assert scan_run.competitors_scanned == 1
    assert scan_run.pages_scraped >= 1
    assert scan_run.products_extracted >= 1

    from sqlalchemy import select
    stmt = select(ProductSnapshot).where(ProductSnapshot.scan_run_id == scan_run.id)
    result = await scan_service.session.execute(stmt)
    snapshots = list(result.scalars().all())
    assert len(snapshots) >= 1


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_detects_price_increase(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    previous = ProductSnapshot(
        scan_run_id=uuid4(),
        competitor_id=test_competitor.id,
        product_name="Test Product",
        product_url="https://competitor.com/product/1",
        price="99.99",
        currency="USD",
        availability="in_stock",
        source_url="https://competitor.com/product/1",
        collected_at=datetime.utcnow(),
        is_demo_data=False,
        extraction_method="regex",
    )
    scan_service.session.add(previous)
    await scan_service.session.commit()

    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$129.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>$129.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.changes_detected >= 1


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_detects_price_decrease(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    previous = ProductSnapshot(
        scan_run_id=uuid4(),
        competitor_id=test_competitor.id,
        product_name="Test Product",
        product_url="https://competitor.com/product/1",
        price="129.99",
        currency="USD",
        availability="in_stock",
        source_url="https://competitor.com/product/1",
        collected_at=datetime.utcnow(),
        is_demo_data=False,
        extraction_method="regex",
    )
    scan_service.session.add(previous)
    await scan_service.session.commit()

    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$99.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>$99.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.changes_detected >= 1


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_detects_availability_transition(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    previous = ProductSnapshot(
        scan_run_id=uuid4(),
        competitor_id=test_competitor.id,
        product_name="Test Product",
        product_url="https://competitor.com/product/1",
        price="99.99",
        currency="USD",
        availability="in_stock",
        source_url="https://competitor.com/product/1",
        collected_at=datetime.utcnow(),
        is_demo_data=False,
        extraction_method="regex",
    )
    scan_service.session.add(previous)
    await scan_service.session.commit()

    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$99.99\n\nOut of Stock",
        html_content="<html><body><h1>Test Product</h1><p>$99.99</p><p>Out of Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.changes_detected >= 1


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_different_currency_not_compared(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    previous = ProductSnapshot(
        scan_run_id=uuid4(),
        competitor_id=test_competitor.id,
        product_name="Test Product",
        product_url="https://competitor.com/product/1",
        price="99.99",
        currency="USD",
        availability="in_stock",
        source_url="https://competitor.com/product/1",
        collected_at=datetime.utcnow(),
        is_demo_data=False,
        extraction_method="regex",
    )
    scan_service.session.add(previous)
    await scan_service.session.commit()

    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n€89.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>€89.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.changes_detected == 0


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_respects_scrape_limit(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    urls = [f"https://competitor.com/product/{i}" for i in range(15)]
    mock_map.return_value = MockOlostepMapResponse(urls)
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$99.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>$99.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.pages_scraped <= 10


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_prevents_duplicate_urls(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
        "https://competitor.com/product/1",
        "https://competitor.com/product/2",
    ])
    
    mock_scrape.return_value = MockOlostepScrapeResponse(
        markdown_content="# Test Product\n\n$99.99\n\nIn Stock",
        html_content="<html><body><h1>Test Product</h1><p>$99.99</p><p>In Stock</p></body></html>",
        url_to_scrape="https://competitor.com/product/1",
    )

    _scan_run = await scan_service.run_scan(test_business.id)

    assert mock_scrape.call_count == 2


@pytest.mark.asyncio
@patch("app.services.scan.map_website")
@patch("app.services.scan.scrape_page")
async def test_run_scan_continues_on_scrape_failure(
    mock_scrape, mock_map, scan_service, test_business, test_competitor
):
    mock_map.return_value = MockOlostepMapResponse([
        "https://competitor.com/product/1",
        "https://competitor.com/product/2",
    ])
    
    from app.services.olostep import OlostepError
    
    async def mock_scrape_side_effect(url_to_scrape, **kwargs):
        if "product/1" in url_to_scrape:
            raise OlostepError(500, "Server error", "server_error")
        return MockOlostepScrapeResponse(
            markdown_content="# Test Product 2\n\n$99.99\n\nIn Stock",
            html_content="<html><body><h1>Test Product 2</h1><p>$99.99</p><p>In Stock</p></body></html>",
            url_to_scrape=url_to_scrape,
        )
    
    mock_scrape.side_effect = mock_scrape_side_effect

    scan_run = await scan_service.run_scan(test_business.id)

    assert scan_run.status == ScanStatus.COMPLETED
    assert scan_run.pages_scraped == 1


@pytest.mark.asyncio
async def test_run_scan_no_competitors(scan_service, test_business):
    scan_run = await scan_service.run_scan(test_business.id)
    
    assert scan_run.status == ScanStatus.COMPLETED
    assert scan_run.competitors_scanned == 0
    assert scan_run.error_message == "No competitors to scan"