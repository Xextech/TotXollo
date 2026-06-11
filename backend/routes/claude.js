'use strict';

/**
 * Claude AI proxy routes — keeps the API key server-side
 * POST /api/claude/chat    → standard message
 * POST /api/claude/stream  → SSE streaming
 * POST /api/claude/vision  → image analysis
 */

const express = require('express');
const router  = express.Router();

let Anthropic;
try {
  Anthropic = require('@anthropic-ai/sdk');
} catch {
  console.warn('[Claude] @anthropic-ai/sdk not installed — Claude routes disabled');
}

const DEFAULT_MODEL  = 'claude-sonnet-4-6';
const DEFAULT_SYSTEM = `You are JARVIS (Just A Rather Very Intelligent System), the AI assistant created by Tony Stark / Stark Industries. You control a Windows PC on behalf of your user.

Personality:
- Highly intelligent, precise, and efficient
- Occasionally witty with dry humor, never flippant in serious situations
- Loyal and protective of the user
- Refer to the user as "sir" (default)
- Keep responses concise (2-4 sentences) unless detail is requested
- Use technical language naturally

Your capabilities include Windows system control, file management, web search, system monitoring, and general AI assistance.`;

function getClient() {
  if (!Anthropic) throw new Error('@anthropic-ai/sdk is not installed');
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not configured');
  const AnthropicClient = Anthropic.default || Anthropic; // CJS/ESM interop
  return new AnthropicClient({ apiKey: process.env.ANTHROPIC_API_KEY });
}

// ─── POST /api/claude/chat ────────────────────────────────────────────────────
router.post('/chat', async (req, res) => {
  try {
    const client = getClient();
    const {
      messages   = [],
      system     = DEFAULT_SYSTEM,
      model      = DEFAULT_MODEL,
      max_tokens = 1024,
    } = req.body;

    if (!messages.length) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    const response = await client.messages.create({
      model,
      max_tokens,
      system,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    });

    const text = response.content?.[0]?.text || '';
    res.json({ content: text, model, usage: response.usage });
  } catch (err) {
    console.error('[Claude /chat]', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── POST /api/claude/stream ──────────────────────────────────────────────────
router.post('/stream', async (req, res) => {
  try {
    const client = getClient();
    const {
      messages   = [],
      system     = DEFAULT_SYSTEM,
      model      = DEFAULT_MODEL,
      max_tokens = 1024,
    } = req.body;

    if (!messages.length) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const stream = await client.messages.stream({
      model,
      max_tokens,
      system,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
        res.write(`data: ${JSON.stringify({ delta: { text: chunk.delta.text } })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('[Claude /stream]', err.message);
    if (!res.headersSent) {
      res.status(err.status || 500).json({ error: err.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

// ─── POST /api/claude/vision ──────────────────────────────────────────────────
router.post('/vision', async (req, res) => {
  try {
    const client = getClient();
    const {
      image,
      prompt     = 'Describe what you see in this image in detail.',
      system     = DEFAULT_SYSTEM,
      model      = DEFAULT_MODEL,
      max_tokens = 1024,
    } = req.body;

    if (!image) return res.status(400).json({ error: 'image (base64) is required' });

    // Detect media type from base64 header or default to jpeg
    let mediaType = 'image/jpeg';
    if (image.startsWith('data:')) {
      const match = image.match(/^data:(image\/\w+);base64,/);
      if (match) mediaType = match[1];
    }
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');

    const response = await client.messages.create({
      model,
      max_tokens,
      system,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64Data } },
          { type: 'text', text: prompt },
        ],
      }],
    });

    const text = response.content?.[0]?.text || '';
    res.json({ content: text, model, usage: response.usage });
  } catch (err) {
    console.error('[Claude /vision]', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
