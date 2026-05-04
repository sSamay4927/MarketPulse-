# AI-Augmented Backtesting & Sentiment Engine — Phased Development Plan

A comprehensive, phase-by-phase build plan for a crypto backtesting dashboard with sentiment analysis. Each phase produces a **runnable, testable increment** so no phase breaks an incomplete prior phase. All technologies and data sources are **100% free**.

---

## Execution Status Snapshot

As of March 28, 2026:
- Completed: Phase 1 (Foundation: server + Neon connection)
- Completed: Phase 2 (Schema + migrations)
- Completed: Phase 3 (Binance price ingestion)
- Completed: Phase 4 (Reddit headline ingestion)
- Completed: Phase 6 (FinBERT sentiment integration)
- In progress: Phase 5 (Scheduled ETL jobs, code implemented and awaiting full runtime verification)
- In progress: Phase 7 (Backtesting engine, code implemented and awaiting full runtime verification)
- In progress: Phase 9 (Frontend charts and visualization, build verified and awaiting full live-data validation)
- Next active target after verification: Phase 10 (Polish and documentation)

---

## Tech Stack Summary (All Free)

| Layer | Technology | Why |
|---|---|---|
| Backend API | Node.js + Express | Fast, minimalist, great ecosystem |
| Database | PostgreSQL (Neon free tier) | Free managed Postgres, 0.5 GB |
| Scheduler | node-cron | In-process cron jobs |
| ML / NLP | Python + Hugging Face Transformers (FinBERT) | Free local model, no API keys |
| Frontend | React (Vite) | Fast dev, rich charting ecosystem |
| Charts | Recharts | Free, React-native, D3 under hood |
| Data: Prices | Binance REST API (`/api/v3/klines`) | Free, no auth for public market data |
| Data: Sentiment | Reddit public `.json` endpoints | Free, no OAuth needed |

---

## Project Folder Structure (Target End-State)

```
PROJECT-4/
├── server/                    # Node.js backend
│   ├── src/
│   │   ├── index.js           # Express entry point
│   │   ├── config/
│   │   │   └── db.js          # PostgreSQL connection pool (pg)
│   │   ├── routes/
│   │   │   ├── prices.js      # /api/prices endpoints
│   │   │   ├── sentiment.js   # /api/sentiment endpoints
│   │   │   └── backtest.js    # /api/backtest endpoint
│   │   ├── services/
│   │   │   ├── binanceService.js   # Fetch klines from Binance
│   │   │   ├── redditService.js    # Fetch posts from Reddit .json
│   │   │   ├── sentimentService.js # Spawn Python FinBERT script
│   │   │   └── backtestService.js  # Run backtest logic
│   │   ├── jobs/
│   │   │   └── cron.js        # node-cron scheduled ETL jobs
│   │   └── scripts/
│   │       └── seed.js        # One-time historical data seeder
│   ├── package.json
│   └── .env                   # DB connection string, config
├── ml/                        # Python sentiment analysis
│   ├── sentiment.py           # FinBERT pipeline script
│   └── requirements.txt       # transformers, torch
├── client/                    # React frontend (Vite)
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── pages/
│   │   │   └── Dashboard.jsx  # Main dashboard page
│   │   ├── components/
│   │   │   ├── PriceChart.jsx       # Candlestick / line chart
│   │   │   ├── SentimentChart.jsx   # Sentiment bar chart
│   │   │   ├── SignalMarkers.jsx    # Buy/Sell overlays
│   │   │   ├── StatsPanel.jsx       # ROI, Win/Loss, Drawdown
│   │   │   └── Navbar.jsx
│   │   ├── services/
│   │   │   └── api.js         # Axios/fetch wrapper
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── deep-research-report.md    # Original research doc (existing)
└── README.md
```

---

## Phase 1 — Foundation: Project Scaffold, Express Server & Database Connection

**Goal:** A running Express server that connects to a Neon PostgreSQL database and responds to a health-check endpoint. This is the skeleton everything else attaches to.

