# Market Watch

AI-powered competitor intelligence agent for small businesses. Monitor competitor pricing, track product availability, and receive actionable insights through automated scanning and analysis.

## What Market Watch Does

Market Watch automates the process of competitor intelligence gathering for small businesses. It discovers competitors, maps their websites, scrapes public product pages, extracts structured product data, validates observations, stores snapshots, detects changes deterministically, and generates AI-powered insights with recommendations.

## Main Features

- **Business Setup**: Create and manage business profiles with industry, location, and website
- **Competitor Discovery**: Find competitors using Olostep Search API with customizable queries
- **Website Mapping**: Map competitor websites to discover product page URLs using Olostep Map API
- **Page Scraping**: Scrape public product pages with Olostep Scrape API (markdown, HTML, JSON)
- **Product Extraction**: Extract structured product data (name, price, currency, availability) using JSON-LD and regex fallback
- **Data Validation**: Validate observations with plausibility checks (negative prices, currency mismatches, implausible values)
- **Snapshot Storage**: Persist validated product observations with source URLs, timestamps, and extraction metadata
- **Change Detection**: Deterministic comparison of snapshots for price increases/decreases and availability transitions
- **AI Insights**: Generate explanations and actionable recommendations grounded in verified observations
- **Dashboard**: Real-time metrics, price trend charts, latest insights, competitor overview, and AI recommendations
- **Scan Management**: Manual and scheduled scans with configurable limits (3 competitors, 10 pages per run)
- **Telegram Integration**: Optional alerts with approve/reject decisions (backend endpoints ready)

## Monitoring Workflow

```
Business Setup → Competitor Discovery → Olostep Research → Product Extraction → Validation → Snapshots → Change Detection → Insights
```

1. **Business Setup**: Create a business profile with name, website, industry, and location
2. **Competitor Discovery**: Use Olostep Search API to find competitors based on business category/keywords
3. **Website Mapping**: Map competitor websites to discover product page URLs using URL patterns
4. **Page Scraping**: Scrape selected product pages for HTML, markdown, and structured content
5. **Product Extraction**: Extract product name, price, currency, availability from JSON-LD (primary) or regex (fallback)
6. **Validation**: Validate observations - reject negative prices, flag currency mismatches, warn on implausible values
7. **Snapshots**: Store validated observations with source URLs, timestamps, extraction method, and demo-data flags
8. **Change Detection**: Compare new snapshots against previous ones - detect price changes, availability transitions, new products
9. **Insights**: Generate AI explanations grounded in verified observations with severity and actionability ratings

## Technology Stack

### Backend
- **Language**: Python 3.11+
- **Framework**: FastAPI
- **Database**: SQLite with SQLAlchemy (async)
- **Validation**: Pydantic v2
- **External APIs**: Olostep (Search, Map, Scrape), OpenAI-compatible LLM
- **Testing**: pytest with asyncio
- **Linting**: Ruff

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Routing**: React Router v6
- **Charts**: Recharts
- **Icons**: Lucide React
- **HTTP Client**: Fetch API with Vite proxy

## System Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │────▶│  Database   │
│  (React)    │     │  (FastAPI)  │     │  (SQLite)   │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         ┌─────────┐  ┌─────────┐  ┌─────────┐
         │ Search  │  │  Map    │  │ Scrape  │
         │ (Olostep)│  │ (Olostep)│  │(Olostep)│
         └─────────┘  └─────────┘  └─────────┘
```

### Project Folder Structure

```
market-watch/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/     # API route handlers
│   │   ├── core/                 # Configuration
│   │   ├── db/                   # Database session & base
│   │   ├── models/               # SQLAlchemy models
│   │   ├── schemas/              # Pydantic schemas
│   │   ├── services/             # Business logic
│   │   │   ├── olostep.py        # Olostep API client
│   │   │   ├── product_extraction.py  # Extraction & validation
│   │   │   └── scan.py           # Scan pipeline orchestration
│   │   └── main.py               # FastAPI app entry
│   ├── tests/                    # Unit & integration tests
│   │   ├── fixtures/             # Mock scrape responses
│   │   ├── test_product_extraction.py
│   │   └── test_scan_service.py
│   ├── requirements.txt
│   └── .env                      # Environment variables (not committed)
├── frontend/
│   ├── src/
│   │   ├── components/           # Reusable UI components
│   │   │   ├── charts/           # Chart components
│   │   │   └── ui/               # Base UI components
│   │   ├── lib/                  # API client & utilities
│   │   ├── pages/                # Page components
│   │   ├── App.tsx               # Router setup
│   │   └── main.tsx              # Entry point
│   ├── package.json
│   ├── vite.config.ts            # Vite config with API proxy
│   └── tailwind.config.js
└── README.md                     # This file
```

## Prerequisites

- **Python**: 3.11 or higher
- **Node.js**: 18 or higher
- **npm**: 9 or higher
- **Olostep API Key**: Get from [Olostep Dashboard](https://olostep.com)
- **Windows PowerShell**: For Windows setup commands

## Backend Installation & Startup (Windows PowerShell)

```powershell
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment
.venv\Scripts\activate

# Upgrade pip
python -m pip install --upgrade pip

# Install dependencies
pip install -r requirements.txt

# Copy environment template and configure
copy .env.example .env
# Edit .env with your Olostep API key

# Create database tables
python -c "import asyncio; from app.db.session import engine; from app.db.base import Base; asyncio.run(engine.run_sync(Base.metadata.create_all))"

# Start development server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend will be available at `http://127.0.0.1:8000` with API docs at `http://127.0.0.1:8000/docs`.

## Frontend Installation & Startup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will be available at `http://localhost:5173` with API requests proxied to `http://localhost:8000`.

## Environment Variable Setup

