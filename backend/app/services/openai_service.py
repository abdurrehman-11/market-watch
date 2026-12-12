import logging
import json
from typing import Optional
from dataclasses import dataclass

from openai import AsyncOpenAI
from openai import APIError, RateLimitError, APITimeoutError, APIConnectionError

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class OpenAIResponse:
    content: str
    model: str
    usage: dict | None = None


class OpenAIError(Exception):
    def __init__(self, message: str, code: str = "openai_error", retryable: bool = False):
        super().__init__(message)
        self.message = message
        self.code = code
        self.retryable = retryable


class OpenAIService:
    def __init__(self):
        self.settings = get_settings()
        self.client: Optional[AsyncOpenAI] = None
        self._initialize_client()

    def _initialize_client(self) -> None:
        if not self.settings.openai_api_key:
            logger.warning("OpenAI API key not configured - AI features will be unavailable")
            self.client = None
            return

        self.client = AsyncOpenAI(
            api_key=self.settings.openai_api_key,
            base_url=self.settings.openai_base_url,
            timeout=30.0,
            max_retries=0,  # We handle retries ourselves
        )

    def is_available(self) -> bool:
        return self.client is not None

    async def generate_insight(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.3,
        max_tokens: int = 1500,
    ) -> OpenAIResponse:
        if not self.client:
            raise OpenAIError(
                "OpenAI client not initialized - API key missing",
                code="missing_api_key",
                retryable=False,
            )

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        try:
            response = await self.client.chat.completions.create(
                model=self.settings.openai_model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                response_format={"type": "json_object"},
            )

            content = response.choices[0].message.content
            if not content:
                raise OpenAIError("Empty response from OpenAI", code="empty_response", retryable=True)

            return OpenAIResponse(
                content=content,
                model=response.model,
                usage={
                    "prompt_tokens": response.usage.prompt_tokens if response.usage else 0,
                    "completion_tokens": response.usage.completion_tokens if response.usage else 0,
                    "total_tokens": response.usage.total_tokens if response.usage else 0,
                } if response.usage else None,
            )

        except RateLimitError as e:
            logger.warning(f"OpenAI rate limit exceeded: {e}")
            raise OpenAIError("Rate limit exceeded", code="rate_limit", retryable=True)
        except APITimeoutError as e:
            logger.warning(f"OpenAI request timeout: {e}")
            raise OpenAIError("Request timeout", code="timeout", retryable=True)
        except APIConnectionError as e:
            logger.warning(f"OpenAI connection error: {e}")
            raise OpenAIError("Connection error", code="connection_error", retryable=True)
        except APIError as e:
            logger.error(f"OpenAI API error: {e}")
            raise OpenAIError(f"API error: {e.message}", code="api_error", retryable=False)
        except Exception as e:
            logger.exception(f"Unexpected error calling OpenAI: {e}")
            raise OpenAIError(f"Unexpected error: {str(e)}", code="unexpected_error", retryable=False)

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
            logger.error(f"Failed to parse OpenAI JSON response: {e}")
            logger.error(f"Raw response: {response.content}")
            raise OpenAIError("Invalid JSON response from OpenAI", code="invalid_json", retryable=False)


# Singleton instance
_openai_service: OpenAIService | None = None


def get_openai_service() -> OpenAIService:
    global _openai_service
    if _openai_service is None:
        _openai_service = OpenAIService()
    return _openai_service