**Deliverables:**
- `server/` folder with Express app, env config, and `pg` pool
- `.env` with Neon connection string
- `GET /api/health` → `{ status: "ok", db: "connected" }`

**Steps:**
1. `npm init -y` inside `server/`, install `express`, `pg`, `dotenv`, `cors`
2. Create `src/index.js` — Express app listening on port 5000, CORS enabled
3. Create `src/config/db.js` — `pg.Pool` using `DATABASE_URL` from `.env`
4. Create `GET /api/health` that queries `SELECT NOW()` to verify DB connectivity
5. Create `.env.example` with placeholder `DATABASE_URL`

**Test:** Run `node src/index.js`, hit `http://localhost:5000/api/health` — should return JSON with DB timestamp.

> [!IMPORTANT]
> The user must create a free Neon (https://neon.tech) PostgreSQL database and paste the connection string into `server/.env` before this phase can be verified.

---

## Phase 2 — Database Schema & Migrations

**Goal:** Create the `crypto_prices` and `sentiment_logs` tables with proper indexes. Demonstrate advanced Postgres features (indexes, constraints).

**Deliverables:**
- SQL migration file (`server/src/config/schema.sql`)
- A seed script (`server/src/scripts/seed.js`) that runs the migration

**Schema:**

```sql
-- crypto_prices
CREATE TABLE IF NOT EXISTS crypto_prices (
  id          SERIAL PRIMARY KEY,
  symbol      VARCHAR(20)    NOT NULL DEFAULT 'BTCUSDT',
  time        TIMESTAMPTZ    NOT NULL,
  open        NUMERIC(18,8)  NOT NULL,
  high        NUMERIC(18,8)  NOT NULL,
  low         NUMERIC(18,8)  NOT NULL,
  close       NUMERIC(18,8)  NOT NULL,
  volume      NUMERIC(24,8)  NOT NULL,
  UNIQUE(symbol, time)
);
CREATE INDEX IF NOT EXISTS idx_prices_symbol_time ON crypto_prices(symbol, time);

-- sentiment_logs
CREATE TABLE IF NOT EXISTS sentiment_logs (
  id               SERIAL PRIMARY KEY,
  time             TIMESTAMPTZ    NOT NULL,
  source           VARCHAR(100)   NOT NULL,
  headline         TEXT           NOT NULL,
  sentiment_label  VARCHAR(20),
  confidence       NUMERIC(5,4),
  UNIQUE(time, headline)
);
CREATE INDEX IF NOT EXISTS idx_sentiment_time ON sentiment_logs(time);
```

**Steps:**
1. Create `server/src/config/schema.sql` with the above DDL
2. Create `server/src/scripts/seed.js` that reads the SQL file and executes it against the pool
3. Add an `npm run migrate` script in `package.json`

**Test:** Run `npm run migrate`, then connect to Neon dashboard and verify both tables and indexes exist.

---

## Phase 3 — Data Ingestion: Binance Price Fetcher

**Goal:** A service + API route that fetches historical OHLCV candles from Binance and stores them in `crypto_prices`. No auth needed.

**Deliverables:**
- `server/src/services/binanceService.js`
- `server/src/routes/prices.js`
- `POST /api/prices/ingest` endpoint

**Steps:**
1. Create `binanceService.js`:
   - Function `fetchKlines(symbol, interval, startTime, endTime)` → calls `https://api.binance.com/api/v3/klines`
   - Parses response into `{ time, open, high, low, close, volume }` objects
   - Uses `node-fetch` or built-in `fetch` (Node 18+)
2. Create `prices.js` route:
   - `POST /api/prices/ingest` — accepts `{ symbol, interval, startDate, endDate }`
   - Calls `binanceService`, loops in batches of 1000 (Binance limit), inserts into DB with `ON CONFLICT DO NOTHING`
   - `GET /api/prices?symbol=BTCUSDT&from=...&to=...` — returns stored price data
3. Register route in `index.js`

**Test:** `POST /api/prices/ingest` with `{ "symbol": "BTCUSDT", "interval": "1d", "startDate": "2024-01-01", "endDate": "2024-12-31" }` → verify rows appear in `crypto_prices` via `GET /api/prices`.

---

## Phase 4 — Data Ingestion: Reddit Headline Fetcher

**Goal:** Fetch top posts from crypto subreddits via Reddit's free `.json` endpoints and store raw headlines in `sentiment_logs` (sentiment fields left null for now).

**Deliverables:**
- `server/src/services/redditService.js`
- `server/src/routes/sentiment.js`
- `POST /api/sentiment/ingest` endpoint

**Steps:**
1. Create `redditService.js`:
   - Function `fetchSubredditPosts(subreddit, sort, limit)` → calls `https://www.reddit.com/r/{subreddit}/{sort}.json?limit={limit}`
   - Sets a custom `User-Agent` header (Reddit blocks default agents)
   - Parses `data.children[].data` → extracts `title`, `created_utc`, subreddit name
2. Create `sentiment.js` route:
   - `POST /api/sentiment/ingest` — accepts `{ subreddits: ["Bitcoin","CryptoCurrency"], sort: "top", limit: 100 }`
   - Calls `redditService`, inserts into `sentiment_logs` with `sentiment_label = NULL`, `confidence = NULL`
   - `GET /api/sentiment` — returns stored sentiment rows
3. Register route in `index.js`

**Test:** `POST /api/sentiment/ingest` with `{ "subreddits": ["Bitcoin"], "sort": "top", "limit": 25 }` → verify rows in `sentiment_logs` via `GET /api/sentiment`.

---

## Phase 5 — Scheduled ETL Jobs (node-cron)

**Goal:** Automate price and sentiment ingestion on a schedule so data stays fresh without manual triggers.

**Deliverables:**
- `server/src/jobs/cron.js`
- Cron integrated into server startup

**Steps:**
1. Install `node-cron`
2. Create `cron.js`:
   - Daily job (e.g. `0 0 * * *`) — fetches yesterday's Binance candle and Reddit posts, runs both ingest services
   - Logs job execution timestamps
3. Import and start cron in `index.js` (only in non-test environments)
4. Add a `GET /api/jobs/status` endpoint that returns last-run timestamps

**Test:** Temporarily set cron to run every minute (`* * * * *`), observe logs confirming data fetch. Reset to daily after confirming.

---

## Phase 6 — ML Sentiment Analysis (Python + FinBERT)

**Goal:** A Python script that accepts headlines via stdin/args and returns FinBERT sentiment labels+scores. Node calls it via `child_process.spawn`.

**Deliverables:**
- `ml/sentiment.py`
- `ml/requirements.txt`
- `server/src/services/sentimentService.js`
- `POST /api/sentiment/analyze` endpoint

**Steps:**
1. Create `ml/requirements.txt`: `transformers`, `torch` (CPU-only)
2. Create `ml/sentiment.py`:
   - Reads JSON array of headlines from stdin
   - Loads `ProsusAI/finbert` via `pipeline("sentiment-analysis")`
   - Outputs JSON array of `{ headline, label, score }`
3. Create `sentimentService.js`:
   - Function `analyzeSentiment(headlines)` → spawns `python ml/sentiment.py`, pipes headlines as JSON via stdin, collects stdout JSON
4. Add to `sentiment.js` route:
   - `POST /api/sentiment/analyze` — fetches unanalyzed rows from `sentiment_logs` (where `sentiment_label IS NULL`), sends headlines to Python, updates rows with results
5. Optionally integrate into the daily cron job (after Reddit ingest, run analysis)

> [!IMPORTANT]
> The user must have Python 3.8+ installed and run `pip install -r ml/requirements.txt`. The first run downloads the FinBERT model (~400 MB). A machine with at least 4 GB RAM is recommended.

**Test:** Insert a few test headlines manually, call `POST /api/sentiment/analyze`, verify `sentiment_label` and `confidence` columns are now populated.

---

## Phase 7 — Backtesting Engine (SQL + JS Logic)

**Goal:** An API endpoint that runs a backtest: computes 50-day moving average via SQL window functions, joins with sentiment, and runs a buy/sell algo in JS. Returns trade signals + performance stats.

**Deliverables:**
- `server/src/services/backtestService.js`
- `server/src/routes/backtest.js`
- `GET /api/backtest` endpoint

**Steps:**
1. Create `backtestService.js`:
   - SQL query with window function for 50-day MA:
     ```sql
     SELECT p.time, p.close, 
            AVG(p.close) OVER (ORDER BY p.time ROWS BETWEEN 49 PRECEDING AND CURRENT ROW) AS ma50,
            s.sentiment_label
     FROM crypto_prices p
     LEFT JOIN sentiment_logs s ON DATE(p.time) = DATE(s.time)
     WHERE p.symbol = $1
     ORDER BY p.time;
     ```
   - JS loop over query results implementing the trading rule:
     - **BUY** when `ma50` is trending up (today > yesterday) AND `sentiment_label = 'POSITIVE'`
     - **SELL** when `ma50` is trending down OR `sentiment_label = 'NEGATIVE'`
   - Track portfolio: entry price, running P/L, trade log
   - Compute stats: total ROI, win/loss ratio, max drawdown, trade count
2. Create `backtest.js` route:
   - `GET /api/backtest?symbol=BTCUSDT` — runs the service and returns `{ trades: [...], stats: { roi, winRate, maxDrawdown, tradeCount } }`
3. Register route in `index.js`

**Test:** Ensure at least 60+ days of price data and some sentiment data exist. Call `GET /api/backtest?symbol=BTCUSDT` → verify response has `trades` array and `stats` object with numeric values.

---

## Phase 8 — Frontend: React App Scaffold & Dashboard Layout

**Goal:** A running React (Vite) app with a polished dashboard shell — navbar, dark theme, card layout — fetching data from the backend. No charts yet, just the skeleton + API integration.

**Deliverables:**
- `client/` folder scaffolded via Vite
- Dashboard page with Navbar, stat cards, and placeholder chart areas
- API service layer (`client/src/services/api.js`)

**Steps:**
1. Scaffold: `npx -y create-vite@latest ./ -- --template react` inside `client/`
2. Install `axios`, `recharts`
3. Create `api.js` with functions: `getBacktestData(symbol)`, `getPrices(symbol)`, `getSentiment()`
4. Create `Navbar.jsx` — dark themed, app name, symbol selector
5. Create `Dashboard.jsx` — grid layout with card containers for: Price Chart, Sentiment Chart, Stats Panel
6. Create `StatsPanel.jsx` — displays ROI, win rate, drawdown, trade count (from API)
7. Style with CSS variables (dark mode: `--bg: #0f0f23`, `--card-bg: #1a1a3e`, `--accent: #00d4ff`)
8. Set up Vite proxy to `http://localhost:5000` for API calls

**Test:** Run `npm run dev` in `client/`, verify the dashboard renders with stat cards showing data fetched from the backend.

---

## Phase 9 — Frontend: Interactive Charts (Price + Sentiment + Signals)

**Goal:** Render a candlestick-style price chart with the 50-day MA line, a sentiment bar chart aligned by date below it, and buy/sell signal markers overlaid on the price chart.

**Deliverables:**
- `PriceChart.jsx` — line/area chart of close prices + MA50 line
- `SentimentChart.jsx` — bar chart (+1 positive, -1 negative, 0 neutral)
- `SignalMarkers.jsx` — buy/sell dots on the price chart

**Steps:**
1. `PriceChart.jsx`:
   - Recharts `ComposedChart` with `Area` for close price, `Line` for MA50
   - Tooltip showing date, close, MA50
   - Custom dots for buy (green ▲) and sell (red ▼) signals from backtest data
2. `SentimentChart.jsx`:
   - Recharts `BarChart` with sentiment scores mapped to +1/0/-1
   - Color coded: green (positive), red (negative), gray (neutral)
   - Synced X-axis with price chart via shared date domain
3. `SignalMarkers.jsx`:
   - Abstracted component for rendering custom reference dots on the price chart at signal dates
4. Wire everything in `Dashboard.jsx` — fetch backtest data once, pass to all chart components
5. Add loading states and error handling

**Test:** Load the dashboard with real backtest data. Verify price chart renders with MA50 line, sentiment bars appear below, and buy/sell markers are visible at correct dates.

---

## Phase 10 — Polish, Documentation & Demo Readiness

**Goal:** Final polish — responsive design, README documentation, and a clean demo-ready state.

**Deliverables:**
- Responsive CSS for mobile/tablet
- Comprehensive `README.md`
- Error boundaries and graceful fallbacks in the frontend

**Steps:**
1. Add CSS media queries for responsive chart sizing
2. Add loading skeletons / spinners for data fetching
3. Add error boundary component for chart rendering failures
4. Write `README.md`:
   - Architecture diagram (text-based, using the folder structure)
   - Setup instructions (Neon DB, Python env, Node env)
   - How to run (backend + frontend)
   - API documentation for all endpoints
   - Screenshots section (to be filled after demo)
   - "100% Free Stack" callout — all data sources and tools are free
5. Add `npm run dev` scripts for concurrent server+client startup (using `concurrently` if desired)
6. Final code cleanup: remove console logs, add JSDoc comments to services

**Test:** Full end-to-end walkthrough: start server → run migration → ingest prices → ingest Reddit → analyze sentiment → run backtest → see dashboard with charts, signals, and stats.

---

## Phase Dependency Graph

```mermaid
graph TD
    P1[Phase 1: Server + DB Connection] --> P2[Phase 2: Schema & Migrations]
    P2 --> P3[Phase 3: Binance Price Ingestion]
    P2 --> P4[Phase 4: Reddit Headline Ingestion]
    P3 --> P5[Phase 5: Cron Scheduler]
    P4 --> P5
    P4 --> P6[Phase 6: FinBERT Sentiment ML]
    P3 --> P7[Phase 7: Backtest Engine]
    P6 --> P7
    P1 --> P8[Phase 8: React Scaffold + Dashboard]
    P7 --> P9[Phase 9: Charts & Visualization]
    P8 --> P9
    P9 --> P10[Phase 10: Polish & Docs]
```

## Verification Plan

### Automated Tests (Per Phase)
Each phase includes a manual smoke test via API calls or browser verification as described in the **Test** section of each phase above. The overall verification strategy is:

| Phase | Verification Method |
|---|---|
| 1 | `curl http://localhost:5000/api/health` → JSON with DB time |
| 2 | Check Neon dashboard for tables + indexes |
| 3 | `curl -X POST .../api/prices/ingest` then `GET /api/prices` |
| 4 | `curl -X POST .../api/sentiment/ingest` then `GET /api/sentiment` |
| 5 | Set cron to `* * * * *`, watch server logs |
| 6 | `curl -X POST .../api/sentiment/analyze` → check DB for labels |
| 7 | `curl .../api/backtest?symbol=BTCUSDT` → trades + stats JSON |
| 8 | `npm run dev` in client → dashboard renders with cards |
| 9 | Dashboard shows price chart, sentiment bars, signal markers |
| 10 | Full E2E walkthrough, responsive check, README review |

### Manual Verification
- After Phase 9, visually inspect the dashboard in a browser to confirm charts render correctly with real data
- After Phase 10, ask the user to follow the README setup instructions on a clean checkout to validate documentation accuracy

> [!NOTE]
> Each phase is self-contained and testable. You can stop after any phase and have a working (partial) system. No phase leaves broken code — each builds on a verified prior phase.
