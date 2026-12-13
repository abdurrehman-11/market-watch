# Deployment Guide — Market Watch

This document describes how to deploy the Market Watch application to production using **Render** (backend + PostgreSQL) and **Vercel** (frontend). It also covers local development, CI, troubleshooting, and rollback procedures.

---

## 1. Architecture Overview

| Component | Technology | Hosting |
|-----------|------------|---------|
| Backend API | FastAPI (Python 3.11) | Render Web Service (Free plan) |
| Database | PostgreSQL 16 | Render Managed PostgreSQL (**Free plan — expires 30 days after creation**, see §4.4) |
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
| `SECRET_KEY` | Yes | JWT signing secret for auth tokens (min. 32 random chars). Generate with `python -c "import secrets; print(secrets.token_urlsafe(64))"`. Rotating it invalidates all tokens. | *(random, never commit)* |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Access-token lifetime (default `1440` = 24h) | `1440` |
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
5. Plan: **Free** (0.1 CPU / 512 MB RAM)
6. Region: Choose closest to users
7. Click **Create Database**

> **Warning — Free PostgreSQL expires:** A Free database **expires 30 days after creation**. After expiry it becomes inaccessible; you then have a 14-day grace period to upgrade it to a paid plan before Render deletes it and all its data. Free databases are capped at **1 GB** storage, have **no backups**, and support no managed connection pooling. Plan around the 30-day deadline (upgrade, or recreate + re-migrate). For a permanent $0 database, use an external free-tier Postgres (e.g. Neon/Supabase) instead and set `DATABASE_URL` manually.
8. Copy the **External Connection String** — this becomes `DATABASE_URL` in the web service

### 4.2 Create Web Service

1. In Render Dashboard → **New +** → **Web Service**
2. Connect your GitHub repository
3. Settings:
   - **Name**: `market-watch-api`
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Workspace/Plan**: Free web service (0.1 CPU / 512 MB RAM) — see §4.4
   - **Build Command**:
     ```bash
     pip install --upgrade pip && pip install -r requirements.txt
     ```
   - **Start Command** (runs Alembic migrations automatically at every startup, then Gunicorn with **1 worker** — two workers risk OOM in 512 MB — and a **120s timeout** for long scans):
     ```bash
     python -m alembic upgrade head && gunicorn app.main:app --workers 1 --worker-class uvicorn.workers.UvicornWorker --timeout 120 --bind 0.0.0.0:$PORT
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
4. You still need to add **secrets** (`SECRET_KEY`, `OLOSTEP_API_KEY`, `OPENAI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) manually in the web service Environment tab (marked `sync: false` in YAML). The API returns `503` on auth endpoints until `SECRET_KEY` is set.

### 4.4 Free Tier Limitations

Both Render resources in `render.yaml` use the **Free** plan (`plan: free`). Render states free instances are for demos/previews, not production. The limitations that affect this app:

- **Cold starts:** The web service **spins down after 15 minutes without inbound traffic**. The next request wakes it (~1 minute); browsers see Render's loading page, while direct API clients simply wait. During a demo, open/load the site once beforehand to wake it. Keeping it awake 24/7 with a pinger would burn ~720–744 of the 750 free instance-hours/month and is not recommended.
- **Tiny resources:** Web service = 0.1 CPU / 512 MB RAM (hence 1 Gunicorn worker); Postgres = 0.1 CPU / 256 MB RAM, 100 connections, **1 GB storage cap**.
- **PostgreSQL expires after 30 days** (+14-day grace to upgrade, then data is deleted). No backups or point-in-time recovery on Free.
- **Ephemeral filesystem:** files written by the service (including a local SQLite DB) are lost on spin-down/redeploy. All persistent data must live in PostgreSQL — do not unset `DATABASE_URL`.
- **No shell/one-off jobs:** Free web services have no SSH/Dashboard shell and no `preDeployCommand`. Migrations therefore run automatically in the start command (§6.2), and interactive scripts (e.g. the owner backfill) cannot be run on the service itself.
- **Quotas:** 750 free instance-hours/month per workspace, 5 GB bandwidth and 500 build minutes (Hobby workspace). Exceeding bandwidth without a payment method suspends free services until the next month.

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

### 6.2 Production (render.yaml — automatic at startup)

Migrations run **automatically at every service startup**. The start command in `render.yaml` is:

```bash
python -m alembic upgrade head && gunicorn app.main:app --workers 1 --worker-class uvicorn.workers.UvicornWorker --timeout 120 --bind 0.0.0.0:$PORT
```

`alembic upgrade head` is idempotent, so re-running it on each spin-up/redeploy is safe; it just adds a few seconds to cold starts. This is the required approach on the Free plan because free web services have **no Dashboard shell** and no `preDeployCommand` (paid only), so migrations cannot be run manually or as a pre-deploy step.

> If you later upgrade to a paid plan, you may move migrations to `preDeployCommand: python -m alembic upgrade head` and remove them from the start command.

