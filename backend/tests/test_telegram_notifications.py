import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from app.services.telegram import TelegramService, TelegramResult


class TestTelegramService:
    @pytest.fixture
    def telegram_service(self):
        service = TelegramService()
        service.bot_token = "test_token"
        service.chat_id = "test_chat_id"
        return service

    @pytest.mark.asyncio
    async def test_is_configured_true(self, telegram_service):
        assert telegram_service.is_configured() is True

    @pytest.mark.asyncio
    async def test_is_configured_false_no_token(self):
        service = TelegramService()
        service.bot_token = None
        service.chat_id = "test_chat_id"
        assert service.is_configured() is False

    @pytest.mark.asyncio
    async def test_is_configured_false_no_chat_id(self):
        service = TelegramService()
        service.bot_token = "test_token"
        service.chat_id = None
        assert service.is_configured() is False

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_success(self, mock_client, telegram_service):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"ok": True, "result": {"message_id": 123}}
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

        result = await telegram_service.send_message("Test message")

        assert result.ok is True
        assert result.message_id == 123
        assert result.error is None

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_api_error(self, mock_client, telegram_service):
        mock_response = MagicMock()
        mock_response.status_code = 400
        mock_response.text = "Bad Request: chat not found"
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "chat not found" in result.error.lower()

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_rate_limit(self, mock_client, telegram_service):
        mock_response = MagicMock()
        mock_response.status_code = 429
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "rate limit" in result.error.lower()
        assert result.retryable is True

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_invalid_token(self, mock_client, telegram_service):
        mock_response = MagicMock()
        mock_response.status_code = 401
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "invalid" in result.error.lower()

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_bot_blocked(self, mock_client, telegram_service):
        mock_response = MagicMock()
        mock_response.status_code = 403
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "blocked" in result.error.lower()

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_timeout(self, mock_client, telegram_service):
        import httpx
        mock_client.return_value.__aenter__.return_value.post.side_effect = httpx.TimeoutException("Timeout")

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "timed out" in result.error.lower()
        assert result.retryable is True

    @pytest.mark.asyncio
    @patch("app.services.telegram.httpx.AsyncClient")
    async def test_send_message_network_error(self, mock_client, telegram_service):
        import httpx
        mock_client.return_value.__aenter__.return_value.post.side_effect = httpx.RequestError("Network error")

        result = await telegram_service.send_message("Test message")

        assert result.ok is False
        assert "request failed" in result.error.lower()
        assert result.retryable is True

    @pytest.mark.asyncio
    async def test_send_message_not_configured(self):
        service = TelegramService()
        service.bot_token = None
        service.chat_id = None

        result = await service.send_message("Test message")

        assert result.ok is False
        assert "not configured" in result.error.lower()

    def test_format_scan_complete(self, telegram_service):
        text = telegram_service.format_scan_complete(
            business_name="Test Business",
            competitors_scanned=2,
            pages_scraped=5,
            products_extracted=10,
            changes_detected=3,
        )
        assert "Test Business" in text
        assert "2" in text
        assert "5" in text
        assert "10" in text
        assert "3" in text

    def test_format_price_change(self, telegram_service):
        text = telegram_service.format_price_change(
            business_name="Test Business",
            competitor_name="Competitor",
            product_name="Product",
            old_price="100",
            new_price="120",
            currency="USD",
            change_type="increase",
            source_url="https://example.com",
        )
        assert "Test Business" in text
        assert "Competitor" in text
        assert "Product" in text
        assert "100" in text
        assert "120" in text
        assert "USD" in text
        assert "increase" in text.lower()
        assert "https://example.com" in text

    def test_format_availability_change(self, telegram_service):
        text = telegram_service.format_availability_change(
            business_name="Test Business",
            competitor_name="Competitor",
            product_name="Product",
            old_availability="in_stock",
            new_availability="out_of_stock",
            source_url="https://example.com",
        )
        assert "Test Business" in text
        assert "Competitor" in text
        assert "Product" in text
        assert "in_stock" in text
        assert "out_of_stock" in text
        assert "https://example.com" in text

    def test_format_new_insight(self, telegram_service):
        text = telegram_service.format_new_insight(
            business_name="Test Business",
            insight_title="Price Drop Alert",
            insight_summary="Competitor reduced prices by 20%",
            severity="high",
            source_url="https://example.com",
        )
        assert "Test Business" in text
        assert "Price Drop Alert" in text
        assert "Competitor reduced prices by 20%" in text
        assert "high" in text.lower()
        assert "https://example.com" in text


