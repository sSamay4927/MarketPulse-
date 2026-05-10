-- ============================================
-- AI-Augmented Backtesting & Sentiment Engine
-- Database Schema
-- ============================================

-- Crypto OHLCV price data (from Binance)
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

-- Sentiment logs (from Reddit + FinBERT analysis)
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