### 6.3 Verify Migration Status
```bash
python -m alembic current
python -m alembic history
```

(Run locally, or from any machine that can reach the database. Note `ipAllowList: []` in `render.yaml` allows only internal connections, so external verification requires temporarily opening the database allowlist — or just check the service logs for the Alembic startup output.)

### 6.4 Authentication Setup and Existing-Data Backfill

Auth adds a `users` table and a nullable `businesses.owner_id`
(revision `add7b7ad0634`). After deploying:

1. Set `SECRET_KEY` (Section 3). Without it, `/api/v1/auth/*` returns `503`.
2. Schema migrations are applied automatically at startup (§6.2) — no manual step. The owner backfill below is only needed when importing **pre-auth data** into a database; a fresh Free database has no legacy businesses, so skip it for a new deploy. Note the script cannot run on a Free web service (no shell/one-off jobs); run it from a machine that can reach the database (temporarily open the Postgres IP allowlist, or point it at an external database URL).
3. Businesses created before auth have `owner_id = NULL` and are
   deliberately **invisible to every user** (no orphaned data is exposed
   by assigning it to whoever signs up first).
4. Register the account that should own the existing data via
   `POST /api/v1/auth/signup`, then backfill explicitly:

   ```bash
   cd backend
   python scripts/backfill_business_owners.py --email you@example.com --dry-run
   python scripts/backfill_business_owners.py --email you@example.com
   ```

   The script only touches businesses with `owner_id IS NULL`, prints the
   count moved, and is safe to re-run. New businesses are automatically
   owned by their creator; `/health` and `/ready` remain public.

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
| `SECRET_KEY` | Render Web Service → Environment | Generate a new random value (`python -c "import secrets; print(secrets.token_urlsafe(64))"`), update in Render. **Invalidates all outstanding JWTs** (users must log in again) |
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

1. **Backend Health**: `curl https://YOUR_RENDER.onrender.com/health` → `{"status":"ok"}` (first request after idle pays the ~1-minute cold start, §4.4)
2. **Backend Ready**: `curl https://YOUR_RENDER.onrender.com/ready` → `{"status":"ready","database":"connected"}`
3. **Login Page Loads**: Open `https://YOUR_VERCEL.vercel.app` while logged out → you are redirected to `/login` and see the sign-in form (this is expected — the dashboard is protected)
4. **Signup/Login Flow**: Create an account on `/signup` → you land on the dashboard already logged in; refresh the page → still logged in; use **Log out** in the sidebar → back at `/login`
5. **Auth Required**: `curl https://YOUR_RENDER.onrender.com/api/v1/businesses` without a token → `401`; with a valid `Authorization: Bearer <token>` (DevTools → Network) → `200`
6. **CORS**: No CORS errors in console
7. **Scan Endpoint**: `POST https://YOUR_RENDER.onrender.com/api/v1/scans/run` with valid body + auth token → 200 (allow extra time: 0.1 CPU cold start + scan duration; Gunicorn timeout is 120s)
8. **Telegram Test**: Trigger a scan with notifications enabled → Telegram message arrives

---

## 13. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `502 Bad Gateway` on Render | App failed to start | Check Render logs → fix startup error (missing env, import error, port bind) |
| `CORS error` in browser | `ALLOWED_ORIGINS` missing Vercel URL | Add `https://your-app.vercel.app` to `ALLOWED_ORIGINS` in Render, redeploy |
| `Database connection failed` | `DATABASE_URL` wrong or DB not ready | Verify Render PostgreSQL is "Available", check `DATABASE_URL` in web service env |
| First request hangs ~1 minute / 502 during spin-up | Free service was spun down (15 min idle) — normal cold start (§4.4) | Wait/retry; wake the service before a demo. Not an error if subsequent requests succeed |
| Database expired / inaccessible after ~30 days | Free PostgreSQL 30-day limit reached | Upgrade the database to a paid plan within the 14-day grace period, or recreate it and re-run migrations (data is lost after grace) |
| Service repeatedly restarts / OOM-killed | 512 MB RAM exceeded | Keep 1 Gunicorn worker (already set); avoid concurrent signups/scans (Argon2 + scans are memory-heavy) |
| `Migration failed` | Schema mismatch | Check service logs for the Alembic startup step (§6.2); verify `alembic current` against the DB |
| Auth endpoints return 503 | `SECRET_KEY` not set | Set `SECRET_KEY` in the Render Environment tab (§3) |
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
1. Render Shell → `python -m alembic downgrade -1` (or specific revision) — **paid plans only; Free web services have no shell**. On Free, roll back the code deploy instead and fix forward, or point `DATABASE_URL` at a restored database.
2. Or restore from Render PostgreSQL **Backups** tab (point-in-time recovery) — **not available on the Free Postgres plan** (no backups); export data manually before risky migrations.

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

*Last updated: 2026-12-13 (Render free-tier configuration)*