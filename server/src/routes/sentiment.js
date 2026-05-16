const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { fetchSubredditPosts, VALID_SORTS, REDDIT_MAX_LIMIT } = require('../services/redditService');
const { analyzeSentiment } = require('../services/sentimentService');

const INSERT_CHUNK_SIZE = 250;

function normalizeSubreddits(subreddits) {
  if (!Array.isArray(subreddits) || subreddits.length === 0) {
    return [];
  }

  return [...new Set(
    subreddits
      .map((subreddit) => String(subreddit || '').trim())
      .filter(Boolean)
  )];
}

function buildInsertQuery(posts) {
  return `
    INSERT INTO sentiment_logs (time, source, headline, sentiment_label, confidence)
    VALUES ${posts.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ')}
    ON CONFLICT (time, headline) DO NOTHING
  `;
}

async function insertSentimentBatch(posts) {
  const query = buildInsertQuery(posts);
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

// POST /api/sentiment/ingest - fetch & store Reddit headlines
router.post('/ingest', async (req, res) => {
  const { subreddits, sort = 'top', limit = 25 } = req.body;
  const normalizedSubreddits = normalizeSubreddits(subreddits);

  if (normalizedSubreddits.length === 0) {
    return res.status(400).json({ error: 'subreddits must be a non-empty array of subreddit names.' });
  }

  if (!VALID_SORTS.has(sort)) {
    return res.status(400).json({
      error: `Invalid sort. Supported values: ${Array.from(VALID_SORTS).join(', ')}`,
    });
  }

  const normalizedLimit = Math.min(Math.max(Number(limit) || 25, 1), REDDIT_MAX_LIMIT);

  try {
    const batches = await Promise.all(
      normalizedSubreddits.map((subreddit) => fetchSubredditPosts(subreddit, sort, normalizedLimit))
    );

    const posts = batches.flat();

    if (posts.length === 0) {
      return res.json({
        message: 'No Reddit posts found for the requested input.',
        count: 0,
        inserted: 0,
      });
    }

    let inserted = 0;

    for (let i = 0; i < posts.length; i += INSERT_CHUNK_SIZE) {
      const chunk = posts.slice(i, i + INSERT_CHUNK_SIZE);
      inserted += await insertSentimentBatch(chunk);
    }

    res.json({
      message: 'Sentiment ingestion successful',
      count: posts.length,
      inserted,
      subreddits: normalizedSubreddits,
      sort,
      limit: normalizedLimit,
    });
  } catch (err) {
    console.error('Sentiment ingestion error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sentiment/analyze - run FinBERT on unanalyzed headlines
router.post('/analyze', async (req, res) => {
  const requestedLimit = Math.min(Math.max(Number(req.body?.limit) || 25, 1), 100);

  try {
    const pendingResult = await pool.query(
      `
        SELECT id, headline
        FROM sentiment_logs
        WHERE sentiment_label IS NULL
        ORDER BY time DESC
        LIMIT $1
      `,
      [requestedLimit]
    );

    const pendingRows = pendingResult.rows;

    if (pendingRows.length === 0) {
      return res.json({
        message: 'No unanalyzed sentiment rows found.',
        analyzed: 0,
      });
    }

    const predictions = await analyzeSentiment(pendingRows.map((row) => row.headline));

    if (predictions.length !== pendingRows.length) {
      return res.status(500).json({
        error: 'Prediction count mismatch between Python output and selected rows.',
      });
    }

    for (let i = 0; i < pendingRows.length; i += 1) {
      const row = pendingRows[i];
      const prediction = predictions[i];

      await pool.query(
        `
          UPDATE sentiment_logs
          SET sentiment_label = $1,
              confidence = $2
          WHERE id = $3
        `,
        [prediction.label, prediction.score, row.id]
      );
    }

    res.json({
      message: 'Sentiment analysis completed successfully',
      analyzed: pendingRows.length,
      sample: predictions[0] || null,
    });
  } catch (err) {
    console.error('Sentiment analysis error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sentiment - retrieve stored sentiment data
router.get('/', async (req, res) => {
  const { source, from, to, limit = 100 } = req.query;
  const queryValues = [];
  let query = 'SELECT * FROM sentiment_logs WHERE 1=1';

  if (source) {
    queryValues.push(source);
    query += ` AND source = $${queryValues.length}`;
  }

  if (from) {
    queryValues.push(new Date(from));
    query += ` AND time >= $${queryValues.length}`;
  }

  if (to) {
    queryValues.push(new Date(to));
    query += ` AND time <= $${queryValues.length}`;
  }

  const normalizedLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  queryValues.push(normalizedLimit);
  query += ` ORDER BY time DESC LIMIT $${queryValues.length}`;

  try {
    const result = await pool.query(query, queryValues);
    res.json(result.rows);
  } catch (err) {
    console.error('Sentiment retrieval error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
