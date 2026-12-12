import httpx
from typing import Optional
from pydantic import BaseModel
from app.core.config import get_settings


class SearchLink(BaseModel):
    url: str
    title: Optional[str] = None
    description: Optional[str] = None
    markdown_content: Optional[str] = None
    html_content: Optional[str] = None


class SearchResult(BaseModel):
    json_content: Optional[str] = None
    json_hosted_url: Optional[str] = None
    links: list[SearchLink] = []
    size_exceeded: bool = False
    credits_consumed: int = 0


class SearchResponse(BaseModel):
    id: str
    object: str
    created: int
    metadata: dict = {}
    query: str
    credits_consumed: int
    result: SearchResult
    storage: Optional[dict] = None


class MapResponse(BaseModel):
    id: str
    urls_count: int
    urls: list[str]
    cursor: Optional[str] = None
    credits_consumed: Optional[int] = None
    cost_usd: Optional[float] = None
    storage: Optional[dict] = None


class ScrapePageMetadata(BaseModel):
    status_code: Optional[int] = None
    title: Optional[str] = None


class ScrapeResult(BaseModel):
    html_content: Optional[str] = None
    markdown_content: Optional[str] = None
    text_content: Optional[str] = None
    json_content: Optional[str] = None
    screenshot_hosted_url: Optional[str] = None
    html_hosted_url: Optional[str] = None
    markdown_hosted_url: Optional[str] = None
    text_hosted_url: Optional[str] = None
    links_on_page: list[str] = []
    page_metadata: ScrapePageMetadata = ScrapePageMetadata()


class ScrapeResponse(BaseModel):
    id: str
    object: str
    created: float
    metadata: dict = {}
    url_to_scrape: Optional[str] = None
    result: ScrapeResult
    credits_consumed: Optional[int] = None
    cost_usd: Optional[float] = None


class OlostepError(Exception):
    def __init__(self, status_code: int, message: str, code: Optional[str] = None):
        self.status_code = status_code
        self.message = message
        self.code = code
        super().__init__(f"Olostep API error ({status_code}): {message}")


