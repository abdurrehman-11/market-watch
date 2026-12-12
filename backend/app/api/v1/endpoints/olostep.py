from fastapi import APIRouter, HTTPException

from app.schemas.olostep import SearchRequest, MapRequest, ScrapeRequest, ErrorResponse
from app.services.olostep import map_website, scrape_page, OlostepError

router = APIRouter(prefix="/olostep", tags=["olostep"])


@router.post("/search")
async def search(request: SearchRequest):
    from app.services.olostep import search_competitors
    try:
        result = await search_competitors(
            query=request.query,
            limit=request.limit,
            include_domains=request.include_domains,
            exclude_domains=request.exclude_domains,
            fast_mode=request.fast_mode,
        )
        return result
    except OlostepError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail=ErrorResponse(error=e.message, code=e.code, status_code=e.status_code).model_dump(),
        )


@router.post("/map")
async def map_site(request: MapRequest):
    try:
        result = await map_website(
            url=str(request.url),
            search_query=request.search_query,
            top_n=request.top_n,
            include_subdomain=request.include_subdomain,
            include_urls=request.include_urls,
            exclude_urls=request.exclude_urls,
            cursor=request.cursor,
        )
        return result
    except OlostepError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail=ErrorResponse(error=e.message, code=e.code, status_code=e.status_code).model_dump(),
        )


@router.post("/scrape")
async def scrape(request: ScrapeRequest):
    try:
        result = await scrape_page(
            url_to_scrape=str(request.url_to_scrape),
            formats=request.formats,
            wait_before_scraping=request.wait_before_scraping,
            remove_css_selectors=request.remove_css_selectors,
            actions=request.actions,
            country=request.country,
            transformer=request.transformer,
            remove_images=request.remove_images,
            remove_class_names=request.remove_class_names,
            parser_id=request.parser_id,
            llm_extract_schema=request.llm_extract_schema,
            links_on_page_query=request.links_on_page_query,
            include_links=request.include_links,
            exclude_links=request.exclude_links,
            screen_type=request.screen_type,
            screenshot_full_page=request.screenshot_full_page,
            storage_expires_in=request.storage_expires_in,
        )
        return result
    except OlostepError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail=ErrorResponse(error=e.message, code=e.code, status_code=e.status_code).model_dump(),
        )