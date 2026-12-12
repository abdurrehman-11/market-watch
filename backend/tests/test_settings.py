import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.asyncio
async def test_get_integration_status():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/settings/integrations")
    assert response.status_code == 200
    data = response.json()
    assert "integrations" in data
    assert isinstance(data["integrations"], list)
    for integration in data["integrations"]:
        assert "name" in integration
        assert "configured" in integration
        assert "description" in integration
        assert isinstance(integration["configured"], bool)
        # Secrets should not be exposed
        assert "api_key" not in str(integration).lower()
        assert "secret" not in str(integration).lower()
        assert "token" not in str(integration).lower()


@pytest.mark.asyncio
async def test_get_scan_settings():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/settings/scan")
    assert response.status_code == 200
    data = response.json()
    assert data["max_competitors_per_run"] == 3
    assert data["max_pages_per_competitor"] == 10
    assert data["default_cron"] == "0 */6 * * *"


@pytest.mark.asyncio
async def test_get_profile_no_business():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/settings/profile")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] is None
    assert data["website"] is None
    assert data["industry"] is None
    assert data["location"] is None


@pytest.mark.asyncio
async def test_get_profile_existing_business():
    """Regression test: profile endpoint should return existing business data."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create a business first
        create_resp = await client.post("/api/v1/businesses", json={
            "name": "Existing Business",
            "website": "https://existing.com",
            "industry": "Retail",
            "location": "London"
        })
        assert create_resp.status_code == 201
        
        # Get profile - should return the business we just created
        profile_resp = await client.get("/api/v1/settings/profile")
        assert profile_resp.status_code == 200
        data = profile_resp.json()
        assert data["name"] == "Existing Business"
        assert data["website"] == "https://existing.com"
        assert data["industry"] == "Retail"
        assert data["location"] == "London"
        assert data["created_at"] is not None


@pytest.mark.asyncio
async def test_update_profile_creates_business():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # First create a business
        create_resp = await client.post("/api/v1/businesses", json={
            "name": "Test Business",
            "website": "https://test.com",
            "industry": "E-commerce",
            "location": "Test City"
        })
        assert create_resp.status_code == 201
        _ = create_resp.json()
        
        # Now update profile
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "name": "Updated Business",
            "industry": "SaaS"
        })
        assert update_resp.status_code == 200
        data = update_resp.json()
        assert data["name"] == "Updated Business"
        assert data["industry"] == "SaaS"
        assert data["website"] == "https://test.com"
        assert data["location"] == "Test City"


@pytest.mark.asyncio
async def test_update_profile_validation_empty_name():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create a business first
        create_resp = await client.post("/api/v1/businesses", json={
            "name": "Test Business",
        })
        assert create_resp.status_code == 201
        
        # Try to update with empty name
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "name": "   "
        })
        assert update_resp.status_code == 422
        assert "Name cannot be empty" in str(update_resp.json())


@pytest.mark.asyncio
async def test_update_profile_validation_name_too_long():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post("/api/v1/businesses", json={"name": "Test"})
        assert create_resp.status_code == 201
        
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "name": "x" * 201
        })
        assert update_resp.status_code == 422
        assert "200 characters" in str(update_resp.json())


@pytest.mark.asyncio
async def test_update_profile_validation_industry_too_long():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post("/api/v1/businesses", json={"name": "Test"})
        assert create_resp.status_code == 201
        
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "industry": "x" * 101
        })
        assert update_resp.status_code == 422
        assert "100 characters" in str(update_resp.json())


@pytest.mark.asyncio
async def test_update_profile_validation_location_too_long():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post("/api/v1/businesses", json={"name": "Test"})
        assert create_resp.status_code == 201
        
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "location": "x" * 201
        })
        assert update_resp.status_code == 422
        assert "200 characters" in str(update_resp.json())


@pytest.mark.asyncio
async def test_update_profile_validation_invalid_url():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post("/api/v1/businesses", json={"name": "Test"})
        assert create_resp.status_code == 201
        
        update_resp = await client.patch("/api/v1/settings/profile", json={
            "website": "not-a-url"
        })
        assert update_resp.status_code == 422


@pytest.mark.asyncio
async def test_export_data():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create a business first
        create_resp = await client.post("/api/v1/businesses", json={
            "name": "Export Test",
            "website": "https://export.com",
        })
        assert create_resp.status_code == 201
        
        # Export data
        export_resp = await client.get("/api/v1/settings/export")
        assert export_resp.status_code == 200
        data = export_resp.json()
        assert "business" in data
        assert "competitors" in data
        assert "monitors" in data
        assert "scans" in data
        assert "snapshots" in data
        assert "changes" in data
        assert "insights" in data
        assert "exported_at" in data
        assert data["business"]["name"] == "Export Test"


@pytest.mark.asyncio
async def test_delete_account_disabled_returns_501():
    """Account deletion requires authentication - not available in single-user MVP."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post("/api/v1/businesses", json={"name": "Delete Test"})
        assert create_resp.status_code == 201
        
        delete_resp = await client.request("DELETE", "/api/v1/settings/account?confirm=DELETE")
        assert delete_resp.status_code == 501
        assert "authentication" in delete_resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_business_delete_requires_explicit_id():
    """Business deletion requires explicit ID, not implicit first-business."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create two businesses
        create1 = await client.post("/api/v1/businesses", json={"name": "Business 1"})
        assert create1.status_code == 201
        business1_id = create1.json()["id"]
        
        create2 = await client.post("/api/v1/businesses", json={"name": "Business 2"})
        assert create2.status_code == 201
        business2_id = create2.json()["id"]
        
        # Delete specific business by ID
        delete_resp = await client.delete(f"/api/v1/businesses/{business1_id}")
        assert delete_resp.status_code == 204
        
        # Verify only that business was deleted
        list_resp = await client.get("/api/v1/businesses")
        businesses = list_resp.json()
        assert len(businesses) == 1
        assert businesses[0]["id"] == business2_id
        
        # Other business still exists
        get_resp = await client.get(f"/api/v1/businesses/{business2_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["name"] == "Business 2"


@pytest.mark.asyncio
async def test_settings_endpoints_no_secret_exposure():
    """Ensure no API keys or secrets are exposed in any settings endpoint."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Test integrations endpoint
        integrations_resp = await client.get("/api/v1/settings/integrations")
        assert integrations_resp.status_code == 200
        integrations_data = str(integrations_resp.json())
        assert "olostep_api_key" not in integrations_data.lower()
        assert "openai_api_key" not in integrations_data.lower()
        assert "telegram_bot_token" not in integrations_data.lower()
        assert "telegram_chat_id" not in integrations_data.lower()
        
        # Test scan settings
        scan_resp = await client.get("/api/v1/settings/scan")
        assert scan_resp.status_code == 200
        scan_data = str(scan_resp.json())
        assert "key" not in scan_data.lower()
        
        # Test profile
        profile_resp = await client.get("/api/v1/settings/profile")
        assert profile_resp.status_code == 200
        profile_data = str(profile_resp.json())
        assert "key" not in profile_data.lower()