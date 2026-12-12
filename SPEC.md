# Market Watch — SPEC.md

## Business Problem

Small businesses lack visibility into what competitors are doing online: new pricing, product launches, promos, location changes, or reviews. Existing tools are enterprise-grade, expensive, and require manual upkeep. A small business owner needs a lightweight, automated watchtower that discovers competitors, monitors public pages, detects changes, and explains what the change means for their business — with alerts delivered to Telegram.

## Goals

- Discover competitors for a small business via web search (Olostep Search).
- Map competitor web presence (Olostep Map) and scrape target pages (Olostep Scrape).
- Monitor pages on a schedule, diff content, and record detected changes.
- Generate AI explanations of changes (LLM with tool calling).
- Deliver change insights via Telegram notifications.
- Provide a React + Vite dashboard to view businesses, competitors, changes, and insights.
- Store everything in SQLite (single file, zero-ops for small teams).

## Non-Goals (v1)

- Paid user accounts / multi-tenancy beyond per-business isolation.
- E-commerce platform integrations (Shopify, etc.) beyond public page scraping.
- Screenshot/visual diffing (text-content diff only).
- Real-time WebSocket dashboard updates (polling is fine for v1).

## Actors

- **Small business owner** — registers their business, adds competitors to watch, reviews insights, receives Telegram alerts.
- **Agent** (backend) — discovers competitors, schedules scans, diffs pages, calls LLM for explanations, sends Telegram messages.

## Tech Stack

| Layer | Choice |
|-------|--------|
| Backend | Python + FastAPI |
| Database | SQLite (via SQLAlchemy async) |
| Web intelligence | Olostep Search / Map / Scrape |
| AI | LLM with tool calling (OpenAI-compatible) |
| Notifications | Telegram Bot API |
| Frontend | React + Vite |
| Styling | Tailwind CSS |
| Lint/format | ruff (backend), eslint + prettier (frontend) |

## Domain Model

```
Business
- id, name, website, industry, location, created_at
- one-to-many: competitors, monitors, changes, insights

Competitor
- id, business_id, name, website, source (olostep search), discovered_at, last_scanned_at

Monitor
- id, business_id, competitor_id, url, selector (optional), cron, enabled, last_checked_at

Change
- id, monitor_id, field, old_value, new_value, diff, detected_at, ai_explained (bool)

Insight
- id, change_id, explanation, severity (low/medium/high), actionable (bool), created_at

Notification
- id, insight_id, channel (telegram), status (pending/sent/failed), sent_at
```

## API Contracts (summary)

See `openapi.yaml`. Key endpoints:

- `POST /api/v1/businesses` — register a business
- `GET /api/v1/businesses` — list businesses
- `POST /api/v1/competitors/discover` — Olostep Search to find competitors
- `GET /api/v1/competitors` — list competitors for a business
- `POST /api/v1/monitors` — add a URL to monitor
- `GET /api/v1/monitors` — list monitors
- `POST /api/v1/scans/run` — trigger an Olostep Map + Scrape scan + diff
- `GET /api/v1/changes` — list detected changes
- `GET /api/v1/insights` — list AI explanations
- `POST /api/v1/telegram/test` — send a test Telegram message
- `GET /api/v1/health` — health check

## Milestones

1. Confirm business problem (done — this SPEC).
2. Finalize SPEC.md and API contracts (`openapi.yaml`).
3. Test Olostep Search, Map and Scrape.
4. Build backend (FastAPI + SQLite) and frontend (React + Vite).
5. Integrate the agent and Telegram.
6. Test and prepare the demo.

## Success Criteria (Demo)

- Register a small business and watch 2–3 discovered competitors.
- One scan detects at least one page change and produces an AI insight.
- Telegram receives the insight alert.
- Dashboard shows business → competitors → changes → insights end-to-end.
