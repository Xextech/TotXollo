'use strict';

/**
 * JARVIS — File-system routes
 *
 * GET    /api/files/list    → list directory contents with metadata
 * GET    /api/files/read    → read a text file (≤ 1 MB)
 * POST   /api/files/create  → create or overwrite a file
 * DELETE /api/files/delete  → delete a file or empty directory
 */

const express = require('express');
const fs      = require('fs');
const fsp     = require('fs/promises');
const path    = require('path');

const router = express.Router();

// ─── Constants ────────────────────────────────────────────────────────────────
const MAX_READ_BYTES = 1024 * 1024; // 1 MB

// ─── Path safety helper ───────────────────────────────────────────────────────
/**
 * Rejects any path that tries to escape with null bytes or URL-encoded tricks.
 * We do NOT restrict to a sandbox root because JARVIS is a trusted local tool;
 * the user has full access to their own machine.
 * @param {string} p
 * @returns {string} resolved absolute path
 */
function safePath(p) {
  if (!p || typeof p !== 'string') throw Object.assign(new Error('Path is required'), { status: 400 });
  if (p.includes('\0')) throw Object.assign(new Error('Invalid path: null byte'), { status: 400 });
  return path.resolve(p);
}

// ─── Stat → metadata ──────────────────────────────────────────────────────────
function statToMeta(name, stats, fullPath) {
  const type = stats.isDirectory() ? 'directory'
    : stats.isSymbolicLink()       ? 'symlink'
    : 'file';

  return {
    name,
    path:     fullPath,
    type,
    size:     stats.size,
    modified: stats.mtime.toISOString(),
    created:  stats.birthtime.toISOString(),
    readonly: !!(stats.mode & 0o200) === false, // true if write bit is unset
    hidden:   name.startsWith('.'),
  };
}

// ─── GET /list ────────────────────────────────────────────────────────────────
/**
 * Lists the contents of a directory.
 * Query params:
 *   path      {string} directory path (default: C:\ on Windows, / on Unix)
 *   showHidden {boolean} include dot-files (default: false)
 */
router.get('/list', async (req, res) => {
  const {
    path: dirPath = process.platform === 'win32' ? 'C:\\' : '/',
    showHidden = 'false',
  } = req.query;

  let resolved;
  try {
    resolved = safePath(dirPath);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const entries = await fsp.readdir(resolved, { withFileTypes: true });
    const items   = [];

    for (const entry of entries) {
      if (showHidden !== 'true' && entry.name.startsWith('.')) continue;

      const fullPath = path.join(resolved, entry.name);
      try {
        const stats = await fsp.stat(fullPath);
        items.push(statToMeta(entry.name, stats, fullPath));
      } catch {
        // Permission denied or broken symlink — include with minimal info
        items.push({
          name:     entry.name,
          path:     fullPath,
          type:     entry.isDirectory() ? 'directory' : 'file',
          size:     0,
          modified: null,
          created:  null,
          readonly: true,
          hidden:   entry.name.startsWith('.'),
          error:    'Access denied',
        });
      }
    }

    // Sort: directories first, then files, both alphabetically
    items.sort((a, b) => {
      if (a.type === 'directory' && b.type !== 'directory') return -1;
      if (a.type !== 'directory' && b.type === 'directory') return 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });

    res.json({ path: resolved, items, total: items.length });
  } catch (err) {
    const status = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' ? 403 : 500;
    res.status(status).json({ error: err.message });
  }
});

// ─── GET /read ────────────────────────────────────────────────────────────────
/**
 * Returns the text content of a file.
 * Refuses files larger than 1 MB or binary files (heuristic).
 * Query params:
 *   path {string} absolute file path
 */
router.get('/read', async (req, res) => {
  const { path: filePath, encoding = 'utf8' } = req.query;

  let resolved;
  try {
    resolved = safePath(filePath);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const stats = await fsp.stat(resolved);

    if (stats.isDirectory()) {
      return res.status(400).json({ error: 'Path is a directory, not a file' });
    }
    if (stats.size > MAX_READ_BYTES) {
      return res.status(413).json({
        error: `File too large (${(stats.size / 1024).toFixed(0)} KB). Maximum is 1 MB.`,
        size: stats.size,
      });
    }

    const content = await fsp.readFile(resolved, encoding === 'base64' ? 'base64' : 'utf8');

    // Simple binary heuristic: if many null bytes exist, refuse
    if (encoding !== 'base64' && content.includes('\0')) {
      return res.status(415).json({ error: 'File appears to be binary. Use encoding=base64.' });
    }

    res.json({
      path:    resolved,
      content,
      size:    stats.size,
      modified: stats.mtime.toISOString(),
      encoding: encoding === 'base64' ? 'base64' : 'utf8',
    });
  } catch (err) {
    const status = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' ? 403 : 500;
    res.status(status).json({ error: err.message });
  }
});

// ─── POST /create ─────────────────────────────────────────────────────────────
/**
 * Creates (or overwrites) a file with given content.
 * Body: { path: string, content: string, encoding?: 'utf8' | 'base64' }
 */
router.post('/create', async (req, res) => {
  const { path: filePath, content = '', encoding = 'utf8' } = req.body || {};

  let resolved;
  try {
    resolved = safePath(filePath);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    // Ensure parent directory exists
    await fsp.mkdir(path.dirname(resolved), { recursive: true });

    const writeEncoding = encoding === 'base64' ? 'base64' : 'utf8';
    await fsp.writeFile(resolved, content, writeEncoding);

    const stats = await fsp.stat(resolved);
    res.status(201).json({
      success:  true,
      path:     resolved,
      size:     stats.size,
      message: `File created: ${path.basename(resolved)}`,
    });
  } catch (err) {
    const status = err.code === 'EACCES' ? 403 : 500;
    res.status(status).json({ error: err.message });
  }
});

// ─── DELETE /delete ───────────────────────────────────────────────────────────
/**
 * Deletes a file or empty directory.
 * Body: { path: string, recursive?: boolean }
 * recursive=true deletes non-empty directories — requires explicit opt-in.
 */
router.delete('/delete', async (req, res) => {
  const { path: targetPath, recursive = false } = req.body || {};

  let resolved;
  try {
    resolved = safePath(targetPath);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  // Safety guard: refuse to delete root or drive letters
  const danger = /^([A-Za-z]:\\?|\/){0,2}$/.test(resolved);
  if (danger) {
    return res.status(403).json({ error: 'Refusing to delete a root or drive path' });
  }

  try {
    const stats = await fsp.stat(resolved);

    if (stats.isDirectory()) {
      if (recursive === true || recursive === 'true') {
        await fsp.rm(resolved, { recursive: true, force: true });
      } else {
        await fsp.rmdir(resolved); // Throws if directory is non-empty
      }
    } else {
      await fsp.unlink(resolved);
    }

    res.json({
      success: true,
      path:    resolved,
      message: `Deleted: ${path.basename(resolved)}`,
    });
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'File or directory not found' });
    }
    if (err.code === 'EACCES') {
      return res.status(403).json({ error: 'Permission denied' });
    }
    if (err.code === 'ENOTEMPTY') {
      return res.status(409).json({
        error: 'Directory is not empty. Pass recursive=true to delete it and its contents.',
      });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
