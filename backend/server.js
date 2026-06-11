'use strict';

/**
 * JARVIS AI Windows Assistant — Backend Server
 *
 * Express REST API + WebSocket server for real-time system metrics streaming.
 * .env is loaded from the parent directory so backend and frontend share one file.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const express             = require('express');
const cors                = require('cors');
const http                = require('http');
const { WebSocketServer } = require('ws');
const si                  = require('systeminformation');

// ─── Route modules ────────────────────────────────────────────────────────────
const systemRoutes  = require('./routes/system');
const weatherRoutes = require('./routes/weather');
const newsRoutes    = require('./routes/news');
const commandRoutes = require('./routes/commands');
const fileRoutes    = require('./routes/files');
const claudeRoutes  = require('./routes/claude');
const geminiRoutes  = require('./routes/gemini');
const emailRoutes   = require('./routes/emails');

// ─── Constants ────────────────────────────────────────────────────────────────
const PORT = process.env.BACKEND_PORT || 3001;
const GB   = 1024 ** 3;
const KB   = 1024;

// ─── Express app ──────────────────────────────────────────────────────────────
const app = express();

app.use(cors({
  origin:       process.env.FRONTEND_ORIGIN || '*',
  methods:      ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Structured request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({ status: 'JARVIS backend online', version: '1.0.0' });
});

// ─── Mounted API routes ───────────────────────────────────────────────────────
app.use('/api/system',   systemRoutes);
app.use('/api/weather',  weatherRoutes);
app.use('/api/news',     newsRoutes);
app.use('/api/commands', commandRoutes);
app.use('/api/files',    fileRoutes);
app.use('/api/claude',   claudeRoutes);
app.use('/api/gemini',   geminiRoutes);

// Voice command endpoint — receives text from Python voice_processor.py
app.post('/api/voice/command', (req, res) => {
  const { text, source, timestamp } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });
  console.log(`[Voice] Command from ${source || 'unknown'}: "${text}"`);
  // Broadcast to any connected WebSocket clients so the frontend can react
  const payload = JSON.stringify({ type: 'voice_command', text, source, timestamp: timestamp || Date.now() });
  wss.clients.forEach(client => {
    if (client.readyState === client.OPEN) client.send(payload);
  });
  res.json({ received: true, text });
});

// Gesture events endpoint — receives events from Python gesture_control.py
app.post('/api/gestures', (req, res) => {
  const { gesture, data, timestamp } = req.body;
  if (!gesture) return res.status(400).json({ error: 'gesture is required' });
  console.log(`[Gesture] ${gesture}`, data || '');
  const payload = JSON.stringify({ type: 'gesture', gesture, data, timestamp: timestamp || Date.now() });
  wss.clients.forEach(client => {
    if (client.readyState === client.OPEN) client.send(payload);
  });
  res.json({ received: true, gesture });
});

// Email routes — demo inbox until a real Gmail/Outlook OAuth integration is wired up
app.use('/api/emails', emailRoutes);

// ─── 404 handler ──────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ─── Global error handler ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.stack || err.message || err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ─── HTTP server ──────────────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── WebSocket server — real-time metrics streaming ───────────────────────────
const wss = new WebSocketServer({ server, path: '/ws/metrics' });

/**
 * Collects a snapshot of key system metrics.
 * All numeric values are rounded to avoid noisy decimal drift on the frontend.
 * @returns {Promise<object>}
 */
