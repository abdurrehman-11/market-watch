from pydantic import BaseModel, HttpUrl
from typing import Optional


class SearchRequest(BaseModel):
    query: str
    limit: Optional[int] = 10
    include_domains: Optional[list[str]] = None
    exclude_domains: Optional[list[str]] = None
    fast_mode: bool = False


class MapRequest(BaseModel):
    url: HttpUrl
    search_query: Optional[str] = None
    top_n: Optional[int] = None
    include_subdomain: bool = True
    include_urls: Optional[list[str]] = None
    exclude_urls: Optional[list[str]] = None
    cursor: Optional[str] = None


class ScrapeRequest(BaseModel):
    url_to_scrape: HttpUrl
    formats: Optional[list[str]] = None
    wait_before_scraping: Optional[int] = None
    remove_css_selectors: str = "default"
    actions: Optional[list[dict]] = None
    country: Optional[str] = None
    transformer: Optional[str] = None
    remove_images: bool = False
    remove_class_names: Optional[list[str]] = None
    parser_id: Optional[str] = None
    llm_extract_schema: Optional[dict] = None
    links_on_page_query: Optional[str] = None
    include_links: Optional[list[str]] = None
    exclude_links: Optional[list[str]] = None
    screen_type: Optional[str] = None
    screenshot_full_page: bool = False
    storage_expires_in: Optional[str] = None


class ErrorResponse(BaseModel):
    error: str
    code: Optional[str] = None
    status_code: int