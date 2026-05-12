const https = require('https');
const dns = require('dns');

const REDDIT_BASE_URL = 'https://www.reddit.com';
const REDDIT_MAX_LIMIT = 100;
const VALID_SORTS = new Set(['top', 'hot', 'new', 'rising']);

function getJson(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, {
      headers: {
        'User-Agent': 'CryptoSentinel/1.0 (development contact: local-app)',
      },
      lookup: (hostname, options, callback) => dns.lookup(hostname, { ...options, family: 4 }, callback),
    }, (response) => {
      let raw = '';

      response.on('data', (chunk) => {
        raw += chunk;
      });

      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`Reddit API error: ${response.statusCode} ${response.statusMessage}`));
          return;
        }

        try {
          resolve(JSON.parse(raw));
        } catch (error) {
          reject(new Error(`Invalid Reddit JSON response: ${error.message}`));
        }
      });
    });

    request.on('error', reject);
  });
}

function normalizeLimit(limit) {
  const parsed = Number(limit);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 25;
  }

  return Math.min(Math.floor(parsed), REDDIT_MAX_LIMIT);
}

/**
 * Fetch posts from a subreddit via Reddit's public .json endpoint.
 * @param {string} subreddit - e.g. 'Bitcoin'
 * @param {string} sort - 'top', 'hot', 'new', 'rising'
 * @param {number} limit - max 100
 * @returns {Promise<Array>} parsed post objects { title, created_utc, subreddit }
 */
async function fetchSubredditPosts(subreddit, sort = 'top', limit = 25) {
  const normalizedSubreddit = String(subreddit || '').trim();
  const normalizedSort = VALID_SORTS.has(sort) ? sort : 'top';
  const normalizedLimit = normalizeLimit(limit);

  if (!normalizedSubreddit) {
    throw new Error('Subreddit is required.');
  }

  const url = `${REDDIT_BASE_URL}/r/${encodeURIComponent(normalizedSubreddit)}/${normalizedSort}.json?limit=${normalizedLimit}`;

  try {
    const payload = await getJson(url);
    const posts = payload?.data?.children ?? [];

    return posts
      .map((child) => child?.data)
      .filter((post) => post?.title && post?.created_utc)
      .map((post) => ({
        title: post.title.trim(),
        created_utc: new Date(post.created_utc * 1000),
        subreddit: post.subreddit || normalizedSubreddit,
      }));
  } catch (err) {
    console.error('fetchSubredditPosts error:', err.message);
    throw err;
  }
}

module.exports = { fetchSubredditPosts, VALID_SORTS, REDDIT_MAX_LIMIT };
