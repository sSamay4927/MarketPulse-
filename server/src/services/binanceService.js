const BINANCE_BASE_URL = 'https://api.binance.com/api/v3/klines';
const BINANCE_MAX_LIMIT = 1000;

const INTERVAL_MS = {
  '1m': 60 * 1000,
  '3m': 3 * 60 * 1000,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '2h': 2 * 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '8h': 8 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
};

function getIntervalMs(interval) {
  const intervalMs = INTERVAL_MS[interval];

  if (!intervalMs) {
    throw new Error(`Unsupported Binance interval: ${interval}`);
  }

  return intervalMs;
}

function parseKlines(data) {
  return data.map((kline) => ({
    time: new Date(kline[0]),
    open: parseFloat(kline[1]),
    high: parseFloat(kline[2]),
    low: parseFloat(kline[3]),
    close: parseFloat(kline[4]),
    volume: parseFloat(kline[5]),
  }));
}

/**
 * Fetch one Binance kline batch.
 * @param {string} symbol - e.g. 'BTCUSDT'
 * @param {string} interval - e.g. '1d', '1h'
 * @param {number} startTime - Unix timestamp ms
 * @param {number} endTime - Unix timestamp ms
 * @param {number} limit - max 1000
 * @returns {Promise<Array>} parsed candle objects
 */
async function fetchKlines(symbol, interval, startTime, endTime, limit = BINANCE_MAX_LIMIT) {
  const params = new URLSearchParams({
    symbol,
    interval,
    startTime: String(startTime),
    endTime: String(endTime),
    limit: String(Math.min(limit, BINANCE_MAX_LIMIT)),
  });

  try {
    const response = await fetch(`${BINANCE_BASE_URL}?${params.toString()}`);

    if (!response.ok) {
      throw new Error(`Binance API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return parseKlines(data);
  } catch (err) {
    console.error('fetchKlines error:', err.message);
    throw err;
  }
}

/**
 * Fetch all historical Binance klines for a range by paging through 1000-row batches.
 * @param {string} symbol
 * @param {string} interval
 * @param {number} startTime
 * @param {number} endTime
 * @returns {Promise<Array>}
 */
async function fetchHistoricalKlines(symbol, interval, startTime, endTime) {
  const intervalMs = getIntervalMs(interval);
  const allKlines = [];
  let cursor = startTime;

  while (cursor <= endTime) {
    const batch = await fetchKlines(symbol, interval, cursor, endTime);

    if (batch.length === 0) {
      break;
    }

    allKlines.push(...batch);

    if (batch.length < BINANCE_MAX_LIMIT) {
      break;
    }

    const lastOpenTime = batch[batch.length - 1].time.getTime();
    const nextCursor = lastOpenTime + intervalMs;

    if (nextCursor <= cursor) {
      break;
    }

    cursor = nextCursor;
  }

  return allKlines;
}

module.exports = { fetchKlines, fetchHistoricalKlines, getIntervalMs };
