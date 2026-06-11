'use strict';

/**
 * JARVIS — Email routes
 *
 * Real Gmail/Outlook integration requires a full OAuth flow, so this module
 * serves realistic demo data while exposing the API surface a future mail
 * integration will use.
 *
 * GET /api/emails        → full inbox payload { emails, total, unread }
 * GET /api/emails/list   → same as / (explicit alias)
 * GET /api/emails/count  → { unread, total }
 */

const express = require('express');

const router = express.Router();

const HOUR = 3_600_000;
const MIN = 60_000;

/**
 * Builds the demo inbox. Timestamps are generated relative to "now"
 * each request so the UI always shows fresh-looking relative times.
 * @returns {Array<object>}
 */
function buildInbox() {
  const now = Date.now();
  return [
    {
      id: 'em-001',
      from: 'Pepper Potts',
      fromEmail: 'pepper.potts@starkindustries.com',
      subject: 'Board meeting moved to Thursday 10:00',
      body: 'The quarterly board meeting has been rescheduled to Thursday at 10:00. The agenda and Q2 figures are attached. Please confirm your attendance.',
      preview: 'The quarterly board meeting has been rescheduled to Thursday…',
      date: new Date(now - 12 * MIN).toISOString(),
      read: false,
      labels: ['inbox', 'important'],
    },
    {
      id: 'em-002',
      from: 'GitHub',
      fromEmail: 'notifications@github.com',
      subject: '[jarvis-ai-windows] CI build passed on main',
      body: 'All 42 checks have passed for commit 8f3c2d1 on branch main. Build artifacts are available for 90 days.',
      preview: 'All 42 checks have passed for commit 8f3c2d1 on main.',
      date: new Date(now - 47 * MIN).toISOString(),
      read: false,
      labels: ['inbox', 'dev'],
    },
    {
      id: 'em-003',
      from: 'Happy Hogan',
      fromEmail: 'happy@starkindustries.com',
      subject: 'Security badge renewal',
      body: 'Your building access badge expires at the end of the month. Stop by Security on level 2 any weekday between 9 and 17 to renew it.',
      preview: 'Your building access badge expires at the end of the month.',
      date: new Date(now - 3 * HOUR).toISOString(),
      read: false,
      labels: ['inbox'],
    },
    {
      id: 'em-004',
      from: 'Anthropic',
      fromEmail: 'billing@anthropic.com',
      subject: 'Your API usage summary — May 2026',
      body: 'Your monthly Claude API usage report is ready. Total spend this period: see the attached statement in your console dashboard.',
      preview: 'Your monthly Claude API usage report is ready.',
      date: new Date(now - 8 * HOUR).toISOString(),
      read: true,
      labels: ['inbox', 'billing'],
    },
    {
      id: 'em-005',
      from: 'Rhodey',
      fromEmail: 'james.rhodes@af.mil',
      subject: 'Re: Weekend plans',
      body: 'Saturday works for me. I will bring the good coffee this time — last batch was a war crime. See you at the workshop around noon.',
      preview: 'Saturday works for me. I will bring the good coffee this time…',
      date: new Date(now - 26 * HOUR).toISOString(),
      read: true,
      labels: ['inbox', 'personal'],
    },
    {
      id: 'em-006',
      from: 'OpenWeather',
      fromEmail: 'no-reply@openweathermap.org',
      subject: 'Severe weather alert for your area',
      body: 'A wind advisory is in effect for Barcelona from 18:00 today until 06:00 tomorrow. Gusts up to 70 km/h expected along the coast.',
      preview: 'A wind advisory is in effect for Barcelona from 18:00 today.',
      date: new Date(now - 30 * HOUR).toISOString(),
      read: true,
      labels: ['inbox', 'alerts'],
    },
  ];
}

function inboxPayload() {
  const emails = buildInbox();
  return {
    emails,
    total: emails.length,
    unread: emails.filter((e) => !e.read).length,
    provider: 'demo',
    note: 'Demo inbox — connect a Gmail OAuth integration to replace this data.',
  };
}

// ─── GET / ────────────────────────────────────────────────────────────────────
router.get('/', (_req, res) => {
  res.json(inboxPayload());
});

// ─── GET /list ────────────────────────────────────────────────────────────────
router.get('/list', (_req, res) => {
  res.json(inboxPayload());
});

// ─── GET /count ───────────────────────────────────────────────────────────────
router.get('/count', (_req, res) => {
  const { total, unread } = inboxPayload();
  res.json({ total, unread });
});

module.exports = router;
