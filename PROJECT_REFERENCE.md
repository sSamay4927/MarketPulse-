# CryptoSentinel Project Reference

This document summarizes the full project currently present in this repository, based on the actual code and project files.

## 1. Project Identity

- Project name: `CryptoSentinel`
- Project type: crypto market intelligence, sentiment analysis, and backtesting dashboard
- Main purpose:
  - ingest historical crypto price data
  - ingest Reddit discussion headlines
  - score headline sentiment with FinBERT
  - combine price and sentiment signals
  - visualize results in a React dashboard

## 2. Current High-Level Architecture

The repository is organized into three main application layers:

- `client/`
  - React + Vite frontend dashboard
- `server/`
  - Node.js + Express API backend
  - ETL orchestration
  - PostgreSQL access
  - scheduled jobs
  - backtesting logic
- `ml/`
  - Python sentiment-analysis script using Hugging Face Transformers and FinBERT

Supporting project documents:

- `PROGRESS.md`
  - development history and phase tracking
- `IMPLEMENTATION_PLAN.md`
  - planned architecture and phase roadmap
- `deep-research-report.md`
  - earlier research/reference material for the project direction

## 3. Technology Stack Used in This Repo

### Frontend

- `React 19`
  - UI layer for dashboard rendering
- `Vite`
  - dev server and production build tool
- `Axios`
  - frontend API client
- `Recharts`
  - interactive charts for price and sentiment visualization
- `CSS`
  - custom dark theme and component styling

### Backend

- `Node.js`
  - runtime for server and orchestration logic
- `Express`
  - REST API server
- `pg`
  - PostgreSQL database client
- `dotenv`
  - environment variable loading
- `cors`
  - cross-origin API access
- `node-cron`
  - in-process job scheduling

### Database

- `PostgreSQL`
  - primary relational database
- `Neon`
  - managed PostgreSQL hosting target used by this project

### ML / NLP

- `Python`
  - separate runtime for sentiment scoring
- `transformers`
  - Hugging Face Transformers
- `torch`
  - model runtime dependency
- `ProsusAI/finbert`
  - FinBERT sentiment model used for financial/news-style text

### External Data Sources

- `Binance REST API`
  - OHLCV crypto market candles
- `Reddit public .json endpoints`
  - subreddit posts and headlines

## 4. Technologies Not Currently Present

These are not implemented in the current repository:

- `FastAPI`
- `Next.js`
- `Redis`
- `TypeScript`
- `Docker`
- `FastAPI-based ML microservice`
- `Reinforcement Learning`

The current ML integration is handled by spawning a Python script from the Node backend, not by an HTTP Python service.

## 5. Top-Level Repository Structure

```text
PROJECT-4/
├── client/
├── server/
├── ml/
├── .venv/
├── .vscode/
├── deep-research-report.md
├── IMPLEMENTATION_PLAN.md
├── PROGRESS.md
└── PROJECT_REFERENCE.md
```

### Notes

- `.venv/`
  - local Python virtual environment directory exists in the repo root
- `.vscode/`
  - editor/workspace settings directory exists
- `PROJECT_REFERENCE.md`
  - this documentation file

## 6. Frontend Structure and Behavior

### Main frontend files

- `client/src/main.jsx`
  - bootstraps React app using `createRoot`
- `client/src/App.jsx`
  - root component
  - renders `Navbar` and `Dashboard`
- `client/src/services/api.js`
  - Axios API wrapper for all backend endpoints

### Frontend pages and components

- `client/src/pages/Dashboard.jsx`
  - main dashboard page
  - checks backend health through `/api/health`
  - loads backtest data through `/api/backtest`
  - stores:
    - server connection state
    - stats
    - backtest series data
    - trade list
    - loading state
    - `dataMode` (`live` or `demo`)
  - includes demo fallback data when live backtest fetch fails
  - renders:
    - status banner
    - optional demo-data banner
    - `StatsPanel`
    - `PriceChart`
    - `SentimentChart`
    - phase-progress tracker

