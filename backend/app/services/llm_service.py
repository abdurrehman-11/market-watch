import logging
import json
from typing import Optional
from dataclasses import dataclass

from openai import AsyncOpenAI
from openai import APIError, RateLimitError, APITimeoutError, APIConnectionError

# Import google.genai at module level for patching in tests
try:
    from google import genai
    from google.genai import types
    GENAI_AVAILABLE = True
except ImportError:
    genai = None  # type: ignore
    types = None  # type: ignore
    GENAI_AVAILABLE = False

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class LLMResponse:
    content: str
    model: str
    usage: dict | None = None


class LLMError(Exception):
    def __init__(self, message: str, code: str = "llm_error", retryable: bool = False):
        super().__init__(message)
        self.message = message
        self.code = code
        self.retryable = retryable


class LLMService:
    def __init__(self):
        self.settings = get_settings()
        self.provider: str = self.settings.llm_provider
        self._openai_client: Optional[AsyncOpenAI] = None
        self._gemini_client = None
        self._initialize_clients()

    def _initialize_clients(self) -> None:
        if self.provider == "openai":
            self._init_openai()
        elif self.provider == "gemini":
            self._init_gemini()
        else:
            logger.warning(f"Unknown LLM provider: {self.provider}")

    def _init_openai(self) -> None:
        if not self.settings.openai_api_key:
            logger.warning("OpenAI API key not configured - AI features will be unavailable")
            self._openai_client = None
            return

        self._openai_client = AsyncOpenAI(
            api_key=self.settings.openai_api_key,
            base_url=self.settings.openai_base_url,
            timeout=30.0,
            max_retries=0,
        )

    def _init_gemini(self) -> None:
        if not GENAI_AVAILABLE:
            logger.warning("google-genai not installed - Gemini features will be unavailable")
            self._gemini_client = None
            return

        if not self.settings.gemini_api_key:
            logger.warning("Gemini API key not configured - AI features will be unavailable")
            self._gemini_client = None
            return

        try:
            self._gemini_client = genai.Client(api_key=self.settings.gemini_api_key)
            logger.info(f"Gemini initialized with model: {self.settings.gemini_model}")
        except Exception as e:
            logger.error(f"Failed to initialize Gemini: {e}")
            self._gemini_client = None

    def is_available(self) -> bool:
        if self.provider == "openai":
            return self._openai_client is not None
        elif self.provider == "gemini":
            return self._gemini_client is not None
        return False

    async def generate_insight(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.3,
        max_tokens: int = 1500,
    ) -> LLMResponse:
        if self.provider == "openai":
            return await self._generate_openai(prompt, system_prompt, temperature, max_tokens)
        elif self.provider == "gemini":
            return await self._generate_gemini(prompt, system_prompt, temperature, max_tokens)
        else:
            raise LLMError(
                f"Unsupported provider: {self.provider}",
                code="unsupported_provider",
                retryable=False,
            )

    async def _generate_openai(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.3,
        max_tokens: int = 1500,
    ) -> LLMResponse:
        if not self._openai_client:
            raise LLMError(
                "OpenAI client not initialized - API key missing",
                code="missing_api_key",
                retryable=False,
            )

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        try:
            response = await self._openai_client.chat.completions.create(
                model=self.settings.openai_model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                response_format={"type": "json_object"},
            )

            content = response.choices[0].message.content
            if not content:
                raise LLMError("Empty response from OpenAI", code="empty_response", retryable=True)

            return LLMResponse(
                content=content,
                model=response.model,
                usage={
                    "prompt_tokens": response.usage.prompt_tokens if response.usage else 0,
                    "completion_tokens": response.usage.completion_tokens if response.usage else 0,
                    "total_tokens": response.usage.total_tokens if response.usage else 0,
                } if response.usage else None,
            )

        except LLMError:
            raise
        except RateLimitError as e:
            logger.warning(f"OpenAI rate limit exceeded: {e}")
            raise LLMError("Rate limit exceeded", code="rate_limit", retryable=True)
        except APITimeoutError as e:
            logger.warning(f"OpenAI request timeout: {e}")
            raise LLMError("Request timeout", code="timeout", retryable=True)
        except APIConnectionError as e:
            logger.warning(f"OpenAI connection error: {e}")
            raise LLMError("Connection error", code="connection_error", retryable=True)
        except APIError as e:
            logger.error(f"OpenAI API error: {e}")
            raise LLMError(f"API error: {e.message}", code="api_error", retryable=False)
        except Exception as e:
            logger.exception(f"Unexpected error calling OpenAI: {e}")
            raise LLMError(f"Unexpected error: {str(e)}", code="unexpected_error", retryable=False)

    async def _generate_gemini(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.3,
        max_tokens: int = 1500,
    ) -> LLMResponse:
        if not self._gemini_client:
            raise LLMError(
                "Gemini client not initialized - API key missing or library not available",
                code="missing_api_key",
                retryable=False,
            )

        full_prompt = prompt
        if system_prompt:
            full_prompt = f"{system_prompt}\n\n{prompt}"

        try:
            config = types.GenerateContentConfig(
                temperature=temperature,
                max_output_tokens=max_tokens,
                response_mime_type="application/json",
            )

            response = await self._gemini_client.aio.models.generate_content(
                model=self.settings.gemini_model,
                contents=full_prompt,
                config=config,
            )

            content = response.text
            if not content:
                raise LLMError("Empty response from Gemini", code="empty_response", retryable=True)

            return LLMResponse(
                content=content,
                model=self.settings.gemini_model,
                usage={
                    "prompt_tokens": response.usage_metadata.prompt_token_count if response.usage_metadata else 0,
                    "completion_tokens": response.usage_metadata.candidates_token_count if response.usage_metadata else 0,
                    "total_tokens": response.usage_metadata.total_token_count if response.usage_metadata else 0,
                } if response.usage_metadata else None,
            )

        except LLMError:
            raise
        except Exception as e:
            error_str = str(e).lower()
            if "rate limit" in error_str or "quota" in error_str:
                logger.warning(f"Gemini rate limit exceeded: {e}")
                raise LLMError("Rate limit exceeded", code="rate_limit", retryable=True)
            elif "timeout" in error_str:
                logger.warning(f"Gemini request timeout: {e}")
                raise LLMError("Request timeout", code="timeout", retryable=True)
            elif "connection" in error_str or "network" in error_str:
                logger.warning(f"Gemini connection error: {e}")
                raise LLMError("Connection error", code="connection_error", retryable=True)
            else:
                logger.error(f"Gemini API error: {e}")
                raise LLMError(f"API error: {str(e)}", code="api_error", retryable=False)

    async def generate_structured_insight(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.3,
        max_tokens: int = 1500,
    ) -> dict:
        response = await self.generate_insight(prompt, system_prompt, temperature, max_tokens)
        try:
            return json.loads(response.content)
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse LLM JSON response: {e}")
            logger.error(f"Raw response: {response.content}")
            raise LLMError("Invalid JSON response from LLM", code="invalid_json", retryable=False)


# Singleton instance
_llm_service: LLMService | None = None


def get_llm_service() -> LLMService:
    global _llm_service
    if _llm_service is None:
        _llm_service = LLMService()
    return _llm_service