class OlostepClient:
    def __init__(self):
        settings = get_settings()
        self.api_key = settings.olostep_api_key
        self.base_url = settings.olostep_base_url.rstrip("/")
        self.timeout = httpx.Timeout(120.0, connect=10.0)

        if not self.api_key:
            raise OlostepError(401, "Olostep API key not configured", "missing_api_key")

    def _get_headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    async def _request(
        self,
        method: str,
        path: str,
        json_data: Optional[dict] = None,
    ) -> dict:
        url = f"{self.base_url}{path}"
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                response = await client.request(
                    method=method,
                    url=url,
                    headers=self._get_headers(),
                    json=json_data,
                )
            except httpx.TimeoutException:
                raise OlostepError(504, "Request timed out", "timeout")
            except httpx.RequestError as e:
                raise OlostepError(502, f"Request failed: {str(e)}", "request_error")

        if response.status_code == 401:
            raise OlostepError(401, "Invalid API key", "invalid_api_key")
        elif response.status_code == 402:
            raise OlostepError(402, "Payment required - invalid or exhausted API key", "payment_required")
        elif response.status_code == 400:
            try:
                error_data = response.json()
                # Handle Olostep error format: {object: "error", code, title, detail, metadata}
                if error_data.get("object") == "error":
                    raise OlostepError(
                        400,
                        error_data.get("detail", error_data.get("title", "Bad request")),
                        error_data.get("code", "invalid_request"),
                    )
                # Handle alternative format with nested error object
                if "error" in error_data:
                    err = error_data["error"]
                    raise OlostepError(400, err.get("message", "Bad request"), err.get("code"))
            except OlostepError:
                raise
            except Exception:
                raise OlostepError(400, response.text or "Bad request")
        elif response.status_code == 500:
            raise OlostepError(500, "Internal server error", "server_error")
        elif response.status_code == 502:
            try:
                error_data = response.json()
                if error_data.get("object") == "error":
                    raise OlostepError(
                        502,
                        error_data.get("detail", error_data.get("title", "Bad gateway")),
                        error_data.get("code", "tls_error"),
                    )
                if "error" in error_data:
                    err = error_data["error"]
                    raise OlostepError(502, err.get("message", "Bad gateway"), err.get("code", "tls_error"))
            except OlostepError:
                raise
            except Exception:
                raise OlostepError(502, "Bad gateway")
        elif response.status_code == 503:
            raise OlostepError(503, "Service unavailable", "service_unavailable")
        elif response.status_code == 504:
            raise OlostepError(504, "Request timed out", "timeout")
        elif response.status_code >= 400:
            raise OlostepError(response.status_code, response.text or "HTTP error")

        data = response.json()

        # Check for error object in response body (some APIs return 200 with error object)
        if isinstance(data, dict) and data.get("object") == "error":
            raise OlostepError(
                400,
                data.get("detail", data.get("title", "API error")),
                data.get("code", "api_error"),
            )

        return data

    async def search_competitors(
        self,
        query: str,
        limit: int = 10,
        include_domains: Optional[list[str]] = None,
        exclude_domains: Optional[list[str]] = None,
        fast_mode: bool = False,
    ) -> SearchResponse:
        if not query or not query.strip():
            raise OlostepError(400, "Query cannot be empty", "validation_error")

        payload = {
            "query": query.strip(),
            "limit": max(1, min(limit, 25)),
        }

        if include_domains:
            payload["include_domains"] = include_domains
        if exclude_domains:
            payload["exclude_domains"] = exclude_domains
        if fast_mode:
            payload["fast_mode"] = True

        data = await self._request("POST", "/v1/searches", payload)
        return SearchResponse(**data)

    async def map_website(
        self,
        url: str,
        search_query: Optional[str] = None,
        top_n: Optional[int] = None,
        include_subdomain: bool = True,
        include_urls: Optional[list[str]] = None,
        exclude_urls: Optional[list[str]] = None,
        cursor: Optional[str] = None,
    ) -> MapResponse:
        if not url or not url.strip():
            raise OlostepError(400, "URL cannot be empty", "validation_error")

        payload = {
            "url": url.strip(),
            "include_subdomain": include_subdomain,
        }

        if search_query:
            payload["search_query"] = search_query
        if top_n is not None:
            payload["top_n"] = max(1, top_n)
        if include_urls:
            payload["include_urls"] = include_urls
        if exclude_urls:
            payload["exclude_urls"] = exclude_urls
        if cursor:
            payload["cursor"] = cursor

        data = await self._request("POST", "/v1/maps", payload)
        return MapResponse(**data)

    async def scrape_page(
        self,
        url_to_scrape: str,
        formats: Optional[list[str]] = None,
        wait_before_scraping: Optional[int] = None,
        remove_css_selectors: str = "default",
        actions: Optional[list[dict]] = None,
        country: Optional[str] = None,
        transformer: Optional[str] = None,
        remove_images: bool = False,
        remove_class_names: Optional[list[str]] = None,
        parser_id: Optional[str] = None,
        llm_extract_schema: Optional[dict] = None,
        links_on_page_query: Optional[str] = None,
        include_links: Optional[list[str]] = None,
        exclude_links: Optional[list[str]] = None,
        screen_type: Optional[str] = None,
        screenshot_full_page: bool = False,
        storage_expires_in: Optional[str] = None,
    ) -> ScrapeResponse:
        if not url_to_scrape or not url_to_scrape.strip():
            raise OlostepError(400, "URL cannot be empty", "validation_error")

        payload = {
            "url_to_scrape": url_to_scrape.strip(),
        }

        if formats:
            payload["formats"] = formats
        if wait_before_scraping is not None:
            payload["wait_before_scraping"] = wait_before_scraping
        if remove_css_selectors != "default":
            payload["remove_css_selectors"] = remove_css_selectors
        if actions:
            payload["actions"] = actions
        if country:
            payload["country"] = country
        if transformer:
            payload["transformer"] = transformer
        if remove_images:
            payload["remove_images"] = True
        if remove_class_names:
            payload["remove_class_names"] = remove_class_names
        if parser_id:
            payload["parser"] = {"id": parser_id}
        if llm_extract_schema:
            payload["llm_extract"] = {"schema": llm_extract_schema}
        if links_on_page_query or include_links or exclude_links:
            links_on_page = {}
            if links_on_page_query:
                links_on_page["query_to_order_links_by"] = links_on_page_query
            if include_links:
                links_on_page["include_links"] = include_links
            if exclude_links:
                links_on_page["exclude_links"] = exclude_links
            payload["links_on_page"] = links_on_page
        if screen_type or screenshot_full_page:
            screenshot = {}
            if screen_type:
                screenshot["screen_type"] = screen_type
            if screenshot_full_page:
                screenshot["full_page"] = True
            payload["screenshot"] = screenshot
        if storage_expires_in:
            payload["storage"] = {"expires_in": storage_expires_in}

        data = await self._request("POST", "/v1/scrapes", payload)
        return ScrapeResponse(**data)


