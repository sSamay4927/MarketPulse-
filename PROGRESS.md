# ðŸš€ CryptoSentinel â€” Development Progress

> AI-Augmented Backtesting & Sentiment Engine  
> Last Updated: March 28, 2026 (Phase 7 implementation added)

---

## Overall Status: ðŸŸ¡ Phase 4 In Progress

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 0 | Full Project Scaffold | âœ… Complete |
| Phase 1 | DB Connection & Schema | âœ… Complete |
| Phase 2 | Binance Price Ingestion | âœ… Complete |
| Phase 3 | Reddit Headline Ingestion | âœ… Complete |
| Phase 4 | Cron Scheduler | ðŸŸ¡ In Progress |
| Phase 5 | FinBERT Sentiment ML | âœ… Complete |
| Phase 6 | Backtesting Engine | ðŸŸ¡ In Progress |
| Phase 7 | Dashboard Charts & Visualization | ðŸŸ¡ In Progress |
| Phase 8 | Polish & Documentation | â¬œ Pending |

---

## âœ… Phase 0 â€” Full Project Scaffold (COMPLETE)

**What was done:**
- Scaffolded **React (Vite)** frontend in `client/`
  - Dashboard page with Navbar, StatsPanel, PriceChart, SentimentChart components
  - Dark-themed premium UI with CSS custom properties
  - Axios API service layer pre-wired to all backend endpoints
  - Verified running at `http://localhost:5173/`
- Scaffolded **Node.js/Express** backend in `server/`
  - Express entry point with CORS, JSON parsing, health-check endpoint
  - PostgreSQL connection pool (`pg`) in `config/db.js`
  - Database schema SQL (`config/schema.sql`) for `crypto_prices` and `sentiment_logs` tables
  - Placeholder routes: `/api/prices`, `/api/sentiment`, `/api/backtest`
  - Placeholder services: `binanceService`, `redditService`, `sentimentService`, `backtestService`
  - Cron job module placeholder
  - Migration script (`scripts/seed.js`)
- Scaffolded **Python ML** folder in `ml/`
  - `sentiment.py` â€” FinBERT pipeline (reads stdin JSON, outputs labeled JSON)
  - `requirements.txt` â€” transformers, torch

**Files Created:**
```
client/src/App.jsx, App.css, index.css, main.jsx
client/src/pages/Dashboard.jsx, Dashboard.css
client/src/components/Navbar.jsx, Navbar.css
client/src/components/StatsPanel.jsx, StatsPanel.css
client/src/components/PriceChart.jsx, PriceChart.css
client/src/components/SentimentChart.jsx
client/src/components/SignalMarkers.jsx
client/src/services/api.js
server/src/index.js
server/src/config/db.js, schema.sql
server/src/routes/prices.js, sentiment.js, backtest.js
server/src/services/binanceService.js, redditService.js, sentimentService.js, backtestService.js
server/src/jobs/cron.js
server/src/scripts/seed.js
server/.env, .env.example
ml/sentiment.py, requirements.txt
```

---

## ðŸŸ¡ Phase 1 â€” DB Connection & Schema (COMPLETE)

**What was done:**
- Set up free Neon PostgreSQL account (project: `project_1`, region: Asia Pacific Singapore)
- Configured `server/.env` with Neon `DATABASE_URL`
- Implemented `binanceService.js` to fetch OHLCV candles from Binance API
- Implemented `prices.js` routes with `POST /ingest` and `GET /` endpoints
- Switched to a working network and restored Neon hostname resolution
- Confirmed the Neon connection works from the server environment
- Ran `npm run migrate` successfully against Neon
- Verified both `crypto_prices` and `sentiment_logs` tables exist in the public schema

**Resolution update:**
- The original blocker was DNS resolution failure for Neon on the previous network
- After switching networks, the database connection succeeded and the schema migration completed

---

## âœ… Phase 2 â€” Binance Price Ingestion (COMPLETE)

**What was done:**
- Upgraded `binanceService.js` to support paginated historical fetches beyond Binance's 1000-candle limit
- Added interval validation and cursor-based paging for long date ranges
- Updated `prices.js` to validate date inputs before ingestion
- Added chunked inserts into Neon to handle larger batches more safely
- Verified a live fetch of 1,440 hourly `BTCUSDT` candles across a multi-batch range
- Verified sample `BTCUSDT` daily candles were inserted into `crypto_prices`

**Result:**
- Historical Binance ingestion is now working end-to-end with Neon

---

## âœ… Phase 3 â€” Reddit Headline Ingestion (COMPLETE)

**What was done:**
- Implemented `server/src/services/redditService.js` to fetch subreddit posts from Reddit's public `.json` endpoints
- Added a custom `User-Agent` and switched the transport to Node `https` with IPv4 lookup for reliable requests in this environment
- Implemented `POST /api/sentiment/ingest` in `server/src/routes/sentiment.js`
- Implemented `GET /api/sentiment` for reading stored sentiment rows back from Neon
- Added input validation for subreddit arrays, sort mode, and limit values
- Added chunked inserts into `sentiment_logs` with `ON CONFLICT DO NOTHING`
- Verified a live service fetch from `r/Bitcoin`
- Verified end-to-end API ingestion into Neon and successful retrieval of inserted rows

