# Market Watch Backend

FastAPI + SQLAlchemy + SQLite backend for Market Watch competitor intelligence.

## Quick Start (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your OLOSTEP_API_KEY
python -c "import asyncio; from app.db.session import engine; from app.db.base import Base; asyncio.run(engine.run_sync(Base.metadata.create_all))"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Available Commands

```powershell
# Run tests
python -m pytest tests/ -v --asyncio-mode=auto

# Lint
python -m ruff check .
python -m ruff check --fix .

# Create tables
python -c "import asyncio; from app.db.session import engine; from app.db.base import Base; asyncio.run(engine.run_sync(Base.metadata.create_all))"
```

## Environment Variables

See `.env.example` and [root README](../README.md#environment-variable-setup) for all variables.

Required:
- `OLOSTEP_API_KEY` - Get from Olostep dashboard
- `DATABASE_URL` - Defaults to SQLite

Optional:
- `OPENAI_API_KEY` - For AI insights
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` - For alerts

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/businesses` | List businesses |
| POST | `/api/v1/businesses` | Create business |
| GET | `/api/v1/competitors` | List competitors |
| POST | `/api/v1/competitors/discover` | Discover competitors (Olostep) |
| GET | `/api/v1/monitors` | List monitors |
| POST | `/api/v1/monitors` | Create monitor |
| POST | `/api/v1/scans/run` | Run scan pipeline |
| GET | `/api/v1/changes` | List changes |
| GET | `/api/v1/insights` | List insights |
| GET | `/api/v1/snapshots` | List snapshots |
| POST | `/api/v1/olostep/search` | Olostep search |
| POST | `/api/v1/olostep/map` | Olostep map |
| POST | `/api/v1/olostep/scrape` | Olostep scrape |

## Project Structure

```
backend/
├── app/
│   ├── api/v1/endpoints/   # Route handlers
│   ├── core/               # Config (Pydantic Settings)
│   ├── db/                 # SQLAlchemy async session
│   ├── models/             # SQLAlchemy models
│   ├── schemas/            # Pydantic request/response
│   ├── services/           # Business logic
│   │   ├── olostep.py      # Olostep API client
│   │   ├── product_extraction.py  # Extract + validate
│   │   └── scan.py         # Scan orchestration
│   └── main.py             # FastAPI app
├── tests/                  # 32 passing tests
│   ├── fixtures/           # Mock scrape responses
│   ├── test_product_extraction.py
│   └── test_scan_service.py
├── requirements.txt
└── .env                    # Not committed
```

## Key Services

- **OlostepService** (`app/services/olostep.py`): Search, Map, Scrape with error handling
- **ProductExtraction** (`app/services/product_extraction.py`): JSON-LD + regex extraction, validation
- **ScanService** (`app/services/scan.py`): Full pipeline - map → scrape → extract → snapshot → diff

See [root README](../README.md) for complete project documentation, workflow, and architecture.