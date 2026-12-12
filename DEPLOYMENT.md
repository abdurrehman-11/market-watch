# Deployment Guide — Market Watch

This document describes how to deploy the Market Watch application to production using **Render** (backend + PostgreSQL) and **Vercel** (frontend). It also covers local development, CI, troubleshooting, and rollback procedures.

---

## 1. Architecture Overview

| Component | Technology | Hosting |
|-----------|------------|---------|
| Backend API | FastAPI (Python 3.11) | Render Web Service |
| Database | PostgreSQL 16 | Render Managed PostgreSQL |
| Frontend | React 18 + TypeScript + Vite | Vercel Static Site |
| External APIs | Olostep (Search/Map/Scrape), OpenAI, Telegram | SaaS |

**Network flow:**
```
User Browser → Vercel (Frontend) → Render (Backend API) → Render PostgreSQL
                              ↘ Olostep API
                              ↘ OpenAI API
                              ↘ Telegram Bot API
```

---

## 2. Prerequisites

- **GitHub account** with repo access
- **Render account** (render.com)
- **Vercel account** (vercel.com)
- **Olostep API key** (olostep.com)
- **OpenAI API key** (openai.com)
- **Telegram Bot Token** (from @BotFather) + Chat ID
- **Domain** (optional, for custom domains)

---

## 3. Environment Variables

### Backend (Render → Environment tab)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `PYTHON_VERSION` | Yes | Python runtime | `3.11.0` |
| `DATABASE_URL` | Yes | **Auto-set** by Render PostgreSQL | `postgresql+asyncpg://user:pass@host:5432/db` |
| `OLOSTEP_API_KEY` | Yes | Olostep API key | `sk_live_...` |
| `OLOSTEP_BASE_URL` | No | Olostep API base | `https://api.olostep.com` |
| `OPENAI_API_KEY` | Yes | OpenAI API key | `sk-...` |
| `OPENAI_BASE_URL` | No | Custom OpenAI endpoint | `https://api.openai.com/v1` |
| `OPENAI_MODEL` | No | LLM model to use | `gpt-4o-mini` |
| `TELEGRAM_BOT_TOKEN` | Yes | Telegram bot token | `123456:ABC-DEF...` |
| `TELEGRAM_CHAT_ID` | Yes | Target chat ID | `-1001234567890` |
| `ALLOWED_ORIGINS` | Yes | Comma-separated CORS origins | `https://market-watch.vercel.app` |
| `DEBUG` | No | Debug mode | `false` |
| `HOST` | No | Bind host | `0.0.0.0` |
| `PORT` | No | **Auto-set by Render** | `10000` |

### Frontend (Vercel → Project Settings → Environment Variables)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_API_BASE` | Yes | Backend API base URL | `https://market-watch-api.onrender.com/api/v1` |
| `VITE_APP_NAME` | No | Display name | `Market Watch` |

> **Important**: In Vercel, add `VITE_API_BASE` as an Environment Variable. The value should be your Render backend URL + `/api/v1`.

---

## 4. Render Setup (Backend + Database)

### 4.1 Create PostgreSQL Database

1. In Render Dashboard → **New +** → **PostgreSQL**
2. Name: `market-watch-db`
3. Database: `market_watch`
4. User: `market_watch_user`
5. Plan: **Starter** (or higher)
6. Region: Choose closest to users
7. Click **Create Database**
8. Copy the **External Connection String** — this becomes `DATABASE_URL` in the web service

### 4.2 Create Web Service

1. In Render Dashboard → **New +** → **Web Service**
2. Connect your GitHub repository
3. Settings:
   - **Name**: `market-watch-api`
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Build Command**:
     ```bash
     pip install --upgrade pip && pip install -r requirements.txt
     ```
   - **Start Command**:
     ```bash
     gunicorn app.main:app --workers 2 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:$PORT
     ```
4. Add all **Environment Variables** from Section 3
5. **Health Check Path**: `/health`
6. Click **Create Web Service**

### 4.3 Alternative: Use `render.yaml` (Infrastructure as Code)

The repository includes `render.yaml` at the root. To use it:

1. In Render Dashboard → **New +** → **Blueprint**
2. Connect repository
3. Render will detect `render.yaml` and create:
   - PostgreSQL database (`market-watch-db`)
   - Web service (`market-watch-api`)
