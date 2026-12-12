import re
import json
import logging
from decimal import Decimal, InvalidOperation
from typing import Optional, List
from bs4 import BeautifulSoup

from app.schemas.product import (
    ProductObservation,
    ExtractionResult,
    ValidationResult,
    AvailabilityStatus,
    Currency,
)
from app.services.olostep import ScrapeResponse


logger = logging.getLogger(__name__)


class ProductExtractionError(Exception):
    def __init__(self, message: str, code: str = "extraction_error"):
        self.message = message
        self.code = code
        super().__init__(message)


PRICE_PATTERNS = [
    r'\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'USD\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*USD',
    r'€\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'EUR\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'£\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'GBP\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'CA\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'A\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'¥\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
    r'₹\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)',
]

CURRENCY_PATTERNS = {
    Currency.USD: [r'\$', r'USD', r'usd'],
    Currency.EUR: [r'€', r'EUR', r'eur'],
    Currency.GBP: [r'£', r'GBP', r'gbp'],
    Currency.CAD: [r'CA\$', r'CAD', r'cad'],
    Currency.AUD: [r'A\$', r'AUD', r'aud'],
    Currency.JPY: [r'¥', r'JPY', r'jpy'],
    Currency.CNY: [r'CNY', r'cny', r'CNY'],
    Currency.INR: [r'₹', r'INR', r'inr'],
    Currency.BRL: [r'R\$', r'BRL', r'brl'],
    Currency.MXN: [r'MXN', r'mxn', r'MXN'],
}

IN_STOCK_PATTERNS = [
    r'in stock',
    r'in-stock',
    r'available',
    r'add to cart',
    r'buy now',
    r'instock',
    r'ships within',
    r'usually ships',
    r'ready to ship',
    r'in stock:',
    r'availability: in',
    r'stock: in',
]

OUT_OF_STOCK_PATTERNS = [
    r'out of stock',
    r'out-of-stock',
    r'unavailable',
    r'sold out',
    r'out of stock:',
    r'currently unavailable',
    r'out of stock',
    r'outofstock',
    r'not available',
    r'out of stock',
    r'backorder',
    r'pre-order',
    r'preorder',
    r'notify me',
    r'coming soon',
]


def extract_price_from_text(text: str) -> Optional[Decimal]:
    for pattern in PRICE_PATTERNS:
        matches = re.findall(pattern, text, re.IGNORECASE)
        if matches:
            try:
                price_str = matches[0].replace(",", "")
                return Decimal(price_str)
            except (InvalidOperation, ValueError):
                continue
    return None


def extract_currency_from_text(text: str) -> Currency:
    for currency, patterns in CURRENCY_PATTERNS.items():
        for pattern in patterns:
            if re.search(pattern, text, re.IGNORECASE):
                return currency
    return Currency.UNKNOWN


def extract_availability_from_text(text: str) -> AvailabilityStatus:
    text_lower = text.lower()
    
    # Check out-of-stock patterns FIRST to avoid false positives
    # (e.g., "unavailable" contains "available")
    for pattern in OUT_OF_STOCK_PATTERNS:
        if re.search(pattern, text_lower):
            return AvailabilityStatus.OUT_OF_STOCK
    
    for pattern in IN_STOCK_PATTERNS:
        if re.search(pattern, text_lower):
            return AvailabilityStatus.IN_STOCK
    
    return AvailabilityStatus.UNKNOWN


def extract_product_name_from_html(html: str) -> Optional[str]:
    soup = BeautifulSoup(html, "html.parser")
    
    selectors = [
        "h1.product-title",
        "h1.product-name",
        "h1[itemprop='name']",
        ".product-title",
        ".product-name",
        "[data-testid='product-title']",
        "#productTitle",
        "h1.title",
    ]
    
    for selector in selectors:
        elem = soup.select_one(selector)
        if elem and elem.get_text(strip=True):
            return elem.get_text(strip=True)
    
    h1 = soup.find("h1")
    if h1 and h1.get_text(strip=True):
        return h1.get_text(strip=True)
    
    return None


def extract_json_ld_product(html: str) -> Optional[dict]:
    soup = BeautifulSoup(html, "html.parser")
    scripts = soup.find_all("script", type="application/ld+json")
    
    for script in scripts:
        try:
            data = json.loads(script.string or "{}")
            if isinstance(data, list):
                for item in data:
                    if item.get("@type") in ("Product", "Offer"):
                        return item
            elif data.get("@type") in ("Product", "Offer"):
                return data
        except json.JSONDecodeError:
            continue
    
    return None