- `client/src/components/Navbar.jsx`
  - top navigation/header
  - branding:
    - `CryptoSentinel`
    - badge text: `AI Backtesting Engine`
  - includes animated status indicator

- `client/src/components/StatsPanel.jsx`
  - renders four summary cards:
    - Total ROI
    - Win Rate
    - Max Drawdown
    - Trade Count

- `client/src/components/PriceChart.jsx`
  - real Recharts price chart
  - uses:
    - `ResponsiveContainer`
    - `ComposedChart`
    - `Area`
    - `Line`
    - `ReferenceDot`
    - `Tooltip`
    - `XAxis`
    - `YAxis`
  - displays:
    - close price
    - 50-period moving average
    - buy markers
    - sell markers
  - supports loading and empty states

- `client/src/components/SentimentChart.jsx`
  - Recharts bar chart
  - displays:
    - sentiment score per time point
    - positive/negative/neutral coloring
  - shares `syncId="market-view"` with the price chart
  - supports loading and empty states

- `client/src/components/SignalMarkers.jsx`
  - currently still a placeholder component
  - returns `null`
  - not used as the active signal rendering path because markers are drawn directly inside `PriceChart.jsx`

### Frontend styling files

- `client/src/index.css`
  - global theme variables
  - typography
  - scrollbar styling
  - dark visual system

- `client/src/App.css`
  - root app background and text colors

- `client/src/pages/Dashboard.css`
  - page spacing
  - connection banners
  - demo-state banner
  - charts grid
  - responsive layout
  - phase chips

- `client/src/components/Navbar.css`
  - sticky top navbar
  - gradient branding
  - pulse status dot animation

- `client/src/components/StatsPanel.css`
  - stat card grid and hover treatment

- `client/src/components/PriceChart.css`
  - chart cards
  - empty states
  - tooltip styling
  - chart body layout

### Frontend assets

- `client/public/favicon.svg`
- `client/public/icons.svg`
- `client/src/assets/hero.png`
- `client/src/assets/react.svg`
- `client/src/assets/vite.svg`

### Frontend build/config files

- `client/package.json`
  - scripts:
    - `dev`
    - `build`
    - `lint`
    - `preview`
- `client/vite.config.js`
  - currently only enables the React plugin
  - no proxy is configured
- `client/index.html`
  - basic Vite HTML shell
  - title is still `client`
- `client/README.md`
  - default Vite React template README
  - not yet customized for this project

## 7. Backend Structure and Behavior

### Main backend entry

- `server/src/index.js`
  - loads environment variables
  - creates Express app
  - enables CORS
  - enables JSON body parsing
  - mounts API routers:
    - `/api/prices`
    - `/api/sentiment`
    - `/api/backtest`
  - exposes:
    - `GET /api/health`
    - `GET /api/jobs/status`
  - starts cron initialization on server boot

### Database configuration

- `server/src/config/db.js`
  - creates PostgreSQL pool via `pg`
  - uses `process.env.DATABASE_URL`
  - uses SSL with `rejectUnauthorized: false`
  - tests DB connection on startup with `SELECT NOW()`

### Database schema

- `server/src/config/schema.sql`
  - defines two tables:
    - `crypto_prices`
    - `sentiment_logs`

#### `crypto_prices`

Columns:

- `id`
- `symbol`
- `time`
- `open`
- `high`
- `low`
- `close`
- `volume`

Constraints and index:

- primary key on `id`
- unique constraint on `(symbol, time)`
- index `idx_prices_symbol_time`

#### `sentiment_logs`

Columns:

- `id`
- `time`
- `source`
- `headline`
- `sentiment_label`
- `confidence`

Constraints and index:

- primary key on `id`
- unique constraint on `(time, headline)`
- index `idx_sentiment_time`

### Migration script

- `server/src/scripts/seed.js`
  - loads `.env`
  - reads `schema.sql`
  - executes schema against the configured database
  - used by:
    - `npm run migrate`

## 8. Implemented Backend Routes

### Health

- `GET /api/health`
  - verifies database connectivity with `SELECT NOW()`
  - returns:
    - `status`
    - `db`
    - `timestamp`

