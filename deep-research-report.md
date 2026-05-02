# AI-Augmented Backtesting & Sentiment Engine: System Architecture and Development Plan

This design uses entirely free/open-source tools and data sources. The system is built as a modular stack: **Node.js + Express** handles the backend API and ETL logic, **Python** runs the machine learning sentiment analysis, **PostgreSQL** (optionally with a TimescaleDB extension) stores time-series data, and **React** (Vite) is the frontend. Free data sources include the Binance REST API for historical crypto prices and Reddit’s public JSON endpoints for social posts【7†L26-L30】【13†L143-L152】. No paid services or APIs are used; even the ML model (FinBERT) is open-source and runs locally via Hugging Face Transformers. The architecture is as follows:

- **Backend (Node.js/Express):** Serves REST endpoints and orchestrates data flow. It uses [node-cron](https://github.com/kelektiv/node-cron) to schedule periodic ETL jobs【17†L331-L340】. 
- **Database (PostgreSQL):** A free Postgres instance (e.g. Supabase or Neon free tier) stores normalized tables. We can optionally enable [TimescaleDB](https://github.com/timescale/timescaledb) for time-series optimizations【26†L358-L366】. 
- **Machine Learning (Python):** A Python process (called from Node) uses Hugging Face’s Transformers to run FinBERT sentiment analysis on Reddit headlines. The Node backend spawns this Python script via the `child_process` module【44†L37-L42】. 
- **Frontend (React/Vite):** A React app fetches backtest results from the backend and renders interactive charts (e.g. using Recharts or D3)【34†L89-L98】. It displays candlestick charts, sentiment bars, and buy/sell markers. 

## Phase 1: Architecture & Database Setup  

- **Node & Express server:** We choose Node.js with the Express framework for the REST API. Express is a “fast, unopinionated, minimalist web framework for Node.js”【1†L153-L160】, making it ideal for building the backend. The API will serve JSON to the React frontend and handle ETL and backtest logic.  
- **Python integration:** Since Node.js lacks built-in ML libraries, we integrate Python for sentiment analysis. Node’s `child_process` module can spawn Python scripts and stream data in/out【44†L37-L42】. In practice, the Express backend will call a Python script (or microservice) that loads a pre-trained FinBERT model and returns sentiment results. This keeps the ML component flexible and reusable.  
- **React Frontend:** The UI is built with React (bootstrapped via Vite for fast development). React is open-source and integrates well with chart libraries. We will use a free React charting library (e.g. **Recharts** or **D3.js**) for visualization. Recharts “merges D3’s capabilities with React’s simplicity” and is highly customizable【34†L89-L98】.  
- **PostgreSQL Database:** For data storage we use PostgreSQL, a free and open-source RDBMS【1†L162-L169】. We can host it on a free tier (e.g. Supabase’s free plan) or run locally with Docker. Supabase’s free tier offers a Postgres DB (500 MB) with unlimited API access【41†L113-L120】. The schema is optimized for time-series: e.g. partition or index by timestamp, or use TimescaleDB (also free) to create hypertables for scalability【26†L358-L366】.  

## Phase 2: Database Schema & Optimizations  

- **Schema design:** We create two primary tables: `crypto_prices` and `sentiment_logs`. Both share a timestamp column (`time`). A normalized design would separate symbols into another table if needed, but for simplicity we can include a `symbol` field (e.g. `'BTCUSDT'`). Columns for `crypto_prices` include `time`, `symbol`, `open`, `high`, `low`, `close`, `volume`. For `sentiment_logs`: `time`, `source` (e.g. subreddit name), `headline`, `sentiment_label`, `confidence`.  
- **Indexes & partitioning:** Index the `time` column (and `symbol`) for fast queries, e.g. a composite index on (`symbol`,`time`). For high volumes, consider partitioning by time period or using TimescaleDB’s hypertables. TimescaleDB is “a PostgreSQL extension for high-performance real-time analytics on time-series” data【26†L358-L366】. Its hypertable abstraction automates partitioning by time, which accelerates queries and aggregates. (Even without Timescale, PostgreSQL 14+ can use RANGE or LIST partitioning.)  
- **Advanced PostgreSQL:** We plan to leverage window functions and CTEs for analytics. For example, to compute a moving average in SQL: 
  ```sql
  AVG(close_price) OVER (ORDER BY time 
      ROWS BETWEEN 49 PRECEDING AND CURRENT ROW)
    AS ma50
  ``` 
  This is analogous to the 7-day example in SQL【30†L281-L290】. Such queries run entirely in the database. We will use similar window clauses (`LAG`, `AVG OVER`, `NTILE`, etc.) to compute indicators (SMA, rank, etc.) in SQL rather than in application code, demonstrating advanced Postgres usage【30†L281-L290】.  

## Phase 3: Free Data Ingestion (ETL Pipeline)  

- **Scheduled jobs (Node-cron):** We implement ETL triggers in the Node backend using [node-cron](https://github.com/kelektiv/node-cron). This library is “a robust tool for running jobs on schedules defined using cron syntax”【17†L331-L340】. For example, a daily cron at midnight fetches the previous day’s data.  
- **Fetching crypto prices (Binance REST API):** Binance’s public REST API provides OHLCV candlestick data. We use the `/api/v1/klines` (or the newer `/api/v3/klines`) endpoint to retrieve historical data【7†L26-L30】. For example, a GET request like `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&startTime=...&endTime=...` yields JSON arrays of `[openTime, open, high, low, close, volume, ...]`. The Binance API is free for public data (no auth needed for market data), returning JSON on each call【7†L26-L30】. We loop across date ranges to accumulate history and insert into `crypto_prices`.  
- **Fetching social headlines (Reddit JSON):** We also gather sentiment data from Reddit. Reddit’s public endpoints allow fetching subreddit posts by appending `.json` to the URL. For example, `https://reddit.com/r/Bitcoin/top/.json?limit=100&sort=day` returns the top daily posts【13†L143-L152】. The user agent header must be set (Reddit blocks default User-Agents), but no API key or OAuth is needed【13†L154-L160】. As Amit Divekar notes: “To get top-ranked posts instead of new ones, change the URL to `/r/<subreddit>/top.json`. By default you only get 25 posts per request – appending `?limit=100` bumps that to the maximum Reddit allows in a single call”【13†L143-L152】. This method is entirely free and quick: “You don’t need OAuth, you don’t need a developer account, and you don’t need any special libraries to start pulling Reddit data. The `.json` trick works on subreddits, user profiles, search results, [etc.]”【13†L154-L160】.  
- **Transforming and loading:** The Node ETL script processes each batch: parsing the JSON and inserting rows. For Binance, we parse each kline record into the `crypto_prices` table. For Reddit, we extract each post’s timestamp, title, subreddit (as `source`), etc., into `sentiment_logs` (with dummy sentiment for now). With node-cron, this pipeline runs automatically (e.g. daily or hourly) to keep data up-to-date.

## Phase 4: Machine Learning Sentiment Analysis  

- **Installing Transformers:** In the Python environment, we use Hugging Face’s Transformers library (which is free and open-source) to load FinBERT. This requires only installing `transformers` via pip. No cloud API calls – the model runs locally (“edge”) to avoid any usage cost.  
- **Loading FinBERT:** FinBERT (from ProsusAI) is a BERT model fine-tuned on financial sentiment. It outputs three labels (POSITIVE, NEGATIVE, NEUTRAL) for a given text【21†L47-L55】. In Python, we write: 
  ```python
  from transformers import pipeline
  classifier = pipeline("sentiment-analysis", model="ProsusAI/finbert")
  ```
  This one-line approach uses the pipeline abstraction【24†L146-L149】. For example:
  ```python
  result = classifier("Bitcoin prices surge after ETF approval")[0]
  # result might be {'label': 'POSITIVE', 'score': 0.96}
  ``` 
  As the Hugging Face docs show, `pipeline("text-classification")` returns a label/score pair (e.g. `POSITIVE` with ~0.999 score)【24†L146-L149】. FinBERT works the same way for financial text.  
- **Integration with Node:** The Node server sends fetched Reddit headlines to the Python script (via CLI args or stdin). The Python script returns the (label, score) for each headline. Node then takes these results and inserts them into the `sentiment_logs` table along with the timestamp and source. This is an easy way to “call Python from Node”: Node’s [child_process](https://nodejs.org/api/child_process.html) spawns the Python script with arguments【44†L37-L42】.  
- **Storage:** After classification, each row in `sentiment_logs` contains `(time, source, headline, sentiment_label, confidence_score)`. For example: `('2025-09-01', 'Bitcoin', 'BTC ETF prices soared today', 'POSITIVE', 0.95)`. All components here are free: Reddit data is free, Transformers and FinBERT are free, Python is free.

## Phase 5: Backtesting Engine (SQL & Algorithm)  

- **Database queries:** We write SQL queries to compute indicators and join data. For instance, calculate a 50-day moving average with a window function:
  ```sql
  SELECT time, close_price, 
         AVG(close_price) OVER (ORDER BY time 
             ROWS BETWEEN 49 PRECEDING AND CURRENT ROW) AS ma50
  FROM crypto_prices
  WHERE symbol = 'BTCUSDT';
  ```
  This is analogous to the 7-day example from Crunchy Data【30†L281-L290】. Using SQL window functions offloads computation to the database. We will also join this result with sentiment by date: for example, 
  ```sql
  SELECT p.time, p.close_price, p.ma50, s.sentiment_label
  FROM (
    -- subquery computing ma50 per day 
  ) p
  LEFT JOIN sentiment_logs s 
    ON p.time = s.time
  ORDER BY p.time;
  ``` 
  This endpoint (`/api/backtest`) returns combined rows for each date.  
- **Trading logic (backend loop):** In JavaScript (Node), we iterate through the rows from the above query. We implement a simple rule: **if the 50-day MA is trending upward (e.g. today’s MA > yesterday’s MA) AND the sentiment for today is POSITIVE, we record a “Buy” signal**. We track a running “portfolio” state to simulate trades (entry price, exit price, profits). This loop is pure JS logic, using the data from SQL. By iterating in Node, we avoid rewriting complex control flow in SQL, keeping the database focused on sets/aggregations and the application on algorithmic logic.  
- **Window function example:** As demonstrated in the Rolling Average section, PostgreSQL can compute moving averages with a query like:
  > ```sql
  > AVG(daily_total_sales) OVER (ORDER BY sales_date ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)
  > ```【30†L281-L290】.  
  We use the same pattern for 50 days: `ROWS BETWEEN 49 PRECEDING AND CURRENT ROW`. Window functions (AVG, LAG, LEAD, RANK, NTILE, etc.) provide powerful built-in analytics【30†L281-L290】.  
- **Performance metrics:** While backtesting, we track statistics (total ROI, win/loss ratio, drawdowns). Those can be computed in JS or via SQL aggregates. For example, SQL could compute overall gain from buy/sell signals, but it’s simpler to tally in Node once signals are identified.

## Phase 6: Frontend Visualization & Analytics  

- **Interactive Charts:** The React app fetches the backtest data and renders charts. We use a React chart library (Recharts or D3). Ably’s blog notes Recharts “merges D3’s power with React’s simplicity” and is “highly customizable” for finance charts【34†L89-L98】. Alternatively, plain **D3.js** offers “unparalleled flexibility” for custom visualizations【34†L68-L77】. Either choice is free to use.  
- **Dual-axis display:** We will show the candlestick chart of cryptocurrency price (e.g. using a candlestick/ohlcv component) and below it a bar chart of “sentiment score” (e.g. +1 for positive, -1 for negative, 0 for neutral). React allows us to overlay components; for instance, we can stack a sentiment bar chart under the price chart, aligned by date.  
- **Buy/Sell markers:** On the price chart, we draw markers (e.g. green up-arrow for buy, red down-arrow for sell) at the dates our algorithm signaled. Recharts/VisX support custom markers or annotations. For example, in Recharts we can add a customized dot or reference line at a given index. These markers are purely visual cues from our backtest data.  
- **Dashboard stats:** A React component shows overall results: e.g. “Total ROI: +12.3%”, “Win/Loss ratio: 7/3”, “Max Drawdown: -8.5%”. These can be calculated either in the backend (SQL or JS) or in the frontend once receiving trade P/L data. Using a charting library and React hooks, the UI stays responsive and interactive.  

## Phase 7: Deployment, Tools & Documentation  

- **Free Infrastructure:** We emphasize cost-efficiency. The entire stack can be deployed on free tiers. For example, host Node on a free tier like Render, Vercel, or a small EC2 free instance; use Supabase/Neon free Postgres; serve React via Netlify or Vercel. All software (Node, Python, React, Postgres, Transformers) is open-source.  
- **Dockerization:** For consistency, containerize the services. A `docker-compose.yml` could run: Node/Express app, Python sentiment service (or bundling Python in Node container), and PostgreSQL. TimescaleDB extension can be added in the Postgres container. This makes local development and deployment reproducible.  
- **Documentation:** We will write a thorough `README.md` in the project repo. It will outline the architecture and call out key technologies, e.g. *“Uses Transformers for local sentiment analysis (FinBERT), integrated via Node’s child_process”* and *“Uses PostgreSQL Window Functions for on-db moving averages”*. We explicitly note that all data sources (Binance, Reddit) are free and no paid APIs are used. Emphasize “100% free data & local AI” to demonstrate cost-sensitivity.  
- **Testing & CI:** Although simple, we should include basic tests for our API endpoints (e.g. Jest/Supertest for Express) to ensure the ETL and backtest endpoints work. We might set up GitHub Actions to run linting and tests on push.  
- **Demo/Presentation:** In addition to code, prepare a slide deck or video demo showing the app. Highlight how the pipeline works end-to-end: fetching Binance + Reddit, processing with Python+FinBERT, storing in Postgres, backtesting, and visualizing results – all with free resources. 

**Summary:** This architecture cleanly separates concerns: Node/Express for data/control, Python for ML, PostgreSQL for data. It uses advanced features (window functions, time-series DB) and free data sources (Binance, Reddit) exclusively【7†L26-L30】【13†L154-L160】. The use of local ML (FinBERT via Transformers) and free hosting shows an ability to build complex systems cost-effectively. Throughout, we leverage open-source libraries (Express, React, D3/Recharts, Transformers, etc.) and rely on free tiers for Postgres (e.g. Supabase【41†L113-L120】 or Neon), satisfying the free-data, free-tools requirement. This modular, documented plan meets the project goals while remaining accessible for an internship-level portfolio. 

**Sources:** Implementation ideas and tooling are grounded in community examples and documentation. For instance, Binance’s Kline API and its 1000-point limit【7†L26-L30】, Reddit’s .json endpoints【13†L143-L152】【13†L154-L160】, Hugging Face’s pipeline API【24†L146-L149】, and PostgreSQL window-function usage【30†L281-L290】 are all drawn from free online resources. These sources confirm the feasibility of each step using only free data and code.