def extract_from_json_ld(product_data: dict) -> dict:
    result = {}
    
    if product_data.get("@type") == "Product":
        result["name"] = product_data.get("name")
        
        offers = product_data.get("offers")
        if offers:
            if isinstance(offers, list):
                offers = offers[0] if offers else {}
            
            if isinstance(offers, dict):
                price = offers.get("price")
                if price:
                    try:
                        result["price"] = Decimal(str(price))
                    except (InvalidOperation, ValueError):
                        pass
                
                currency = offers.get("priceCurrency")
                if currency:
                    result["currency"] = currency.upper()
                
                availability = offers.get("availability", "")
                if "InStock" in availability:
                    result["availability"] = AvailabilityStatus.IN_STOCK
                elif "OutOfStock" in availability:
                    result["availability"] = AvailabilityStatus.OUT_OF_STOCK
    
    return result


def validate_observation(obs: ProductObservation) -> ValidationResult:
    errors = []
    warnings = []
    
    if obs.price is not None:
        if obs.price <= 0:
            errors.append("Price must be positive")
        if obs.price > Decimal("1000000"):
            warnings.append("Price seems implausibly high (> $1,000,000)")
    
    if obs.currency == Currency.UNKNOWN and obs.price is not None:
        warnings.append("Currency unknown but price present")
    
    if obs.availability == AvailabilityStatus.UNKNOWN:
        warnings.append("Availability could not be determined")
    
    if not obs.product_name:
        warnings.append("Product name not extracted")
    
    if not obs.product_url and obs.source_url:
        obs.product_url = obs.source_url
    
    is_valid = len(errors) == 0
    
    return ValidationResult(
        is_valid=is_valid,
        errors=errors,
        warnings=warnings,
        observation=obs if is_valid else None,
    )


def extract_product_from_scrape(scrape_response: ScrapeResponse) -> ExtractionResult:
    result = scrape_response.result
    source_url = scrape_response.url_to_scrape or ""
    
    raw_content = ""
    if result.markdown_content:
        raw_content = result.markdown_content
    elif result.html_content:
        raw_content = result.html_content
    elif result.text_content:
        raw_content = result.text_content
    
    observations = []
    extraction_errors = []
    
    try:
        if result.html_content:
            json_ld = extract_json_ld_product(result.html_content)
            if json_ld:
                extracted = extract_from_json_ld(json_ld)
                
                obs = ProductObservation(
                    product_name=extracted.get("name"),
                    product_url=source_url,
                    price=extracted.get("price"),
                    currency=extracted.get("currency", Currency.UNKNOWN),
                    availability=extracted.get("availability", AvailabilityStatus.UNKNOWN),
                    source_url=source_url,
                    extraction_method="json_ld",
                )
                
                validation = validate_observation(obs)
                if validation.is_valid:
                    observations.append(validation.observation)
                else:
                    extraction_errors.extend(validation.errors)
    except Exception as e:
        extraction_errors.append(f"JSON-LD extraction failed: {str(e)}")
    
    if not observations:
        try:
            price = extract_price_from_text(raw_content)
            currency = extract_currency_from_text(raw_content)
            availability = extract_availability_from_text(raw_content)
            product_name = None
            
            if result.html_content:
                product_name = extract_product_name_from_html(result.html_content)
            
            obs = ProductObservation(
                product_name=product_name,
                product_url=source_url,
                price=price,
                currency=currency,
                availability=availability,
                source_url=source_url,
                extraction_method="regex",
            )
            
            validation = validate_observation(obs)
            if validation.is_valid:
                observations.append(validation.observation)
            else:
                extraction_errors.extend(validation.errors)
        except Exception as e:
            extraction_errors.append(f"Regex extraction failed: {str(e)}")
    
    return ExtractionResult(
        observations=observations,
        raw_content=raw_content[:10000] if raw_content else "",
        source_url=source_url,
        extraction_errors=extraction_errors,
    )


async def extract_products_from_scrapes(scrape_responses: List[ScrapeResponse]) -> List[ExtractionResult]:
    results = []
    for scrape in scrape_responses:
        result = extract_product_from_scrape(scrape)
        results.append(result)
    return results