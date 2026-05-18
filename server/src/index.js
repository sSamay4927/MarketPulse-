require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');

const pricesRouter = require('./routes/prices');
const sentimentRouter = require('./routes/sentiment');
const backtestRouter = require('./routes/backtest');
const { initCronJobs, getJobStatus } = require('./jobs/cron');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'ok',
      db: 'connected',
      timestamp: result.rows[0].now,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      db: 'disconnected',
      error: err.message,
    });
  }
});

app.get('/api/jobs/status', (req, res) => {
  res.json(getJobStatus());
});

app.use('/api/prices', pricesRouter);
app.use('/api/sentiment', sentimentRouter);
app.use('/api/backtest', backtestRouter);

app.listen(PORT, () => {
  console.log(`\nServer running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  initCronJobs();
});
