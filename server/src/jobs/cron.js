const cron = require('node-cron');
const pool = require('../config/db');
const { fetchHistoricalKlines } = require('../services/binanceService');
const { fetchSubredditPosts } = require('../services/redditService');
const { analyzeSentiment } = require('../services/sentimentService');

const PRICE_INSERT_CHUNK_SIZE = 500;
const SENTIMENT_INSERT_CHUNK_SIZE = 250;

const jobStatus = {
  schedule: process.env.ETL_CRON_SCHEDULE || '0 0 * * *',
  enabled: process.env.CRON_ENABLED !== 'false',
  initializedAt: null,
  lastPipelineRunAt: null,
  priceIngestion: {
    lastRunAt: null,
    lastSuccessAt: null,
    lastError: null,
    fetched: 0,
    inserted: 0,
  },
  redditIngestion: {
    lastRunAt: null,
    lastSuccessAt: null,
    lastError: null,
    fetched: 0,
    inserted: 0,
  },
  sentimentAnalysis: {
    lastRunAt: null,
    lastSuccessAt: null,
    lastError: null,
    analyzed: 0,
  },
};

let scheduledTask = null;

function markJobStart(jobName) {
  jobStatus[jobName].lastRunAt = new Date().toISOString();
  jobStatus[jobName].lastError = null;
}

function markJobSuccess(jobName, payload = {}) {
  jobStatus[jobName].lastSuccessAt = new Date().toISOString();
  Object.assign(jobStatus[jobName], payload);
}

function markJobError(jobName, error) {
  jobStatus[jobName].lastError = error.message;
}

function buildPriceInsertQuery(klines) {
  return `
    INSERT INTO crypto_prices (symbol, time, open, high, low, close, volume)
    VALUES ${klines.map((_, i) => `($${i * 7 + 1}, $${i * 7 + 2}, $${i * 7 + 3}, $${i * 7 + 4}, $${i * 7 + 5}, $${i * 7 + 6}, $${i * 7 + 7})`).join(', ')}
    ON CONFLICT (symbol, time) DO NOTHING
  `;
}

async function insertPriceBatch(symbol, klines) {
  const query = buildPriceInsertQuery(klines);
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

function buildSentimentInsertQuery(posts) {
  return `
    INSERT INTO sentiment_logs (time, source, headline, sentiment_label, confidence)
    VALUES ${posts.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ')}
    ON CONFLICT (time, headline) DO NOTHING
  `;
}

async function insertSentimentBatch(posts) {
  const query = buildSentimentInsertQuery(posts);
  const values = posts.flatMap((post) => [
    post.created_utc,
    post.subreddit,
    post.title,
    null,
    null,
  ]);

  const result = await pool.query(query, values);
  return result.rowCount;
}

function getYesterdayRangeUtc() {
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);

  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 1);

  return {
    start,
    end: new Date(end.getTime() - 1),
  };
}

async function runPriceIngestionJob() {
  const symbol = process.env.CRON_PRICE_SYMBOL || 'BTCUSDT';
  const interval = process.env.CRON_PRICE_INTERVAL || '1d';
  const { start, end } = getYesterdayRangeUtc();

  markJobStart('priceIngestion');

  try {
    const klines = await fetchHistoricalKlines(symbol, interval, start.getTime(), end.getTime());
    let inserted = 0;

    for (let i = 0; i < klines.length; i += PRICE_INSERT_CHUNK_SIZE) {
      inserted += await insertPriceBatch(symbol, klines.slice(i, i + PRICE_INSERT_CHUNK_SIZE));
    }

    markJobSuccess('priceIngestion', {
      fetched: klines.length,
      inserted,
    });

    return { fetched: klines.length, inserted };
  } catch (error) {
    markJobError('priceIngestion', error);
    throw error;
  }
}

async function runRedditIngestionJob() {
  const subreddits = (process.env.CRON_SUBREDDITS || 'Bitcoin,CryptoCurrency')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const sort = process.env.CRON_REDDIT_SORT || 'top';
  const limit = Math.min(Math.max(Number(process.env.CRON_REDDIT_LIMIT) || 25, 1), 100);

  markJobStart('redditIngestion');

  try {
    const batches = await Promise.all(
      subreddits.map((subreddit) => fetchSubredditPosts(subreddit, sort, limit))
    );
    const posts = batches.flat();
    let inserted = 0;

    for (let i = 0; i < posts.length; i += SENTIMENT_INSERT_CHUNK_SIZE) {
      inserted += await insertSentimentBatch(posts.slice(i, i + SENTIMENT_INSERT_CHUNK_SIZE));
    }

    markJobSuccess('redditIngestion', {
      fetched: posts.length,
      inserted,
    });

    return { fetched: posts.length, inserted };
  } catch (error) {
    markJobError('redditIngestion', error);
    throw error;
  }
}

async function runSentimentAnalysisJob() {
  const limit = Math.min(Math.max(Number(process.env.CRON_ANALYZE_LIMIT) || 25, 1), 100);

  markJobStart('sentimentAnalysis');

  try {
    const pendingResult = await pool.query(
      `
        SELECT id, headline
        FROM sentiment_logs
        WHERE sentiment_label IS NULL
        ORDER BY time DESC
        LIMIT $1
      `,
      [limit]
    );

    if (pendingResult.rows.length === 0) {
      markJobSuccess('sentimentAnalysis', { analyzed: 0 });
      return { analyzed: 0 };
    }

    const predictions = await analyzeSentiment(pendingResult.rows.map((row) => row.headline));

    for (let i = 0; i < pendingResult.rows.length; i += 1) {
      await pool.query(
        `
          UPDATE sentiment_logs
          SET sentiment_label = $1,
              confidence = $2
          WHERE id = $3
        `,
        [predictions[i].label, predictions[i].score, pendingResult.rows[i].id]
      );
    }

    markJobSuccess('sentimentAnalysis', { analyzed: pendingResult.rows.length });
    return { analyzed: pendingResult.rows.length };
  } catch (error) {
    markJobError('sentimentAnalysis', error);
    throw error;
  }
}

async function runDailyPipeline() {
  jobStatus.lastPipelineRunAt = new Date().toISOString();

  const results = {
    priceIngestion: await runPriceIngestionJob(),
    redditIngestion: await runRedditIngestionJob(),
    sentimentAnalysis: await runSentimentAnalysisJob(),
  };

  return results;
}

function getJobStatus() {
  return {
    ...jobStatus,
    taskScheduled: Boolean(scheduledTask),
  };
}

function initCronJobs() {
  jobStatus.initializedAt = new Date().toISOString();

  if (!jobStatus.enabled) {
    console.log('Cron jobs disabled via CRON_ENABLED=false');
    return;
  }

  if (scheduledTask) {
    return;
  }

  scheduledTask = cron.schedule(jobStatus.schedule, async () => {
    console.log(`[cron] Running scheduled ETL pipeline at ${new Date().toISOString()}`);

    try {
      const result = await runDailyPipeline();
      console.log('[cron] ETL pipeline completed', result);
    } catch (error) {
      console.error('[cron] ETL pipeline failed:', error.message);
    }
  });

  console.log(`[cron] Scheduled ETL pipeline with "${jobStatus.schedule}"`);
}

module.exports = {
  initCronJobs,
  getJobStatus,
  runDailyPipeline,
};
