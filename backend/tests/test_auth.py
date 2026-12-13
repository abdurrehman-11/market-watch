"""Authentication and per-user ownership isolation tests.

Most tests remove the autouse ``get_current_user`` override from
``conftest.py`` and exercise the real bearer-token flow.
"""

import uuid
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from httpx import AsyncClient, ASGITransport

from app.core.config import get_settings
from app.core.security import ALGORITHM, get_current_user
from app.main import app
from app.models.base import Business, Insight, ProductSnapshot, ScanRun, ScanStatus


def use_real_auth():
    app.dependency_overrides.pop(get_current_user, None)


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


async def signup(client: AsyncClient, email: str, name: str = "Auth User") -> dict:
    response = await client.post(
        "/api/v1/auth/signup",
        json={"name": name, "email": email, "password": "correct-horse-1"},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.asyncio
async def test_signup_returns_token_and_normalized_user():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        data = await signup(client, "  Person@Example.COM ")
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["email"] == "person@example.com"
    assert data["user"]["name"] == "Auth User"
    assert "password" not in str(data).lower().replace("password_hash", "")


@pytest.mark.asyncio
async def test_signup_duplicate_email_conflict_even_with_different_casing():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await signup(client, "dupe@example.com")
        response = await client.post(
            "/api/v1/auth/signup",
            json={"name": "Second", "email": " DUPE@example.com ", "password": "another-pass-1"},
        )
    assert response.status_code == 409


@pytest.mark.asyncio
async def test_signup_rejects_short_password_and_invalid_email():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        weak = await client.post(
            "/api/v1/auth/signup",
            json={"name": "Weak", "email": "weak@example.com", "password": "short"},
        )
        bad_email = await client.post(
            "/api/v1/auth/signup",
            json={"name": "Bad", "email": "not-an-email", "password": "long-enough-1"},
        )
    assert weak.status_code == 422
    assert bad_email.status_code == 422


@pytest.mark.asyncio
async def test_login_success_and_invalid_credentials_are_generic():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await signup(client, "login@example.com")

        ok = await client.post(
            "/api/v1/auth/login",
            json={"email": " LOGIN@example.com", "password": "correct-horse-1"},
        )
        wrong_password = await client.post(
            "/api/v1/auth/login",
            json={"email": "login@example.com", "password": "wrong-password-1"},
        )
        unknown_email = await client.post(
            "/api/v1/auth/login",
            json={"email": "ghost@example.com", "password": "correct-horse-1"},
        )

    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "login@example.com"
    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    # Identical generic message: no user enumeration.
    assert wrong_password.json()["detail"] == unknown_email.json()["detail"]


@pytest.mark.asyncio
async def test_me_with_valid_token():
    use_real_auth()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        data = await signup(client, "me@example.com")
        response = await client.get("/api/v1/auth/me", headers=auth_headers(data["access_token"]))
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == "me@example.com"
    assert body["id"] == data["user"]["id"]
    assert "password_hash" not in body


@pytest.mark.asyncio
async def test_missing_garbage_and_expired_tokens_are_rejected():
    use_real_auth()
    expired = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "type": "access",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
        },
        get_settings().secret_key,
        algorithm=ALGORITHM,
    )
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        missing = await client.get("/api/v1/auth/me")
        garbage = await client.get("/api/v1/auth/me", headers=auth_headers("not-a-jwt"))
        expired_resp = await client.get("/api/v1/auth/me", headers=auth_headers(expired))
        protected = await client.get("/api/v1/businesses")
        health = await client.get("/health")
    assert missing.status_code == 401
    assert garbage.status_code == 401
    assert expired_resp.status_code == 401
    assert protected.status_code == 401
    assert health.status_code == 200


@pytest.mark.asyncio
async def test_new_business_automatically_owned_by_creator():
    use_real_auth()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        data = await signup(client, "owner@example.com")
        headers = auth_headers(data["access_token"])
        created = await client.post("/api/v1/businesses", json={"name": "My Shop"}, headers=headers)
        listed = await client.get("/api/v1/businesses", headers=headers)
    assert created.status_code == 201
    assert created.json()["owner_id"] == data["user"]["id"]
    assert [b["id"] for b in listed.json()] == [created.json()["id"]]


