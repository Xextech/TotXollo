'use strict';

/**
 * JARVIS — News routes
 *
 * GET /api/news/headlines   → top headlines (category/country optional)
 * GET /api/news/search      → full-text article search
 *
 * Requires NEWS_API_KEY (newsapi.org) in .env.
 * When the key is absent, high-quality mock articles are returned so the UI works.
 */

const express = require('express');
const https   = require('https');

const router = express.Router();

// ─── Config ───────────────────────────────────────────────────────────────────
const NEWS_API_BASE = 'https://newsapi.org/v2';
const API_KEY       = process.env.NEWS_API_KEY || '';

// ─── HTTP helper ──────────────────────────────────────────────────────────────
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 8000 }, (res) => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (data.status === 'error') {
            return reject(new Error(data.message || 'NewsAPI error'));
          }
          resolve(data);
        } catch {
          reject(new Error('Invalid JSON from NewsAPI'));
        }
      });
    }).on('error', reject).on('timeout', () => reject(new Error('NewsAPI request timed out')));
  });
}

// ─── Transform an array of NewsAPI articles ───────────────────────────────────
function transformArticles(articles = []) {
  return articles
    .filter(a => a.title && a.title !== '[Removed]')
    .map(a => ({
      title:       a.title,
      description: a.description || '',
      url:         a.url,
      source:      a.source?.name || 'Unknown',
      author:      a.author || null,
      publishedAt: a.publishedAt,
      urlToImage:  a.urlToImage || null,
      mock:        false,
    }));
}

// ─── Mock data ────────────────────────────────────────────────────────────────
function mockArticles() {
  const now = new Date().toISOString();
  return [
    {
      title:       'JARVIS AI Assistant Goes Live',
      description: 'The next-generation AI assistant for Windows is now available for early access.',
      url:         'https://example.com/jarvis-launch',
      source:      'Tech Today',
      author:      'Staff Reporter',
      publishedAt: now,
      urlToImage:  null,
      mock:        true,
    },
    {
      title:       'Artificial Intelligence Transforms Workplace Productivity',
      description: 'New research shows AI tools can boost knowledge-worker output by up to 40%.',
      url:         'https://example.com/ai-productivity',
      source:      'Business Wire',
      author:      'Jane Smith',
      publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
      urlToImage:  null,
      mock:        true,
    },
    {
      title:       'Windows 12 Feature Preview Released to Insiders',
      description: 'Microsoft opens the next Windows milestone to beta testers worldwide.',
      url:         'https://example.com/windows-12-preview',
      source:      'Windows Central',
      author:      'Tom Warren',
      publishedAt: new Date(Date.now() - 7_200_000).toISOString(),
      urlToImage:  null,
      mock:        true,
    },
    {
      title:       'Global Markets Hit Record Highs on Tech Optimism',
      description: 'Investor confidence in AI and cloud computing sectors drives broad rally.',
      url:         'https://example.com/markets-rally',
      source:      'Financial Post',
      author:      null,
      publishedAt: new Date(Date.now() - 10_800_000).toISOString(),
      urlToImage:  null,
      mock:        true,
    },
    {
      title:       'Open-Source LLMs Close Gap with Commercial Models',
      description: 'Community-driven language models now rival proprietary alternatives on benchmarks.',
      url:         'https://example.com/open-source-llm',
      source:      'AI Weekly',
      author:      'Alex Johnson',
      publishedAt: new Date(Date.now() - 14_400_000).toISOString(),
      urlToImage:  null,
      mock:        true,
    },
  ];
}

// ─── GET /headlines ───────────────────────────────────────────────────────────
/**
 * Query params:
 *   country  {string} ISO 3166-1 alpha-2 (default: us)
 *   category {string} business|entertainment|general|health|science|sports|technology
 *   pageSize {number} max articles (default 20, max 100)
 */
router.get('/headlines', async (req, res) => {
  const {
    country  = 'us',
    category = '',
    pageSize = 20,
  } = req.query;

  if (!API_KEY) {
    console.warn('[news] No API key configured — returning mock headlines');
    return res.json({ articles: mockArticles(), total: 5, mock: true });
  }

  try {
    let url = `${NEWS_API_BASE}/top-headlines?country=${country}&pageSize=${pageSize}&apiKey=${API_KEY}`;
    if (category) url += `&category=${encodeURIComponent(category)}`;

    const data = await fetchJson(url);
    res.json({
      articles: transformArticles(data.articles),
      total:    data.totalResults || 0,
      mock:     false,
    });
  } catch (err) {
    console.error('[GET /api/news/headlines]', err.message);
    // Graceful degradation
    res.json({ articles: mockArticles(), total: 5, mock: true, error: err.message });
  }
});

// ─── GET /search ──────────────────────────────────────────────────────────────
/**
 * Query params:
 *   q        {string} search query (required)
 *   from     {string} ISO date string (optional)
 *   sortBy   {string} relevancy|popularity|publishedAt (default: publishedAt)
 *   pageSize {number} max articles (default 20)
 */
router.get('/search', async (req, res) => {
  const {
    q,
    from,
    sortBy   = 'publishedAt',
    pageSize = 20,
    language = 'en',
  } = req.query;

  if (!q || typeof q !== 'string' || !q.trim()) {
    return res.status(400).json({ error: 'q (query) parameter is required' });
  }

  if (!API_KEY) {
    console.warn('[news] No API key configured — returning mock search results');
    const filtered = mockArticles().filter(a =>
      a.title.toLowerCase().includes(q.toLowerCase()) ||
      a.description.toLowerCase().includes(q.toLowerCase()),
    );
    return res.json({ articles: filtered.length ? filtered : mockArticles(), query: q, mock: true });
  }

  try {
    let url = `${NEWS_API_BASE}/everything?q=${encodeURIComponent(q)}&language=${language}&sortBy=${sortBy}&pageSize=${pageSize}&apiKey=${API_KEY}`;
    if (from) url += `&from=${encodeURIComponent(from)}`;

    const data = await fetchJson(url);
    res.json({
      articles: transformArticles(data.articles),
      total:    data.totalResults || 0,
      query:    q,
      mock:     false,
    });
  } catch (err) {
    console.error('[GET /api/news/search]', err.message);
    res.json({ articles: mockArticles(), query: q, mock: true, error: err.message });
  }
});

module.exports = router;
