'use strict';

/**
 * JARVIS — System routes
 *
 * GET  /api/system/metrics    → live CPU / RAM / network / disk snapshot
 * GET  /api/system/processes  → top-20 processes by CPU
 * GET  /api/system/windows    → list of windows with titles (Windows-only)
 * POST /api/system/command    → run an arbitrary PowerShell command
 */

const express = require('express');
const { exec } = require('child_process');
const si = require('systeminformation');

const router = express.Router();

// ─── Shared constants ─────────────────────────────────────────────────────────
const GB = 1024 ** 3;
const KB = 1024;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Promisified child_process.exec with a sensible default timeout.
 * @param {string} cmd
 * @param {object} [options]
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
function execAsync(cmd, options = {}) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 15_000, ...options }, (err, stdout, stderr) => {
      if (err) return reject(Object.assign(err, { stderr: stderr?.trim() }));
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

// ─── GET /metrics ─────────────────────────────────────────────────────────────
/**
 * Returns a structured snapshot of current system resource usage.
 * All sizes in GB, network in KB/s, percentages as numbers 0-100.
 */
router.get('/metrics', async (_req, res) => {
  try {
    const [load, mem, netStats, disks] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.networkStats(),
      si.fsSize(),
    ]);

    const net = (Array.isArray(netStats) ? netStats[0] : netStats) || {};
    const diskList = Array.isArray(disks) ? disks : [disks];
    const primaryDisk = diskList.find(d => d.mount === 'C:')
      || diskList.find(d => d.mount === '/')
      || diskList[0]
      || {};

    res.json({
      cpu: {
        percent: parseFloat((load.currentLoad || 0).toFixed(1)),
        cores:   (load.cpus || []).map(c => parseFloat((c.load || 0).toFixed(1))),
      },
      ram: {
        total:   parseFloat((mem.total / GB).toFixed(2)),
        used:    parseFloat(((mem.total - mem.available) / GB).toFixed(2)),
        percent: parseFloat((((mem.total - mem.available) / mem.total) * 100).toFixed(1)),
      },
      network: {
        rx_sec:    parseFloat(((net.rx_sec || 0) / KB).toFixed(2)),
        tx_sec:    parseFloat(((net.tx_sec || 0) / KB).toFixed(2)),
        interface: net.iface || 'unknown',
      },
      disk: {
        total:   parseFloat(((primaryDisk.size || 0) / GB).toFixed(2)),
        used:    parseFloat(((primaryDisk.used || 0) / GB).toFixed(2)),
        percent: parseFloat((primaryDisk.use   || 0).toFixed(1)),
        mount:   primaryDisk.mount || '/',
        fs:      primaryDisk.fs   || 'unknown',
      },
      timestamp: Date.now(),
    });
  } catch (err) {
    console.error('[GET /api/system/metrics]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /processes ───────────────────────────────────────────────────────────
/**
 * Returns the top 20 processes by CPU usage.
 * Each entry: { name, pid, cpu (%), mem (%) }
 */
router.get('/processes', async (_req, res) => {
  try {
    const data = await si.processes();

    const top20 = (data.list || [])
      .sort((a, b) => (b.cpu || 0) - (a.cpu || 0))
      .slice(0, 20)
      .map(p => ({
        name: p.name,
        pid:  p.pid,
        cpu:  parseFloat((p.cpu || 0).toFixed(2)),
        mem:  parseFloat((p.mem || 0).toFixed(2)),
      }));

    res.json({ processes: top20, total: data.all || top20.length });
  } catch (err) {
    console.error('[GET /api/system/processes]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /windows ─────────────────────────────────────────────────────────────
/**
 * Returns all visible (non-empty title) windows on the desktop.
 * Windows-only. Gracefully returns an empty array on non-Windows systems.
 */
router.get('/windows', async (_req, res) => {
  const psCmd = [
    'Get-Process',
    "| Where-Object { $_.MainWindowTitle -ne '' }",
    '| Select-Object ProcessName, Id,',
    "  @{N='Title'; E={$_.MainWindowTitle}}",
    '| ConvertTo-Json -Depth 3',
  ].join(' ');

  try {
    const { stdout } = await execAsync(
      `powershell -NoProfile -NonInteractive -Command "${psCmd}"`,
    );

    let windows = [];
    if (stdout) {
      const parsed = JSON.parse(stdout);
      // PowerShell returns a plain object (not array) when there is only one result
      windows = Array.isArray(parsed) ? parsed : [parsed];
    }

    res.json({ windows });
  } catch (err) {
    // Degrade gracefully on non-Windows or when PowerShell is unavailable
    console.warn('[GET /api/system/windows]', err.message);
    res.json({ windows: [], warning: err.message });
  }
});

// ─── POST /command ────────────────────────────────────────────────────────────
/**
 * Executes an arbitrary PowerShell command and returns stdout/stderr.
 * Blocks a handful of obviously destructive patterns for basic safety.
 */
router.post('/command', async (req, res) => {
  const { command } = req.body || {};

  if (!command || typeof command !== 'string' || !command.trim()) {
    return res.status(400).json({
      success: false,
      error: 'command is required and must be a non-empty string',
    });
  }

  // Basic safety denylist — not a security boundary, just a guardrail
  const BLOCKED = /(?:rm\s+-rf|format\s+[a-z]:|del\s+\/[sf]|Remove-Item\s.*-Recurse.*-Force)/i;
  if (BLOCKED.test(command)) {
    return res.status(403).json({ success: false, error: 'Command blocked for safety reasons' });
  }

  try {
    const sanitized = command.replace(/"/g, '\\"');
    const { stdout, stderr } = await execAsync(
      `powershell -NoProfile -NonInteractive -Command "${sanitized}"`,
      { timeout: 30_000 },
    );
    res.json({ success: true, stdout, stderr });
  } catch (err) {
    console.error('[POST /api/system/command]', err.message);
    res.status(500).json({
      success: false,
      error:   err.message,
      stdout:  '',
      stderr:  err.stderr || '',
    });
  }
});

module.exports = router;