### Job status

- `GET /api/jobs/status`
  - returns current cron/job state from the scheduler module

### Price routes

File:

- `server/src/routes/prices.js`

Endpoints:

- `POST /api/prices/ingest`
  - input:
    - `symbol`
    - `interval`
    - `startDate`
    - `endDate`
  - validates dates
  - fetches Binance historical candles
  - inserts into `crypto_prices`
  - uses chunked inserts
  - uses `ON CONFLICT (symbol, time) DO NOTHING`

- `GET /api/prices`
  - optional query params:
    - `symbol`
    - `from`
    - `to`
  - returns stored price rows ordered by time ascending

### Sentiment routes

File:

- `server/src/routes/sentiment.js`

Endpoints:

- `POST /api/sentiment/ingest`
  - input:
    - `subreddits`
    - `sort`
    - `limit`
  - fetches Reddit posts via `redditService`
  - inserts into `sentiment_logs`
  - stores raw rows with:
    - `sentiment_label = NULL`
    - `confidence = NULL`

- `POST /api/sentiment/analyze`
  - selects unlabeled headlines from `sentiment_logs`
  - sends headlines to Python FinBERT pipeline
  - updates `sentiment_label` and `confidence`

- `GET /api/sentiment`
  - optional query params:
    - `source`
    - `from`
    - `to`
    - `limit`
  - returns stored sentiment rows ordered by time descending

### Backtest route

File:

- `server/src/routes/backtest.js`

Endpoint:

- `GET /api/backtest`
  - query param:
    - `symbol` (default `BTCUSDT`)
  - returns:
    - `symbol`
    - `trades`
    - `stats`
    - `series`

## 9. Implemented Backend Services

### Binance service

File:

- `server/src/services/binanceService.js`

Responsibilities:

- fetch one Binance candle batch
- fetch full historical ranges by paging through 1000-row API limits
- validate supported intervals
- parse API response into normalized candle objects

Important details:

- uses `fetch`
- API endpoint:
  - `https://api.binance.com/api/v3/klines`
- supports intervals:
  - `1m`
  - `3m`
  - `5m`
  - `15m`
  - `30m`
  - `1h`
  - `2h`
  - `4h`
  - `6h`
  - `8h`
  - `12h`
  - `1d`
  - `3d`
  - `1w`

### Reddit service

File:

- `server/src/services/redditService.js`

Responsibilities:

- fetch posts from Reddit public `.json` endpoints
- normalize sort and limit
- enforce IPv4 DNS lookup for more reliable networking
- parse Reddit JSON response into:
  - `title`
  - `created_utc`
  - `subreddit`

Important details:

- uses Node `https`
- custom `User-Agent`:
  - `CryptoSentinel/1.0 (development contact: local-app)`
- supported sorts:
  - `top`
  - `hot`
  - `new`
  - `rising`

### Sentiment service

File:

- `server/src/services/sentimentService.js`

Responsibilities:

- resolve Python executable path
- spawn Python process
- pass headlines over stdin
- receive JSON predictions from stdout
- surface process errors and parse errors cleanly

Important details:

- prefers explicit `PYTHON_PATH` if set
- on Windows, also checks:
  - `LOCALAPPDATA\Programs\Python\Python312\python.exe`
- falls back to `python`

### Backtest service

File:

- `server/src/services/backtestService.js`

Responsibilities:

- join stored price data with aggregated daily sentiment
- compute rolling MA50 inside PostgreSQL using window functions
- implement trading rules
- produce:
  - trade log
  - stats
  - chart-ready time series

Trading model currently implemented:

- start capital: `10000`
- buy rule:
  - MA50 trending up
  - and sentiment labeled `positive`
- sell rule:
  - MA50 trending down
  - or sentiment labeled `negative`

Statistics returned:

- ROI
- win rate
- max drawdown
- trade count
- final equity

Series returned per point:

- `time`
- `close`
- `ma50`
- `sentimentLabel`
- `sentimentScore`
- `signal`
- `equity`

