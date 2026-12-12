import json
import pytest
from pathlib import Path
from decimal import Decimal

from app.schemas.product import (
    ProductObservation,
    AvailabilityStatus,
    Currency,
)
from app.services.olostep import ScrapeResponse
from app.services.product_extraction import (
    extract_product_from_scrape,
    extract_price_from_text,
    extract_currency_from_text,
    extract_availability_from_text,
    validate_observation,
)


FIXTURES_DIR = Path(__file__).parent / "fixtures"


def load_fixture(filename: str) -> ScrapeResponse:
    with open(FIXTURES_DIR / filename, "r") as f:
        data = json.load(f)
    return ScrapeResponse(**data)


class TestPriceExtraction:
    def test_extract_usd_price(self):
        text = "Price: $149.99"
        price = extract_price_from_text(text)
        assert price == Decimal("149.99")
    
    def test_extract_eur_price(self):
        text = "Price: €299.00"
        price = extract_price_from_text(text)
        assert price == Decimal("299.00")
    
    def test_extract_gbp_price(self):
        text = "Price: £45.00"
        price = extract_price_from_text(text)
        assert price == Decimal("45.00")
    
    def test_extract_price_with_comma(self):
        text = "Price: $1,299.99"
        price = extract_price_from_text(text)
        assert price == Decimal("1299.99")
    
    def test_no_price_returns_none(self):
        text = "No price here"
        price = extract_price_from_text(text)
        assert price is None


class TestCurrencyExtraction:
    def test_extract_usd_currency(self):
        text = "Price: $149.99"
        currency = extract_currency_from_text(text)
        assert currency == Currency.USD
    
    def test_extract_eur_currency(self):
        text = "Price: €299.00"
        currency = extract_currency_from_text(text)
        assert currency == Currency.EUR
    
    def test_extract_gbp_currency(self):
        text = "Price: £45.00"
        currency = extract_currency_from_text(text)
        assert currency == Currency.GBP
    
    def test_unknown_currency(self):
        text = "Price: 100 credits"
        currency = extract_currency_from_text(text)
        assert currency == Currency.UNKNOWN


class TestAvailabilityExtraction:
    def test_in_stock_patterns(self):
        texts = [
            "In Stock",
            "in stock",
            "Available",
            "Add to Cart",
            "Buy Now",
            "Ships within 24 hours",
            "Ready to ship",
        ]
        for text in texts:
            availability = extract_availability_from_text(text)
            assert availability == AvailabilityStatus.IN_STOCK, f"Failed for: {text}"
    
    def test_out_of_stock_patterns(self):
        texts = [
            "Out of Stock",
            "out of stock",
            "Sold Out",
            "Unavailable",
            "Currently unavailable",
            "Backorder",
            "Pre-order",
            "Notify me when available",
        ]
        for text in texts:
            availability = extract_availability_from_text(text)
            assert availability == AvailabilityStatus.OUT_OF_STOCK, f"Failed for: {text}"
    
    def test_unknown_availability(self):
        text = "This product is great"
        availability = extract_availability_from_text(text)
        assert availability == AvailabilityStatus.UNKNOWN


