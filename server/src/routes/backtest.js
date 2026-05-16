const express = require('express');
const router = express.Router();
const { runBacktest } = require('../services/backtestService');

// GET /api/backtest - run backtest and return trades + stats
router.get('/', async (req, res) => {
  const symbol = String(req.query.symbol || 'BTCUSDT').trim();

  if (!symbol) {
    return res.status(400).json({ error: 'symbol is required' });
  }

  try {
    const result = await runBacktest(symbol);
    res.json({
      symbol,
      ...result,
    });
  } catch (err) {
    console.error('Backtest route error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
