import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from app.services.llm_service import LLMService, LLMResponse, LLMError, get_llm_service


class TestLLMService:
    """Tests for LLM service with both OpenAI and Gemini providers."""

    def setup_method(self):
        # Reset singleton
        import app.services.llm_service as llm_module
        llm_module._llm_service = None

    @patch('app.services.llm_service.get_settings')
    def test_openai_provider_initialized(self, mock_get_settings):
        """Test OpenAI provider initialization with API key."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_settings.openai_base_url = None
        mock_settings.openai_model = "gpt-4o-mini"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai:
            service = LLMService()
            assert service.provider == "openai"
            assert service._openai_client is not None
            mock_openai.assert_called_once_with(
                api_key="test-key",
                base_url=None,
                timeout=30.0,
                max_retries=0,
            )

    @patch('app.services.llm_service.get_settings')
    def test_openai_provider_missing_key(self, mock_get_settings):
        """Test OpenAI provider with missing API key."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = None
        mock_get_settings.return_value = mock_settings

        service = LLMService()
        assert service.provider == "openai"
        assert service._openai_client is None
        assert service.is_available() is False

    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    def test_gemini_provider_initialized(self, mock_genai, mock_get_settings):
        """Test Gemini provider initialization with API key."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_settings.gemini_model = "gemini-3.8-flash"
        mock_get_settings.return_value = mock_settings

        mock_client = MagicMock()
        mock_genai.Client.return_value = mock_client

        service = LLMService()
        assert service.provider == "gemini"
        assert service._gemini_client is not None
        mock_genai.Client.assert_called_once_with(api_key="test-gemini-key")

    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', False)
    def test_gemini_provider_library_not_available(self, mock_get_settings):
        """Test Gemini provider when library not installed."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_get_settings.return_value = mock_settings

        service = LLMService()
        assert service.provider == "gemini"
        assert service._gemini_client is None
        assert service.is_available() is False

    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    def test_gemini_provider_missing_key(self, mock_genai, mock_get_settings):
        """Test Gemini provider with missing API key."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = None
        mock_get_settings.return_value = mock_settings

        service = LLMService()
        assert service.provider == "gemini"
        assert service._gemini_client is None
        assert service.is_available() is False

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_openai_generate_insight_success(self, mock_get_settings):
        """Test successful OpenAI insight generation."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_settings.openai_model = "gpt-4o-mini"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client

            mock_response = MagicMock()
            mock_response.choices = [MagicMock(message=MagicMock(content='{"title": "Test", "summary": "Test summary"}'))]
            mock_response.model = "gpt-4o-mini"
            mock_response.usage = MagicMock(prompt_tokens=100, completion_tokens=50, total_tokens=150)
            mock_client.chat.completions.create.return_value = mock_response

            service = LLMService()
            result = await service.generate_insight("test prompt")

            assert isinstance(result, LLMResponse)
            assert result.content == '{"title": "Test", "summary": "Test summary"}'
            assert result.model == "gpt-4o-mini"
            assert result.usage["total_tokens"] == 150

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_openai_generate_insight_rate_limit(self, mock_get_settings):
        """Test OpenAI rate limit error handling."""
        from openai import RateLimitError

        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client
            mock_client.chat.completions.create.side_effect = RateLimitError("Rate limited", response=MagicMock(), body={})

            service = LLMService()
            with pytest.raises(LLMError) as exc_info:
                await service.generate_insight("test prompt")

            assert exc_info.value.code == "rate_limit"
            assert exc_info.value.retryable is True

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_openai_generate_insight_timeout(self, mock_get_settings):
        """Test OpenAI timeout error handling."""
        from openai import APITimeoutError

        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client
            mock_client.chat.completions.create.side_effect = APITimeoutError("Timeout")

            service = LLMService()
            with pytest.raises(LLMError) as exc_info:
                await service.generate_insight("test prompt")

            assert exc_info.value.code == "timeout"
            assert exc_info.value.retryable is True

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    @patch('app.services.llm_service.types')
    async def test_gemini_generate_insight_success(self, mock_types, mock_genai, mock_get_settings):
        """Test successful Gemini insight generation."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_settings.gemini_model = "gemini-3.8-flash"
        mock_get_settings.return_value = mock_settings

        mock_client = AsyncMock()
        mock_genai.Client.return_value = mock_client

        mock_response = MagicMock()
        mock_response.text = '{"title": "Test", "summary": "Test summary"}'
        mock_response.usage_metadata = MagicMock(
            prompt_token_count=100,
            candidates_token_count=50,
            total_token_count=150
        )
        mock_client.aio.models.generate_content.return_value = mock_response

        service = LLMService()
        result = await service.generate_insight("test prompt")

        assert isinstance(result, LLMResponse)
        assert result.content == '{"title": "Test", "summary": "Test summary"}'
        assert result.model == "gemini-3.8-flash"
        assert result.usage["total_tokens"] == 150

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    @patch('app.services.llm_service.types')
    async def test_gemini_generate_insight_rate_limit(self, mock_types, mock_genai, mock_get_settings):
        """Test Gemini rate limit error handling."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_settings.gemini_model = "gemini-3.8-flash"
        mock_get_settings.return_value = mock_settings

        mock_client = AsyncMock()
        mock_genai.Client.return_value = mock_client
        mock_client.aio.models.generate_content.side_effect = Exception("Rate limit exceeded")

        service = LLMService()
        with pytest.raises(LLMError) as exc_info:
            await service.generate_insight("test prompt")

        assert exc_info.value.code == "rate_limit"
        assert exc_info.value.retryable is True

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_generate_structured_insight_success(self, mock_get_settings):
        """Test structured insight generation with JSON parsing."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client

            mock_response = MagicMock()
            mock_response.choices = [MagicMock(message=MagicMock(content='{"title": "Test", "confidence": 0.9}'))]
            mock_response.model = "gpt-4o-mini"
            mock_response.usage = None
            mock_client.chat.completions.create.return_value = mock_response

            service = LLMService()
            result = await service.generate_structured_insight("test prompt")

            assert isinstance(result, dict)
            assert result["title"] == "Test"
            assert result["confidence"] == 0.9

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_generate_structured_insight_invalid_json(self, mock_get_settings):
        """Test structured insight generation with invalid JSON."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client

            mock_response = MagicMock()
            mock_response.choices = [MagicMock(message=MagicMock(content='not valid json'))]
            mock_response.model = "gpt-4o-mini"
            mock_response.usage = None
            mock_client.chat.completions.create.return_value = mock_response

            service = LLMService()
            with pytest.raises(LLMError) as exc_info:
                await service.generate_structured_insight("test prompt")

            assert exc_info.value.code == "invalid_json"
            assert exc_info.value.retryable is False

    def test_get_llm_service_singleton(self):
        """Test that get_llm_service returns singleton."""
        import app.services.llm_service as llm_module
        llm_module._llm_service = None

        with patch('app.services.llm_service.get_settings') as mock_get_settings:
            mock_settings = MagicMock()
            mock_settings.llm_provider = "openai"
            mock_settings.openai_api_key = "test-key"
            mock_get_settings.return_value = mock_settings

            with patch('app.services.llm_service.AsyncOpenAI'):
                service1 = get_llm_service()
                service2 = get_llm_service()
                assert service1 is service2