class TestValidation:
    def test_valid_observation(self):
        obs = ProductObservation(
            product_name="Test Product",
            product_url="https://example.com/product",
            price=Decimal("99.99"),
            currency=Currency.USD,
            availability=AvailabilityStatus.IN_STOCK,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is True
        assert len(result.errors) == 0
    
    def test_invalid_negative_price(self):
        obs = ProductObservation(
            product_name="Test Product",
            product_url="https://example.com/product",
            price=Decimal("-10.00"),
            currency=Currency.USD,
            availability=AvailabilityStatus.IN_STOCK,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is False
        assert any("positive" in e.lower() for e in result.errors)
    
    def test_warning_for_unknown_currency_with_price(self):
        obs = ProductObservation(
            product_name="Test Product",
            product_url="https://example.com/product",
            price=Decimal("99.99"),
            currency=Currency.UNKNOWN,
            availability=AvailabilityStatus.IN_STOCK,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is True
        assert any("currency unknown" in w.lower() for w in result.warnings)
    
    def test_warning_for_unknown_availability(self):
        obs = ProductObservation(
            product_name="Test Product",
            product_url="https://example.com/product",
            price=Decimal("99.99"),
            currency=Currency.USD,
            availability=AvailabilityStatus.UNKNOWN,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is True
        assert any("availability could not be determined" in w.lower() for w in result.warnings)
    
    def test_warning_for_missing_product_name(self):
        obs = ProductObservation(
            product_name=None,
            product_url="https://example.com/product",
            price=Decimal("99.99"),
            currency=Currency.USD,
            availability=AvailabilityStatus.IN_STOCK,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is True
        assert any("product name not extracted" in w.lower() for w in result.warnings)
    
    def test_implausible_high_price_warning(self):
        obs = ProductObservation(
            product_name="Test Product",
            product_url="https://example.com/product",
            price=Decimal("2000000"),
            currency=Currency.USD,
            availability=AvailabilityStatus.IN_STOCK,
            source_url="https://example.com/product",
        )
        result = validate_observation(obs)
        assert result.is_valid is True
        assert any("implausibly high" in w.lower() for w in result.warnings)


class TestProductExtractionFromFixtures:
    def test_in_stock_product_with_json_ld(self):
        scrape = load_fixture("scrape_product_in_stock.json")
        result = extract_product_from_scrape(scrape)
        
        assert len(result.observations) == 1
        obs = result.observations[0]
        assert obs.product_name == "Premium Coffee Maker"
        assert obs.price == Decimal("149.99")
        assert obs.currency == Currency.USD
        assert obs.availability == AvailabilityStatus.IN_STOCK
        assert obs.source_url == "https://example.com/product/premium-coffee-maker"
        assert obs.extraction_method == "json_ld"
    
    def test_out_of_stock_product_with_json_ld(self):
        scrape = load_fixture("scrape_product_out_of_stock.json")
        result = extract_product_from_scrape(scrape)
        
        assert len(result.observations) == 1
        obs = result.observations[0]
        assert obs.product_name == "Out of Stock Widget"
        assert obs.price == Decimal("29.99")
        assert obs.currency == Currency.USD
        assert obs.availability == AvailabilityStatus.OUT_OF_STOCK
        assert obs.extraction_method == "json_ld"
    
    def test_eur_product(self):
        scrape = load_fixture("scrape_product_eur.json")
        result = extract_product_from_scrape(scrape)
        
        assert len(result.observations) == 1
        obs = result.observations[0]
        assert obs.product_name == "European Deluxe Headphones"
        assert obs.price == Decimal("299.00")
        assert obs.currency == Currency.EUR
        assert obs.availability == AvailabilityStatus.IN_STOCK
        assert obs.extraction_method == "json_ld"
    
    def test_unknown_availability_falls_back_to_regex(self):
        scrape = load_fixture("scrape_product_unknown_availability.json")
        result = extract_product_from_scrape(scrape)
        
        assert len(result.observations) == 1
        obs = result.observations[0]
        assert obs.product_name == "Mystery Gadget"
        assert obs.price == Decimal("89.50")
        assert obs.currency == Currency.USD
        assert obs.availability == AvailabilityStatus.UNKNOWN
        assert obs.extraction_method == "regex"
    
    def test_gbp_sold_out_regex_extraction(self):
        scrape = load_fixture("scrape_product_gbp_sold_out.json")
        result = extract_product_from_scrape(scrape)
        
        assert len(result.observations) == 1
        obs = result.observations[0]
        assert obs.product_name == "Simple Item"
        assert obs.price == Decimal("45.00")
        assert obs.currency == Currency.GBP
        assert obs.availability == AvailabilityStatus.OUT_OF_STOCK
        assert obs.extraction_method == "regex"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])