@pytest.mark.asyncio
async def test_ownership_isolation_across_endpoints(session):
    use_real_auth()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        owner = await signup(client, "alice@example.com", name="Alice")
        intruder = await signup(client, "bob@example.com", name="Bob")
        owner_headers = auth_headers(owner["access_token"])
        bob_headers = auth_headers(intruder["access_token"])

        business_resp = await client.post(
            "/api/v1/businesses", json={"name": "Alice Shop"}, headers=owner_headers
        )
        assert business_resp.status_code == 201
        business_id = business_resp.json()["id"]

        competitor_resp = await client.post(
            "/api/v1/competitors",
            json={"business_id": business_id, "name": "Rival", "website": "https://rival.example.com"},
            headers=owner_headers,
        )
        assert competitor_resp.status_code == 201

        # Seed an insight + scan/snapshot for Alice directly in the DB.
        scan_run = ScanRun(business_id=uuid.UUID(business_id), status=ScanStatus.COMPLETED)
        session.add(scan_run)
        await session.flush()
        snapshot = ProductSnapshot(
            scan_run_id=scan_run.id,
            competitor_id=uuid.UUID(competitor_resp.json()["id"]),
            source_url="https://rival.example.com/item",
        )
        insight = Insight(business_id=uuid.UUID(business_id), title="T", explanation="E")
        session.add_all([snapshot, insight])
        await session.commit()
        insight_id = str(insight.id)

        # --- Bob must see none of Alice's data, anywhere. ---
        checks = {
            "list businesses": await client.get("/api/v1/businesses", headers=bob_headers),
            "get business": await client.get(f"/api/v1/businesses/{business_id}", headers=bob_headers),
            "patch business": await client.patch(
                f"/api/v1/businesses/{business_id}", json={"name": "Hijacked"}, headers=bob_headers
            ),
            "delete business": await client.delete(f"/api/v1/businesses/{business_id}", headers=bob_headers),
            "list competitors for alice business": await client.get(
                f"/api/v1/competitors?business_id={business_id}", headers=bob_headers
            ),
            "create competitor for alice business": await client.post(
                "/api/v1/competitors",
                json={"business_id": business_id, "name": "X", "website": "https://x.example.com"},
                headers=bob_headers,
            ),
            "list competitors (first-business fallback)": await client.get(
                "/api/v1/competitors", headers=bob_headers
            ),
            "list scan runs": await client.get(
                f"/api/v1/scans/runs?business_id={business_id}", headers=bob_headers
            ),
            "run scan": await client.post(
                "/api/v1/scans/run", json={"business_id": business_id}, headers=bob_headers
            ),
            "list insights": await client.get("/api/v1/insights", headers=bob_headers),
            "get insight": await client.get(f"/api/v1/insights/{insight_id}", headers=bob_headers),
            "generate insights": await client.post(
                "/api/v1/insights/generate",
                json={"business_id": business_id, "generate_strategic": False},
                headers=bob_headers,
            ),
            "list snapshots": await client.get("/api/v1/snapshots", headers=bob_headers),
            "export": await client.get("/api/v1/settings/export", headers=bob_headers),
            "update notifications": await client.patch(
                "/api/v1/settings/notifications",
                json={"telegram_enabled": True},
                headers=bob_headers,
            ),
        }

        for label, response in checks.items():
            if label in ("list businesses", "list competitors (first-business fallback)", "list insights", "list snapshots"):
                assert response.status_code == 200, (label, response.text)
                assert response.json() == [], (label, response.json())
            elif label == "update notifications":
                assert response.status_code == 404, (label, response.text)
            else:
                assert response.status_code == 404, (label, response.status_code, response.text)

        # Bob's profile fallback must not leak Alice's business.
        profile = await client.get("/api/v1/settings/profile", headers=bob_headers)
        assert profile.status_code == 200
        assert profile.json()["name"] is None

        # --- Alice still sees everything. ---
        assert (await client.get(f"/api/v1/businesses/{business_id}", headers=owner_headers)).status_code == 200
        assert (await client.get(f"/api/v1/insights/{insight_id}", headers=owner_headers)).status_code == 200
        alice_snapshots = await client.get("/api/v1/snapshots", headers=owner_headers)
        assert len(alice_snapshots.json()) == 1


@pytest.mark.asyncio
async def test_unowned_pre_auth_business_is_invisible_to_new_users(session):
    use_real_auth()
    orphan = Business(name="Legacy Orphan Shop", owner_id=None)
    session.add(orphan)
    await session.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        data = await signup(client, "newbie@example.com")
        headers = auth_headers(data["access_token"])
        listed = await client.get("/api/v1/businesses", headers=headers)
        fetched = await client.get(f"/api/v1/businesses/{orphan.id}", headers=headers)
        profile = await client.get("/api/v1/settings/profile", headers=headers)

    assert listed.json() == []
    assert fetched.status_code == 404
    assert profile.json()["name"] is None
