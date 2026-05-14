const pool = require('../config/db');

const INITIAL_CAPITAL = 10000;
const POSITIVE_THRESHOLD = 0.15;
const NEGATIVE_THRESHOLD = -0.15;

function createEmptyBacktest() {
  return {
    trades: [],
    stats: {
      roi: 0,
      winRate: 0,
      maxDrawdown: 0,
      tradeCount: 0,
      finalEquity: INITIAL_CAPITAL,
    },
    series: [],
  };
}

function roundNumber(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function fetchBacktestRows(symbol) {
  const result = await pool.query(
    `
      WITH price_data AS (
        SELECT
          p.time,
          p.close::float8 AS close,
          AVG(p.close::float8) OVER (
            ORDER BY p.time
            ROWS BETWEEN 49 PRECEDING AND CURRENT ROW
          ) AS ma50
        FROM crypto_prices p
        WHERE p.symbol = $1
      ),
      sentiment_daily AS (
        SELECT
          DATE(time) AS sentiment_date,
          AVG(
            CASE
              WHEN LOWER(sentiment_label) = 'positive' THEN confidence::float8
              WHEN LOWER(sentiment_label) = 'negative' THEN -confidence::float8
              ELSE 0
            END
          ) AS sentiment_score
        FROM sentiment_logs
        WHERE sentiment_label IS NOT NULL
        GROUP BY DATE(time)
      )
      SELECT
        p.time,
        p.close,
        p.ma50,
        COALESCE(s.sentiment_score, 0) AS sentiment_score,
        CASE
          WHEN COALESCE(s.sentiment_score, 0) > $2 THEN 'positive'
          WHEN COALESCE(s.sentiment_score, 0) < $3 THEN 'negative'
          ELSE 'neutral'
        END AS sentiment_label
      FROM price_data p
      LEFT JOIN sentiment_daily s
        ON DATE(p.time) = s.sentiment_date
      ORDER BY p.time ASC
    `,
    [symbol, POSITIVE_THRESHOLD, NEGATIVE_THRESHOLD]
  );

  return result.rows;
}

/**
 * Run backtest for a given symbol.
 * BUY when MA50 trends up and sentiment is positive.
 * SELL when MA50 trends down or sentiment is negative.
 * @param {string} symbol - e.g. 'BTCUSDT'
 * @returns {Promise<Object>} { trades, stats, series }
 */
async function runBacktest(symbol) {
  const rows = await fetchBacktestRows(symbol);

  if (rows.length === 0) {
    return createEmptyBacktest();
  }

  let cash = INITIAL_CAPITAL;
  let units = 0;
  let currentTrade = null;
  let peakEquity = INITIAL_CAPITAL;
  let maxDrawdown = 0;

  const trades = [];
  const series = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const previous = rows[i - 1];
    const maTrendUp = Boolean(previous?.ma50) && row.ma50 > previous.ma50;
    const maTrendDown = Boolean(previous?.ma50) && row.ma50 < previous.ma50;
    const inPosition = units > 0;
    let signal = null;

    if (!inPosition && maTrendUp && row.sentiment_label === 'positive') {
      units = cash / row.close;
      currentTrade = {
        entryTime: row.time,
        entryPrice: row.close,
      };
      cash = 0;
      signal = 'BUY';
    } else if (inPosition && (maTrendDown || row.sentiment_label === 'negative')) {
      const exitValue = units * row.close;
      const pnl = exitValue - (currentTrade.entryPrice * units);
      const pnlPercent = ((row.close - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;

      trades.push({
        type: 'SELL',
        entryTime: currentTrade.entryTime,
        entryPrice: roundNumber(currentTrade.entryPrice, 2),
        exitTime: row.time,
        exitPrice: roundNumber(row.close, 2),
        pnl: roundNumber(pnl, 2),
        pnlPercent: roundNumber(pnlPercent, 2),
        sentimentLabel: row.sentiment_label,
        closeReason: row.sentiment_label === 'negative' ? 'negative_sentiment' : 'ma_trend_down',
      });

      cash = exitValue;
      units = 0;
      currentTrade = null;
      signal = 'SELL';
    }

    const equity = units > 0 ? units * row.close : cash;
    peakEquity = Math.max(peakEquity, equity);
    const drawdown = peakEquity > 0 ? ((peakEquity - equity) / peakEquity) * 100 : 0;
    maxDrawdown = Math.max(maxDrawdown, drawdown);

    series.push({
      time: row.time,
      close: roundNumber(row.close, 2),
      ma50: row.ma50 ? roundNumber(row.ma50, 2) : null,
      sentimentLabel: row.sentiment_label,
      sentimentScore: roundNumber(row.sentiment_score, 4),
      signal,
      equity: roundNumber(equity, 2),
    });
  }

  if (units > 0 && currentTrade) {
    const lastRow = rows[rows.length - 1];
    const exitValue = units * lastRow.close;
    const pnl = exitValue - (currentTrade.entryPrice * units);
    const pnlPercent = ((lastRow.close - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;

    trades.push({
      type: 'SELL',
      entryTime: currentTrade.entryTime,
      entryPrice: roundNumber(currentTrade.entryPrice, 2),
      exitTime: lastRow.time,
      exitPrice: roundNumber(lastRow.close, 2),
      pnl: roundNumber(pnl, 2),
      pnlPercent: roundNumber(pnlPercent, 2),
      sentimentLabel: lastRow.sentiment_label,
      closeReason: 'final_mark_to_market',
    });

    cash = exitValue;
    units = 0;
  }

  const finalEquity = cash;
  const winningTrades = trades.filter((trade) => trade.pnl > 0).length;
  const roi = ((finalEquity - INITIAL_CAPITAL) / INITIAL_CAPITAL) * 100;
  const winRate = trades.length > 0 ? (winningTrades / trades.length) * 100 : 0;

  return {
    trades,
    stats: {
      roi: roundNumber(roi, 2),
      winRate: roundNumber(winRate, 2),
      maxDrawdown: roundNumber(maxDrawdown, 2),
      tradeCount: trades.length,
      finalEquity: roundNumber(finalEquity, 2),
    },
    series,
  };
}

module.exports = { runBacktest };
