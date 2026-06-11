'use strict';

/**
 * Gemini AI proxy routes
 * GET  /api/gemini/models    → list available models
 * POST /api/gemini/generate  → single prompt generation
 * POST /api/gemini/chat      → multi-turn chat
 * POST /api/gemini/vision    → image analysis
 * POST /api/gemini/stream    → streaming generation
 */

const express = require('express');
const router  = express.Router();

let GoogleGenerativeAI;
try {
  ({ GoogleGenerativeAI } = require('@google/generative-ai'));
} catch {
  console.warn('[Gemini] @google/generative-ai not installed — Gemini routes disabled');
}

const AVAILABLE_MODELS = [
  { id: 'gemini-1.5-pro',   label: 'Gemini 1.5 Pro',   description: 'Most capable, best for complex tasks' },
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', description: 'Fast and efficient' },
  { id: 'gemini-1.0-pro',   label: 'Gemini 1.0 Pro',   description: 'Stable production model' },
];

function getClient() {
  if (!GoogleGenerativeAI) throw new Error('@google/generative-ai is not installed');
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not configured');
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
}

// ─── GET /api/gemini/models ───────────────────────────────────────────────────
router.get('/models', (_req, res) => {
  res.json({ models: AVAILABLE_MODELS });
});

// ─── POST /api/gemini/generate ────────────────────────────────────────────────
router.post('/generate', async (req, res) => {
  try {
    const client = getClient();
    const { prompt, model = 'gemini-1.5-flash' } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt is required' });

    const genModel = client.getGenerativeModel({ model });
    const result   = await genModel.generateContent(prompt);
    const text     = result.response.text();
    res.json({ text, model });
  } catch (err) {
    console.error('[Gemini /generate]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/gemini/chat ────────────────────────────────────────────────────
router.post('/chat', async (req, res) => {
  try {
    const client = getClient();
    const { messages = [], model = 'gemini-1.5-flash' } = req.body;
    if (!messages.length) return res.status(400).json({ error: 'messages array is required' });

    const genModel = client.getGenerativeModel({ model });

    // Translate from {role, content} to Gemini history format
    // Gemini uses 'user' and 'model' roles; last message must be user
    const history = messages.slice(0, -1).map(m => ({
      role:  m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const lastMsg = messages[messages.length - 1];
    const chat    = genModel.startChat({ history });
    const result  = await chat.sendMessage(lastMsg.content);
    const text    = result.response.text();
    res.json({ text, model });
  } catch (err) {
    console.error('[Gemini /chat]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/gemini/vision ──────────────────────────────────────────────────
router.post('/vision', async (req, res) => {
  try {
    const client = getClient();
    const {
      image,
      prompt = 'Describe this image in detail.',
      model  = 'gemini-pro-vision',
    } = req.body;
    if (!image) return res.status(400).json({ error: 'image (base64) is required' });

    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const mimeType   = image.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

    const genModel = client.getGenerativeModel({ model });
    const result   = await genModel.generateContent([
      prompt,
      { inlineData: { data: base64Data, mimeType } },
    ]);
    const text = result.response.text();
    res.json({ text, model });
  } catch (err) {
    console.error('[Gemini /vision]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/gemini/stream ──────────────────────────────────────────────────
router.post('/stream', async (req, res) => {
  try {
    const client = getClient();
    const { prompt, model = 'gemini-1.5-flash' } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt is required' });

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('Cache-Control', 'no-cache');
    res.flushHeaders();

    const genModel = client.getGenerativeModel({ model });
    const result   = await genModel.generateContentStream(prompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) res.write(text);
    }
    res.end();
  } catch (err) {
    console.error('[Gemini /stream]', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.end();
    }
  }
});

module.exports = router;
