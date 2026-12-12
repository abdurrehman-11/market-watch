import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.asyncio
async def test_list_competitors_empty():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/competitors")
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_create_competitor():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # First create a business
        create_biz = await client.post("/api/v1/businesses", json={
            "name": "Test Business",
            "website": "https://test.com",
        })
        assert create_biz.status_code == 201
        business_id = create_biz.json()["id"]
        
        # Create a competitor
        response = await client.post("/api/v1/competitors", json={
            "business_id": business_id,
            "name": "Test Competitor",
            "website": "https://competitor.com",
        })
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Test Competitor"
        assert data["website"] == "https://competitor.com"
        assert data["business_id"] == business_id
        assert "id" in data
        assert "discovered_at" in data


@pytest.mark.asyncio
async def test_create_competitor_duplicate_url():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # First create a business
        create_biz = await client.post("/api/v1/businesses", json={
            "name": "Test Business",
            "website": "https://test.com",
        })
        assert create_biz.status_code == 201
        business_id = create_biz.json()["id"]
        
        # Create first competitor
        response1 = await client.post("/api/v1/competitors", json={
            "business_id": business_id,
            "name": "Competitor 1",
            "website": "https://competitor.com",
        })
        assert response1.status_code == 201
        
        # Try to create duplicate
        response2 = await client.post("/api/v1/competitors", json={
            "business_id": business_id,
            "name": "Competitor 2",
            "website": "https://competitor.com",
        })
        assert response2.status_code == 409
        assert "already exists" in response2.json()["detail"].lower()


@pytest.mark.asyncio
async def test_create_competitor_invalid_business():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        import uuid
        fake_id = str(uuid.uuid4())
        response = await client.post("/api/v1/competitors", json={
            "business_id": fake_id,
            "name": "Test Competitor",
            "website": "https://competitor.com",
        })
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_list_competitors_for_business():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create a business
        create_biz = await client.post("/api/v1/businesses", json={
            "name": "Test Business",
            "website": "https://test.com",
        })
        assert create_biz.status_code == 201
        business_id = create_biz.json()["id"]
        
        # Create multiple competitors
        await client.post("/api/v1/competitors", json={
            "business_id": business_id,
            "name": "Competitor A",
            "website": "https://competitor-a.com",
        })
        await client.post("/api/v1/competitors", json={
            "business_id": business_id,
            "name": "Competitor B",
            "website": "https://competitor-b.com",
        })
        
        # List competitors
        response = await client.get(f"/api/v1/competitors?business_id={business_id}")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        # Both competitors should be returned
        names = {c["name"] for c in data}
        assert names == {"Competitor A", "Competitor B"}