class TestOpenAISpecific:
    """Additional OpenAI-specific tests."""

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    async def test_openai_empty_response(self, mock_get_settings):
        """Test OpenAI empty response handling."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "openai"
        mock_settings.openai_api_key = "test-key"
        mock_get_settings.return_value = mock_settings

        with patch('app.services.llm_service.AsyncOpenAI') as mock_openai_class:
            mock_client = AsyncMock()
            mock_openai_class.return_value = mock_client

            mock_response = MagicMock()
            mock_response.choices = [MagicMock(message=MagicMock(content=None))]
            mock_response.model = "gpt-4o-mini"
            mock_response.usage = None
            mock_client.chat.completions.create.return_value = mock_response

            service = LLMService()
            with pytest.raises(LLMError) as exc_info:
                await service.generate_insight("test prompt")

            assert exc_info.value.code == "empty_response"
            assert exc_info.value.retryable is True


class TestGeminiSpecific:
    """Additional Gemini-specific tests."""

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    @patch('app.services.llm_service.types')
    async def test_gemini_empty_response(self, mock_types, mock_genai, mock_get_settings):
        """Test Gemini empty response handling."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_settings.gemini_model = "gemini-3.8-flash"
        mock_get_settings.return_value = mock_settings

        mock_client = AsyncMock()
        mock_genai.Client.return_value = mock_client

        mock_response = MagicMock()
        mock_response.text = ""
        mock_response.usage_metadata = None
        mock_client.aio.models.generate_content.return_value = mock_response

        service = LLMService()
        with pytest.raises(LLMError) as exc_info:
            await service.generate_insight("test prompt")

        assert exc_info.value.code == "empty_response"
        assert exc_info.value.retryable is True

    @pytest.mark.asyncio
    @patch('app.services.llm_service.get_settings')
    @patch('app.services.llm_service.GENAI_AVAILABLE', True)
    @patch('app.services.llm_service.genai')
    @patch('app.services.llm_service.types')
    async def test_gemini_timeout_error(self, mock_types, mock_genai, mock_get_settings):
        """Test Gemini timeout error handling."""
        mock_settings = MagicMock()
        mock_settings.llm_provider = "gemini"
        mock_settings.gemini_api_key = "test-gemini-key"
        mock_settings.gemini_model = "gemini-3.8-flash"
        mock_get_settings.return_value = mock_settings

        mock_client = AsyncMock()
        mock_genai.Client.return_value = mock_client
        mock_client.aio.models.generate_content.side_effect = Exception("timeout occurred")

        service = LLMService()
        with pytest.raises(LLMError) as exc_info:
            await service.generate_insight("test prompt")

        assert exc_info.value.code == "timeout"
        assert exc_info.value.retryable is True