class TestNotificationPreferences:
    @pytest.mark.asyncio
    async def test_get_notification_preferences_defaults(self, session):
        """Test default preferences when none exist."""
        from app.db.session import get_session
        from app.main import app

        # Override the session dependency
        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # No business exists yet
            response = await client.get("/api/v1/settings/notifications")
            assert response.status_code == 200
            data = response.json()
            assert data["telegram_enabled"] is False
            assert data["notify_scan_complete"] is True
            assert data["notify_price_increase"] is True
            assert data["notify_price_decrease"] is True
            assert data["notify_availability_change"] is True
            assert data["notify_new_insight"] is True

        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_get_notification_preferences_with_business(self, session, current_user):
        """Test preferences with existing business but no prefs."""
        from app.db.session import get_session
        from app.main import app
        from app.models.base import Business

        business = Business(name="Test Business", owner_id=current_user.id)
        session.add(business)
        await session.commit()

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/settings/notifications")
            assert response.status_code == 200
            data = response.json()
            assert data["telegram_enabled"] is False
            assert data["notify_scan_complete"] is True

        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_update_notification_preferences(self, session, current_user):
        """Test updating notification preferences."""
        from app.db.session import get_session
        from app.main import app
        from app.models.base import Business

        business = Business(name="Test Business", owner_id=current_user.id)
        session.add(business)
        await session.commit()

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # Update preferences
            response = await client.patch("/api/v1/settings/notifications", json={
                "telegram_enabled": True,
                "notify_scan_complete": False,
                "notify_price_increase": False,
            })
            assert response.status_code == 200
            data = response.json()
            assert data["telegram_enabled"] is True
            assert data["notify_scan_complete"] is False
            assert data["notify_price_increase"] is False
            # Unchanged values should remain default
            assert data["notify_price_decrease"] is True
            assert data["notify_availability_change"] is True
            assert data["notify_new_insight"] is True

            # Verify persistence
            response2 = await client.get("/api/v1/settings/notifications")
            assert response2.status_code == 200
            data2 = response2.json()
            assert data2["telegram_enabled"] is True
            assert data2["notify_scan_complete"] is False

        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_update_notification_preferences_no_business(self, session):
        """Test updating preferences when no business exists."""
        from app.db.session import get_session
        from app.main import app

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.patch("/api/v1/settings/notifications", json={
                "telegram_enabled": True,
            })
            assert response.status_code == 404

        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_get_telegram_status(self, session):
        """Test Telegram status endpoint."""
        from app.db.session import get_session
        from app.main import app

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/settings/telegram/status")
            assert response.status_code == 200
            data = response.json()
            assert "configured" in data
            assert "bot_token_set" in data
            assert "chat_id_set" in data

        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_send_test_telegram_configured(self, session):
        """Test sending test telegram when configured."""
        from app.db.session import get_session
        from app.main import app
        import app.services.telegram as telegram_module

        mock_service = AsyncMock()
        mock_service.send_test_message.return_value = TelegramResult(ok=True, message_id=123)
        # Replace the singleton
        telegram_module._telegram_service = mock_service

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/v1/settings/telegram/test")
            assert response.status_code == 200
            data = response.json()
            assert data["ok"] is True
            assert data["message_id"] == 123

        # Restore
        telegram_module._telegram_service = None
        app.dependency_overrides.clear()

    @pytest.mark.asyncio
    async def test_send_test_telegram_not_configured(self, session):
        """Test sending test telegram when not configured."""
        from app.db.session import get_session
        from app.main import app
        import app.services.telegram as telegram_module

        mock_service = AsyncMock()
        mock_service.send_test_message.return_value = TelegramResult(ok=False, error="Telegram not configured")
        # Replace the singleton
        telegram_module._telegram_service = mock_service

        def override_get_session():
            yield session
        app.dependency_overrides[get_session] = override_get_session

        from httpx import AsyncClient, ASGITransport
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/v1/settings/telegram/test")
            assert response.status_code == 200
            data = response.json()
            assert data["ok"] is False
            assert data["error"] == "Telegram not configured"

        # Restore
        telegram_module._telegram_service = None
        app.dependency_overrides.clear()