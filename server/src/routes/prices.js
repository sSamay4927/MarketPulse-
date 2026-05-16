const express = require('express');
const router = express.Router();
const { fetchHistoricalKlines } = require('../services/binanceService');
const pool = require('../config/db');

const INSERT_CHUNK_SIZE = 500;

function buildInsertQuery(klines) {
  return `
    INSERT INTO crypto_prices (symbol, time, open, high, low, close, volume)
    VALUES ${klines.map((_, i) => `($${i * 7 + 1}, $${i * 7 + 2}, $${i * 7 + 3}, $${i * 7 + 4}, $${i * 7 + 5}, $${i * 7 + 6}, $${i * 7 + 7})`).join(', ')}
    ON CONFLICT (symbol, time) DO NOTHING
  `;
}

async function insertPriceBatch(symbol, klines) {
  const query = buildInsertQuery(klines);
  const values = klines.flatMap((kline) => [
    symbol,
    kline.time,
    kline.open,
    kline.high,
    kline.low,
    kline.close,
    kline.volume,
  ]);

  const result = await pool.query(query, values);
  return result.rowCount;
}

// POST /api/prices/ingest — fetch & store Binance klines
router.post('/ingest', async (req, res) => {
  const { symbol, interval, startDate, endDate } = req.body;
  
  if (!symbol || !interval || !startDate || !endDate) {
    return res.status(400).json({ error: 'Missing required parameters: symbol, interval, startDate, endDate' });
  }

  try {
    const startTime = new Date(startDate).getTime();
    const endTime = new Date(endDate).getTime();

    if (Number.isNaN(startTime) || Number.isNaN(endTime)) {
      return res.status(400).json({ error: 'Invalid date format. Use ISO date strings for startDate and endDate.' });
    }

    if (startTime > endTime) {
      return res.status(400).json({ error: 'startDate must be earlier than or equal to endDate.' });
    }
    
    console.log(`📥 Ingesting prices for ${symbol} from ${startDate} to ${endDate}...`);
    
    const klines = await fetchHistoricalKlines(symbol, interval, startTime, endTime);
    
    if (klines.length === 0) {
      return res.json({ message: 'No data found for the given range', count: 0 });
    }

    let inserted = 0;

    for (let i = 0; i < klines.length; i += INSERT_CHUNK_SIZE) {
      const chunk = klines.slice(i, i + INSERT_CHUNK_SIZE);
      inserted += await insertPriceBatch(symbol, chunk);
    }
    
    res.json({
      message: 'Ingestion successful',
      count: klines.length,
      inserted,
      range: {
        startDate,
        endDate,
      },
    });
  } catch (err) {
    console.error('Ingestion error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/prices — retrieve stored price data
router.get('/', async (req, res) => {
  const { symbol, from, to } = req.query;

  try {
    let query = 'SELECT * FROM crypto_prices WHERE 1=1';
    const values = [];

    if (symbol) {
      values.push(symbol);
      query += ` AND symbol = $${values.length}`;
    }
    if (from) {
      values.push(new Date(from));
      query += ` AND time >= $${values.length}`;
    }
    if (to) {
      values.push(new Date(to));
      query += ` AND time <= $${values.length}`;
    }

    query += ' ORDER BY time ASC';

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