## 10. Scheduler / Cron System

File:

- `server/src/jobs/cron.js`

Current cron capabilities:

- scheduled ETL initialization through `node-cron`
- configurable schedule from env
- cron enable/disable support
- in-memory job status tracking

Tracked job categories:

- `priceIngestion`
- `redditIngestion`
- `sentimentAnalysis`

Implemented scheduled actions:

- price ingestion for yesterday’s UTC range
- Reddit ingestion for configured subreddits
- sentiment analysis for pending unlabeled headlines

Exposed status fields include:

- schedule
- enabled
- initialized time
- last pipeline run
- last run/success/error per job category
- counts for fetched/inserted/analyzed work

## 11. Python ML Layer

File:

- `ml/sentiment.py`

Behavior:

- reads JSON array of headlines from stdin
- imports `transformers.pipeline`
- loads `ProsusAI/finbert`
- scores each headline
- emits JSON array:
  - `headline`
  - `label`
  - `score`

Current implementation notes:

- truncates each headline to 512 chars
- returns an error JSON payload if `transformers` is missing

Dependencies:

- listed in `ml/requirements.txt`
  - `transformers`
  - `torch`

## 12. Environment Variables and Config

Documented in:

- `server/.env.example`

Variables currently expected:

- `DATABASE_URL`
  - PostgreSQL connection string
- `PORT`
  - backend server port
- `PYTHON_PATH`
  - explicit Python executable path for Windows/local environments
- `CRON_ENABLED`
  - enables/disables cron scheduler
- `ETL_CRON_SCHEDULE`
  - cron expression for scheduled ETL
- `CRON_PRICE_SYMBOL`
  - symbol used by scheduled price ingestion
- `CRON_PRICE_INTERVAL`
  - interval used by scheduled price ingestion
- `CRON_SUBREDDITS`
  - comma-separated subreddits for scheduled Reddit ingestion
- `CRON_REDDIT_SORT`
  - scheduled Reddit sort mode
- `CRON_REDDIT_LIMIT`
  - scheduled Reddit fetch size
- `CRON_ANALYZE_LIMIT`
  - number of pending headlines to analyze per run

## 13. Current Known Implementation State

Based on `PROGRESS.md` and the codebase:

### Completed

- Phase 0
  - scaffold
- Phase 1
  - DB connection and schema
- Phase 2
  - Binance ingestion
- Phase 3
  - Reddit ingestion
- Phase 5
  - FinBERT sentiment analysis integration

### Implemented but still marked in progress

- Phase 4
  - cron scheduler
- Phase 6
  - backtesting engine
- Phase 7
  - dashboard charts and visualization

### Pending

- Phase 8
  - final polish and documentation

## 14. Known Gaps / Incomplete Areas

- Root project `README.md`
  - not present in the repo root
- `client/README.md`
  - still default Vite template content
- `SignalMarkers.jsx`
  - still placeholder
- Vite proxy
  - not configured
- backend uses direct absolute API base URL in the frontend:
  - `http://localhost:5000/api`
- no automated tests are present
- no TypeScript
- no Docker setup
- no authentication
- no Redis/cache layer
- no FastAPI microservice
- no RL training environment

## 15. Operational / Runtime Notes

- The code and progress docs mention intermittent Neon DNS resolution/network issues during verification
- Dashboard includes demo chart data fallback when live backtest fetch fails
- Frontend can build even when live backend data is unavailable
- Backend and ML layers are designed to run locally on Windows

## 16. Summary

This repository contains a multi-layer crypto analytics application composed of:

- a React dashboard frontend
- a Node/Express backend
- a PostgreSQL/Neon data store
- a Python FinBERT NLP pipeline
- scheduled ETL orchestration
- a rule-based backtesting engine

The project is beyond initial scaffolding and already includes real implementations for:

- price ingestion
- Reddit ingestion
- sentiment analysis
- scheduled orchestration logic
- backtest route/service logic
- frontend charts

The remaining work is mostly around:

- reliable live verification
- final polish
- documentation completion
- optional future productionization or ML-service expansion