Create `backend/.env` from the example:

```env
# Database
DATABASE_URL=sqlite+aiosqlite:///./market_watch.db

# Olostep API (REQUIRED)
OLOSTEP_API_KEY=your_olostep_api_key_here
OLOSTEP_BASE_URL=https://api.olostep.com

# OpenAI-compatible LLM (optional, for AI insights)
OPENAI_API_KEY=your_openai_api_key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini

# Telegram (optional, for alerts)
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

### Configuring Olostep API Key Securely

1. **Never commit `.env` files** - they are in `.gitignore`
2. **Use environment variables** in production (Docker secrets, Kubernetes secrets, etc.)
3. **Rotate keys periodically** - Olostep allows key regeneration
4. **Use separate keys** for development and production
5. **Monitor usage** - Check Olostep dashboard for credit consumption

## API Endpoint Overview

### Businesses
- `GET /api/v1/businesses` - List all businesses
- `POST /api/v1/businesses` - Create a new business

### Competitors
- `GET /api/v1/competitors` - List all competitors
- `POST /api/v1/competitors/discover` - Discover competitors via Olostep Search

### Monitors
- `GET /api/v1/monitors` - List all monitors
- `POST /api/v1/monitors` - Create a new monitor

### Scans
- `POST /api/v1/scans/run` - Run a scan for a business
  - Request: `{ "business_id": "uuid", "monitor_ids": ["uuid"] }`
  - Response: `{ "scans_run": 1, "changes_detected": 5, "changes": [...] }`

### Changes
- `GET /api/v1/changes` - List all detected changes

### Insights
- `GET /api/v1/insights` - List all AI-generated insights

### Olostep Direct Access
- `POST /api/v1/olostep/search` - Search competitors
- `POST /api/v1/olostep/map` - Map website URLs
- `POST /api/v1/olostep/scrape` - Scrape a page

### Snapshots
- `GET /api/v1/snapshots` - List all product snapshots

## Running Backend Tests

```powershell
cd backend
.venv\Scripts\activate

# Run all tests
python -m pytest tests/ -v --asyncio-mode=auto

# Run with coverage
python -m pytest tests/ --cov=app --cov-report=term-missing

# Run specific test file
python -m pytest tests/test_product_extraction.py -v
python -m pytest tests/test_scan_service.py -v
```

All 32 tests should pass (23 product extraction + 9 scan service).

## Linting

```powershell
cd backend
.venv\Scripts\activate

# Check linting
python -m ruff check .

# Auto-fix linting issues
python -m ruff check --fix .
```

```bash
cd frontend
npm run lint
```

## Frontend TypeScript & Build

```bash
cd frontend

# Type check
npx tsc --noEmit

# Production build
npm run build

# Preview production build
npm run preview
```

## Current Limitations

1. **Olostep Map Timeouts**: Some websites (e.g., books.toscrape.com) cause map timeouts - search and scrape work correctly
2. **No Authentication**: Single-user MVP, no auth system implemented
3. **Limited AI Insights**: Insights endpoint returns empty array; LLM integration pending
4. **No Scheduled Scans**: Cron-based monitoring not yet implemented
5. **No Telegram Alerts**: Endpoints exist but bot integration incomplete
6. **Single Business Focus**: MVP supports one monitoring profile
7. **No Export/Reports**: Data export functionality not implemented
8. **SQLite Only**: Production would need PostgreSQL for concurrent access

## Future Improvements

- [ ] User authentication and multi-tenancy
- [ ] PostgreSQL migration for production
- [ ] Scheduled scans with cron/APScheduler
- [ ] Full LLM integration for AI insights
- [ ] Telegram bot with inline keyboards for approve/reject
- [ ] PDF/CSV export for reports
- [ ] Competitor website change monitoring (not just products)
- [ ] Historical trend analysis with more granular time ranges
- [ ] Team collaboration features
- [ ] Webhook notifications for integrations

## Security Notes

- **API Keys**: Never hardcode or commit API keys. Use `.env` files locally, secret managers in production.
- **Scraped Content**: Treated as untrusted. Never execute or eval scraped content. JSON-LD parsing uses safe libraries.
- **Input Validation**: All API inputs validated with Pydantic schemas.
- **SQL Injection**: SQLAlchemy ORM prevents SQL injection.
- **CORS**: Configure appropriately for production frontend domain.
- **Rate Limiting**: Not yet implemented - add for production deployment.
- **HTTPS**: Required in production - use reverse proxy (nginx) with TLS.

## Running the Complete Application Locally

### Terminal 1 - Backend
```powershell
cd C:\Users\AR\Documents\market-watch\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Terminal 2 - Frontend
```bash
cd C:\Users\AR\Documents\market-watch\frontend
npm run dev
```

### Access Points
- **Frontend Dashboard**: http://localhost:5173
- **Backend API Docs**: http://127.0.0.1:8000/docs
- **Backend Health**: http://127.0.0.1:8000/health

### Quick Test Flow
1. Open http://localhost:5173
2. Go to **Businesses** page → Click "Add Business" → Create a test business
3. Go to **Competitors** page → Click "Discover Competitors" → Search for "bookstore"
4. Go to **Dashboard** → Select business → Click "Run New Scan"
5. View results in **Dashboard**, **Competitors**, and **Changes** pages

## Related Documentation

- [Deployment Guide](DEPLOYMENT.md) - Production deployment to Render + Vercel
- [Backend README](backend/README.md) - Backend-specific setup
- [Frontend README](frontend/README.md) - Frontend-specific setup
- [AGENTS.md](AGENTS.md) - Development workflow and team coordination
- [SPEC.md](SPEC.md) - Product specification

---

*Market Watch - Built for the hackathon. MVP scope: one monitoring profile, deterministic change detection, evidence-based insights.*