_olostep_client: Optional[OlostepClient] = None


def get_olostep_client() -> OlostepClient:
    global _olostep_client
    if _olostep_client is None:
        _olostep_client = OlostepClient()
    return _olostep_client


async def search_competitors(
    query: str,
    limit: int = 10,
    include_domains: Optional[list[str]] = None,
    exclude_domains: Optional[list[str]] = None,
    fast_mode: bool = False,
) -> SearchResponse:
    client = get_olostep_client()
    return await client.search_competitors(
        query=query,
        limit=limit,
        include_domains=include_domains,
        exclude_domains=exclude_domains,
        fast_mode=fast_mode,
    )


async def map_website(
    url: str,
    search_query: Optional[str] = None,
    top_n: Optional[int] = None,
    include_subdomain: bool = True,
    include_urls: Optional[list[str]] = None,
    exclude_urls: Optional[list[str]] = None,
    cursor: Optional[str] = None,
) -> MapResponse:
    client = get_olostep_client()
    return await client.map_website(
        url=url,
        search_query=search_query,
        top_n=top_n,
        include_subdomain=include_subdomain,
        include_urls=include_urls,
        exclude_urls=exclude_urls,
        cursor=cursor,
    )


async def scrape_page(
    url_to_scrape: str,
    formats: Optional[list[str]] = None,
    wait_before_scraping: Optional[int] = None,
    remove_css_selectors: str = "default",
    actions: Optional[list[dict]] = None,
    country: Optional[str] = None,
    transformer: Optional[str] = None,
    remove_images: bool = False,
    remove_class_names: Optional[list[str]] = None,
    parser_id: Optional[str] = None,
    llm_extract_schema: Optional[dict] = None,
    links_on_page_query: Optional[str] = None,
    include_links: Optional[list[str]] = None,
    exclude_links: Optional[list[str]] = None,
    screen_type: Optional[str] = None,
    screenshot_full_page: bool = False,
    storage_expires_in: Optional[str] = None,
) -> ScrapeResponse:
    client = get_olostep_client()
    return await client.scrape_page(
        url_to_scrape=url_to_scrape,
        formats=formats,
        wait_before_scraping=wait_before_scraping,
        remove_css_selectors=remove_css_selectors,
        actions=actions,
        country=country,
        transformer=transformer,
        remove_images=remove_images,
        remove_class_names=remove_class_names,
        parser_id=parser_id,
        llm_extract_schema=llm_extract_schema,
        links_on_page_query=links_on_page_query,
        include_links=include_links,
        exclude_links=exclude_links,
        screen_type=screen_type,
        screenshot_full_page=screenshot_full_page,
        storage_expires_in=storage_expires_in,
    )