4. You still need to add **secrets** (`OLOSTEP_API_KEY`, `OPENAI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) manually in the web service Environment tab (marked `sync: false` in YAML).

---

## 5. Vercel Setup (Frontend)

### 5.1 Import Project

1. In Vercel Dashboard → **Add New...** → **Project**
2. Import the same GitHub repository
3. Settings:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
4. Click **Deploy**

### 5.2 Configure Environment Variables

1. Go to Project → **Settings** → **Environment Variables**
2. Add:
   - `VITE_API_BASE` = `https://YOUR_RENDER_SERVICE.onrender.com/api/v1`
   - `VITE_APP_NAME` = `Market Watch`
3. Redeploy (Vercel → Deployments → **Redeploy**)

### 5.3 Alternative: Use `vercel.json`

The repository includes `vercel.json` at the root with SPA rewrites and asset caching. Vercel auto-detects this.

---

## 6. Database Migrations

### 6.1 Local Development (SQLite)

```bash
cd backend
# Create migration after model changes
python -m alembic revision --autogenerate -m "Description"
# Apply migrations
python -m alembic upgrade head
```

### 6.2 Production (PostgreSQL on Render)

**Option A: Run via Render Shell (one-time)**
1. Render Dashboard → Web Service → **Shell**
2. Run:
   ```bash
   python -m alembic upgrade head
   ```

**Option B: Add to Build Command (auto-migrate)**
Update `render.yaml` or Web Service Build Command:
```bash
pip install --upgrade pip && pip install -r requirements.txt && python -m alembic upgrade head
```

> **Warning**: Auto-migration on build can fail silently. Prefer Option A for first deploy, then Option B for subsequent deploys.

### 6.3 Verify Migration Status
```bash
python -m alembic current
python -m alembic history
```

---

## 7. CORS & Networking

- **Backend CORS**: Configured via `ALLOWED_ORIGINS` env var (comma-separated). Must include your Vercel frontend URL (e.g., `https://market-watch.vercel.app`).
- **Frontend → Backend**: Frontend calls `VITE_API_BASE` (e.g., `https://market-watch-api.onrender.com/api/v1`).
- **No Vite proxy in production**: The `/api` proxy in `vite.config.ts` only works in `npm run dev`.

---

## 8. Health & Readiness Endpoints

| Endpoint | Purpose | Response |
|----------|---------|----------|
| `GET /health` | Liveness probe (Render health check) | `{"status": "ok"}` |
| `GET /ready` | Readiness probe (DB connectivity) | `{"status": "ready", "database": "connected"}` |

Render uses `/health` for automatic health checks. If it fails, Render restarts the service.

---

## 9. CI Pipeline (GitHub Actions)

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  backend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt
      - name: Run lint
        run: python -m ruff check .
      - name: Run tests
        run: python -m pytest tests/ -v --asyncio-mode=auto

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm ci
      - name: Type check
        run: npx tsc --noEmit
      - name: Run lint
        run: npm run lint
      - name: Build
        run: npm run build
```

---

## 10. Secrets Management

| Secret | Where Stored | How to Rotate |
|--------|--------------|---------------|
| `OLOSTEP_API_KEY` | Render Web Service → Environment | Generate new in Olostep dashboard, update in Render |
| `OPENAI_API_KEY` | Render Web Service → Environment | Generate new in OpenAI dashboard, update in Render |
| `TELEGRAM_BOT_TOKEN` | Render Web Service → Environment | Revoke old via @BotFather, create new, update in Render |
| `DATABASE_URL` | Render PostgreSQL → Info panel | Render handles rotation; update web service if manual |
| `VITE_API_BASE` | Vercel → Project Settings → Env Vars | Update when backend URL changes |

> **Never** commit `.env` files. Use `.env.example` templates only.

---

## 11. Local Development

### 11.1 Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env  # Fill in values
python -m alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 11.2 Frontend
```bash
cd frontend
npm install
cp .env.example .env  # VITE_API_BASE=/api
npm run dev
```
Frontend runs at `http://localhost:5173`, proxies `/api` → `http://localhost:8000/api/v1`.

### 11.3 Full Stack with Docker Compose (optional)
```yaml
# docker-compose.yml (create at root)
version: '3.8'
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: market_watch
      POSTGRES_USER: market_watch
      POSTGRES_PASSWORD: market_watch
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
  backend:
    build: ./backend
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql+asyncpg://market_watch:market_watch@db:5432/market_watch
      OLOSTEP_API_KEY: ${OLOSTEP_API_KEY}
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN}
      TELEGRAM_CHAT_ID: ${TELEGRAM_CHAT_ID}
      ALLOWED_ORIGINS: http://localhost:5173
    depends_on: [db]
  frontend:
    build: ./frontend
    ports: ["5173:5173"]
    environment:
      VITE_API_BASE: http://localhost:8000/api/v1
    depends_on: [backend]
volumes:
  pgdata:
```

---

## 12. Smoke Test Checklist (Post-Deploy)

After deploying both services:

1. **Backend Health**: `curl https://YOUR_RENDER.onrender.com/health` → `{"status":"ok"}`
2. **Backend Ready**: `curl https://YOUR_RENDER.onrender.com/ready` → `{"status":"ready","database":"connected"}`
3. **Frontend Loads**: Open `https://YOUR_VERCEL.vercel.app` → Dashboard visible
4. **API Call Works**: Open browser DevTools → Network → Refresh → Verify `/api/v1/businesses` returns 200
5. **CORS**: No CORS errors in console
6. **Scan Endpoint**: `POST https://YOUR_RENDER.onrender.com/api/v1/scans/run` with valid body → 200/202
7. **Telegram Test**: Send `/scan` to bot → receives response

---

## 13. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `502 Bad Gateway` on Render | App failed to start | Check Render logs → fix startup error (missing env, import error, port bind) |
| `CORS error` in browser | `ALLOWED_ORIGINS` missing Vercel URL | Add `https://your-app.vercel.app` to `ALLOWED_ORIGINS` in Render, redeploy |
| `Database connection failed` | `DATABASE_URL` wrong or DB not ready | Verify Render PostgreSQL is "Available", check `DATABASE_URL` in web service env |
| `Migration failed` | Schema mismatch | Run `alembic upgrade head` in Render Shell; check `alembic current` |
| `VITE_API_BASE` not working | Vercel env var not set or wrong URL | Set `VITE_API_BASE=https://your-render.onrender.com/api/v1` in Vercel, redeploy |
| `Olostep 401` | Invalid API key | Verify `OLOSTEP_API_KEY` in Render env matches Olostep dashboard |
| `OpenAI rate limit` | Too many requests | Reduce scan frequency; upgrade OpenAI plan |
| `Telegram bot no response` | Wrong `TELEGRAM_CHAT_ID` | Get correct ID via `@userinfobot` or bot API `getUpdates` |

### Useful Commands
```bash
# Render Shell: check logs
tail -f /var/log/render/access.log

# Local: run migrations
cd backend && python -m alembic upgrade head

# Local: test scan endpoint
curl -X POST http://localhost:8000/api/v1/scans/run \
  -H "Content-Type: application/json" \
  -d '{"business_id": "uuid", "max_competitors": 3, "max_pages_per_competitor": 10}'
```

---

## 14. Rollback Procedure

### Backend (Render)
1. Render Dashboard → Web Service → **Deploys**
2. Find previous successful deploy
3. Click **⋮** → **Rollback to this deploy**
4. Render redeploys the previous image (includes code + env vars at that time)

### Database (if migration caused issue)
1. Render Shell → `python -m alembic downgrade -1` (or specific revision)
2. Or restore from Render PostgreSQL **Backups** tab (point-in-time recovery)

### Frontend (Vercel)
1. Vercel Dashboard → Project → **Deployments**
2. Find previous successful deployment
3. Click **⋮** → **Promote to Production**

> **Note**: Rollback does not revert environment variables. If env vars changed, update them manually after rollback.

---

## Appendix: File Reference

| File | Purpose |
|------|---------|
| `render.yaml` | Render Blueprint (database + web service) |
| `vercel.json` | Vercel config (SPA rewrites, caching) |
| `backend/.env.example` | Backend env template |
| `frontend/.env.example` | Frontend env template |
| `backend/alembic/` | Database migrations |
| `backend/requirements.txt` | Python dependencies |
| `frontend/package.json` | Node dependencies |
| `.github/workflows/ci.yml` | CI pipeline (create this) |

---

*Last updated: 2026-12-12*