**Result:**
- Raw Reddit headline ingestion is now working end-to-end with Neon

---

## âœ… Phase 5 â€” FinBERT Sentiment ML (COMPLETE)

**What was done:**
- Implemented `server/src/services/sentimentService.js` to spawn the Python FinBERT script from Node
- Implemented `POST /api/sentiment/analyze` in `server/src/routes/sentiment.js`
- Added Windows-friendly Python interpreter resolution for the local environment
- Installed `transformers` and `torch` into the user Python environment from `ml/requirements.txt`
- Verified the standalone `ml/sentiment.py` script with sample headlines
- Verified the API analysis flow updates rows in `sentiment_logs` with labels and confidence scores

**Result:**
- Stored Reddit headlines can now be analyzed and written back into Neon successfully

---

## ðŸŸ¡ Phase 4 â€” Cron Scheduler (IN PROGRESS)

**What was done:**
- Installed `node-cron` in the backend
- Implemented `server/src/jobs/cron.js` with scheduled daily ETL orchestration
- Added cron job status tracking for price ingestion, Reddit ingestion, and sentiment analysis
- Added `GET /api/jobs/status` in `server/src/index.js`
- Added cron-related environment variables to `server/.env.example`
- Verified the cron scheduler initializes and reports status through the API

**Current blocker:**
- A full live `runDailyPipeline()` verification is currently blocked by intermittent Neon DNS resolution failure on the active network
- The scheduler code is in place, but end-to-end runtime verification needs a stable database connection

---

## ðŸŸ¡ Phase 6 â€” Backtesting Engine (IN PROGRESS)

**What was done:**
- Implemented `server/src/services/backtestService.js`
- Added SQL to combine stored price history with daily aggregated sentiment
- Added 50-period moving average calculation inside PostgreSQL using a window function
- Implemented buy/sell trading rules in Node based on MA trend and sentiment direction
- Added portfolio metrics including ROI, win rate, max drawdown, trade count, and final equity
- Implemented `GET /api/backtest` in `server/src/routes/backtest.js`
- Shaped the response to include both `trades` and a `series` array for future charting work

**Current blocker:**
- Live backtest verification is currently blocked by intermittent Neon DNS resolution failure on the active network
- The backtest route and service load successfully, but database-backed execution needs stable DB connectivity again

---

## ðŸŸ¡ Phase 7 â€” Dashboard Charts & Visualization (IN PROGRESS)

**What was done:**
- Replaced the placeholder price panel with a real Recharts price chart in `client/src/components/PriceChart.jsx`
- Added moving-average rendering, synced axes, custom tooltip content, and buy/sell signal markers
- Replaced the placeholder sentiment panel with a real Recharts bar chart in `client/src/components/SentimentChart.jsx`
- Updated `client/src/pages/Dashboard.jsx` to consume the new backtest response shape (`series`, `trades`, `stats`)
- Added an explicit demo-data fallback so the frontend remains usable while live backtest data is unavailable
- Updated chart styling and verified the frontend compiles successfully with `npm run build`

**Current blocker:**
- Full live-data chart verification is still waiting on stable Neon DNS because the backtest route depends on database connectivity
- The frontend chart implementation is complete enough to build and render, but end-to-end live validation is still pending

---

## â¬œ Remaining Pending Work

Ready to continue with:
- Cron scheduling
- Backtesting engine
- Dashboard charts and visualization

---

## Decision Log

| Date | Decision | Reason |
|------|----------|--------|
| Mar 26 | Use `client/server` folder names | Industry standard for frontend/backend separation |
| Mar 26 | Scaffold all 3 layers before starting feature phases | Gives full project frame for AI to work within |
| Mar 27 | Free Neon PostgreSQL for DB | Free tier, managed, no credit card |
| Mar 27 | Connection pooling ON | Better performance, stays within Neon free tier limits |
| Mar 27 | Pending: SQLite vs wait for Neon | Jio ISP blocking neon.tech DNS |
| Mar 28 | Stay on Neon PostgreSQL | Connection works after switching networks |
| Mar 28 | Use Node `https` + IPv4 for Reddit ingestion | More reliable than `fetch` in the current environment |
| Mar 28 | Install ML dependencies with `pip --user` | Avoided Windows site-packages file-lock issues |
| Mar 28 | Cron scheduler implemented before full verification | Runtime check is waiting on stable Neon DNS again |
| Mar 28 | Backtest engine implemented before full verification | Route execution is waiting on stable Neon DNS again |
| Mar 28 | Frontend charts implemented with demo fallback | Kept dashboard development moving despite backend DNS instability |