async function collectMetrics() {
  try {
    const [load, mem, netStats, disks] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.networkStats(),
      si.fsSize(),
    ]);

    // Network: prefer the first active interface
    const net = (Array.isArray(netStats) ? netStats[0] : netStats) || {};

    // Disk: prefer C: on Windows, otherwise / on Unix, else first entry
    const diskList = Array.isArray(disks) ? disks : [disks];
    const primaryDisk = diskList.find(d => d.mount === 'C:')
      || diskList.find(d => d.mount === '/')
      || diskList[0]
      || {};

    return {
      type: 'metrics',
      cpu: {
        percent: parseFloat((load.currentLoad || 0).toFixed(1)),
        cores: (load.cpus || []).map(c => parseFloat((c.load || 0).toFixed(1))),
      },
      ram: {
        total:   parseFloat((mem.total / GB).toFixed(2)),
        used:    parseFloat(((mem.total - mem.available) / GB).toFixed(2)),
        percent: parseFloat((((mem.total - mem.available) / mem.total) * 100).toFixed(1)),
      },
      network: {
        rx_sec:    parseFloat(((net.rx_sec || 0) / KB).toFixed(2)),  // KB/s
        tx_sec:    parseFloat(((net.tx_sec || 0) / KB).toFixed(2)),  // KB/s
        interface: net.iface || 'unknown',
      },
      disk: {
        total:   parseFloat(((primaryDisk.size || 0) / GB).toFixed(2)),
        used:    parseFloat(((primaryDisk.used || 0) / GB).toFixed(2)),
        percent: parseFloat((primaryDisk.use   || 0).toFixed(1)),
        mount:   primaryDisk.mount || '/',
        fs:      primaryDisk.fs || 'unknown',
      },
      timestamp: Date.now(),
    };
  } catch (err) {
    console.error('[Metrics] Collection error:', err.message);
    return { type: 'error', message: err.message, timestamp: Date.now() };
  }
}

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`[WS] Client connected: ${clientIp}`);

  let intervalId = null;

  const push = async () => {
    if (ws.readyState !== ws.OPEN) return;
    try {
      const payload = await collectMetrics();
      ws.send(JSON.stringify(payload));
    } catch (err) {
      console.error('[WS] Send error:', err.message);
    }
  };

  // Immediate snapshot so the UI populates instantly, then stream every 2 s
  push();
  intervalId = setInterval(push, 2000);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      // Allow clients to request an on-demand refresh
      if (msg.type === 'ping' || msg.type === 'refresh' || msg.type === 'request_metrics') {
        push();
      }
    } catch {
      // Ignore malformed / non-JSON messages
    }
  });

  ws.on('close', (code, reason) => {
    clearInterval(intervalId);
    console.log(`[WS] Client disconnected: ${clientIp} (code=${code} reason=${reason})`);
  });

  ws.on('error', (err) => {
    clearInterval(intervalId);
    console.error(`[WS] Error for ${clientIp}:`, err.message);
  });
});

// ─── Start listening ───────────────────────────────────────────────────────────
server.listen(PORT, () => {
  const bar = '═'.repeat(52);
  console.log(`╔${bar}╗`);
  console.log(`║          JARVIS AI Windows Assistant v1.0.0         ║`);
  console.log(`╚${bar}╝`);
  console.log(`  HTTP      → http://localhost:${PORT}`);
  console.log(`  WebSocket → ws://localhost:${PORT}/ws/metrics`);
  console.log('');
  console.log('  Mounted routes:');
  console.log(`    GET  /                → health check`);
  console.log(`    *    /api/system      → system metrics & Windows control`);
  console.log(`    *    /api/weather     → current weather & forecast`);
  console.log(`    *    /api/news        → news headlines & search`);
  console.log(`    *    /api/commands    → Windows app/window commands`);
  console.log(`    *    /api/files       → file system CRUD`);
  console.log(`    *    /api/emails      → email inbox (demo data)`);
  console.log(`    *    /api/claude      → Anthropic Claude AI proxy`);
  console.log(`    *    /api/gemini      → Google Gemini AI proxy`);
  console.log(`    POST /api/voice/command → Python voice processor endpoint`);
  console.log(`    POST /api/gestures    → Python gesture control endpoint`);
  console.log(`    WS   /ws/metrics      → real-time metrics stream`);
  console.log('');
});

// ─── Graceful shutdown ────────────────────────────────────────────────────────
function shutdown(signal) {
  console.log(`\n[Server] ${signal} received — shutting down gracefully…`);
  // Close all WS clients cleanly
  wss.clients.forEach(client => {
    try { client.terminate(); } catch { /* ignore */ }
  });
  server.close(() => {
    console.log('[Server] HTTP server closed. Goodbye.');
    process.exit(0);
  });
  // Force exit after 8 s if something hangs
  setTimeout(() => {
    console.error('[Server] Forced exit after timeout.');
    process.exit(1);
  }, 8000);
}

process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err.stack || err.message);
  // Do NOT exit — let the server keep running unless critical
});
process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]', reason);
});

module.exports = { app, server, wss }; // export for testing
