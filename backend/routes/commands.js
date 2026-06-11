'use strict';

/**
 * JARVIS — Windows command routes
 *
 * POST /api/commands/open        → launch an application
 * POST /api/commands/close       → terminate a process
 * POST /api/commands/minimize    → minimize a window
 * POST /api/commands/maximize    → maximize a window
 * POST /api/commands/screenshot  → capture primary screen to temp folder
 * POST /api/commands/volume      → set system master volume (0-100)
 * POST /api/commands/search      → open browser with Google search URL
 * POST /api/commands/type        → simulate keyboard input via SendKeys
 */

const express = require('express');
const { exec } = require('child_process');
const path     = require('path');
const os       = require('os');

const router = express.Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Promisified exec that defaults to cmd.exe (required for `start` etc.).
 */
function execAsync(cmd, options = {}) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 20_000, shell: 'cmd.exe', ...options }, (err, stdout, stderr) => {
      if (err) return reject(Object.assign(err, { stderr: stderr?.trim() }));
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

/**
 * Run a PowerShell snippet. The script must not contain unescaped double-quotes.
 */
function psAsync(script, options = {}) {
  // Use -EncodedCommand to avoid shell-escaping headaches
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  return execAsync(`powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`, options);
}

/** Send a success response. */
function ok(res, data = {}) {
  return res.json({ success: true, ...data });
}

/** Send an error response and log. */
function fail(res, err, status = 500) {
  console.error('[commands]', err?.message || err);
  return res.status(status).json({ success: false, error: err?.message || String(err) });
}

// ─── Known application map (friendly name → shell command) ───────────────────
const APP_MAP = {
  // Browsers
  chrome:          'start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
  'google-chrome': 'start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
  firefox:         'start "" "C:\\Program Files\\Mozilla Firefox\\firefox.exe"',
  edge:            'start msedge',
  brave:           'start "" "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',

  // Developer tools
  vscode:          'start "" code',
  code:            'start "" code',
  terminal:        'start wt',
  'windows-terminal': 'start wt',
  cmd:             'start cmd',
  powershell:      'start powershell',
  pwsh:            'start pwsh',
  'git-bash':      'start "" "C:\\Program Files\\Git\\git-bash.exe"',

  // Office / Productivity
  notepad:         'start notepad',
  wordpad:         'start wordpad',
  word:            'start winword',
  excel:           'start excel',
  powerpoint:      'start powerpnt',
  outlook:         'start outlook',
  onenote:         'start onenote',

  // Windows system apps
  explorer:        'start explorer',
  'file-explorer': 'start explorer',
  calculator:      'start calc',
  paint:           'start mspaint',
  mspaint:         'start mspaint',
  snip:            'start snippingtool',
  snipping:        'start snippingtool',
  'task-manager':  'start taskmgr',
  taskmgr:         'start taskmgr',
  settings:        'start ms-settings:',
  control:         'start control',
  'control-panel': 'start control',
  regedit:         'start regedit',
  devmgmt:         'start devmgmt.msc',
  'device-manager':'start devmgmt.msc',
  msconfig:        'start msconfig',
  mmc:             'start mmc',
  'disk-management':'start diskmgmt.msc',
  'event-viewer':  'start eventvwr.msc',

  // Media & Communication
  vlc:     'start "" "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe"',
  spotify: 'start "" "%APPDATA%\\Spotify\\Spotify.exe"',
  discord: 'start "" "%LOCALAPPDATA%\\Discord\\Update.exe" --processStart Discord.exe',
  slack:   'start "" "%LOCALAPPDATA%\\slack\\slack.exe"',
  zoom:    'start "" "%APPDATA%\\Zoom\\bin\\Zoom.exe"',
  teams:   'start "" "%LOCALAPPDATA%\\Microsoft\\Teams\\current\\Teams.exe"',
  skype:   'start "" "%APPDATA%\\Microsoft\\Teams\\current\\Teams.exe"',
};

// ─── POST /open ───────────────────────────────────────────────────────────────
router.post('/open', async (req, res) => {
  const { app: appName, path: appPath } = req.body || {};

  if (!appName && !appPath) {
    return res.status(400).json({ success: false, error: 'Provide app name or path' });
  }

  try {
    let cmd;

    if (appPath) {
      cmd = `start "" "${appPath}"`;
    } else {
      const key = appName.toLowerCase().replace(/\s+/g, '-');
      cmd = APP_MAP[key] || `start "" ${appName}`;
    }

    await execAsync(cmd);
    ok(res, { message: `Opened: ${appPath || appName}`, command: cmd });
  } catch (err) {
    fail(res, err);
  }
});

// ─── POST /close ──────────────────────────────────────────────────────────────
router.post('/close', async (req, res) => {
  const { process: proc } = req.body || {};

  if (!proc) {
    return res.status(400).json({ success: false, error: 'Provide process name or PID' });
  }

  try {
    const isNumeric = /^\d+$/.test(String(proc));
    const cmd = isNumeric
      ? `taskkill /F /PID ${proc}`
      : `taskkill /F /IM "${proc}"`;

    const { stdout, stderr } = await execAsync(cmd);
    ok(res, { message: `Closed: ${proc}`, stdout, stderr });
  } catch (err) {
    fail(res, err);
  }
});

// ─── Shared PowerShell ShowWindow helper ─────────────────────────────────────
function buildShowWindowScript(pidOrName, swCode, isNumeric) {
  const winApiType = `
using System;
using System.Runtime.InteropServices;
public class JarvisWinAPI {
    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}
`;
  if (isNumeric) {
    return `
Add-Type -TypeDefinition @'
${winApiType}
'@
$p = Get-Process -Id ${pidOrName} -ErrorAction Stop
[JarvisWinAPI]::ShowWindow($p.MainWindowHandle, ${swCode}) | Out-Null
Write-Output "Done"
`.trim();
  }
  return `
Add-Type -TypeDefinition @'
${winApiType}
'@
Get-Process -Name '${String(pidOrName).replace(/'/g, "''")}' -ErrorAction Stop | ForEach-Object {
    [JarvisWinAPI]::ShowWindow($_.MainWindowHandle, ${swCode}) | Out-Null
}
Write-Output "Done"
`.trim();
}

// ─── POST /minimize ───────────────────────────────────────────────────────────
router.post('/minimize', async (req, res) => {
  const { pid, name } = req.body || {};
  if (!pid && !name) {
    return res.status(400).json({ success: false, error: 'Provide pid or name' });
  }

  const SW_MINIMIZE = 6;
  const target    = pid ?? name;
  const isNumeric = Boolean(pid) && /^\d+$/.test(String(pid));

  try {
    await psAsync(buildShowWindowScript(target, SW_MINIMIZE, isNumeric));
    ok(res, { message: `Minimized: ${target}` });
  } catch (err) {
    fail(res, err);
  }
});

// ─── POST /maximize ───────────────────────────────────────────────────────────
router.post('/maximize', async (req, res) => {
  const { pid, name } = req.body || {};
  if (!pid && !name) {
    return res.status(400).json({ success: false, error: 'Provide pid or name' });
  }

  const SW_MAXIMIZE = 3;
  const target    = pid ?? name;
  const isNumeric = Boolean(pid) && /^\d+$/.test(String(pid));

  try {
    await psAsync(buildShowWindowScript(target, SW_MAXIMIZE, isNumeric));
    ok(res, { message: `Maximized: ${target}` });
  } catch (err) {
    fail(res, err);
  }
});

// ─── POST /screenshot ─────────────────────────────────────────────────────────
router.post('/screenshot', async (req, res) => {
  const timestamp  = Date.now();
  const filename   = `screenshot_${timestamp}.png`;
  const outputPath = path.join(os.tmpdir(), filename);
  // PowerShell paths use backslashes; double-escape them inside a PS string
  const psPath = outputPath.replace(/\\/g, '\\\\');

  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$screen   = [System.Windows.Forms.Screen]::PrimaryScreen
$bounds   = $screen.Bounds
$bitmap   = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bitmap.Save('${psPath}', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
Write-Output '${psPath}'
`.trim();

  try {
    const { stdout } = await psAsync(script, { timeout: 15_000 });
    ok(res, {
      path:     stdout || outputPath,
      filename,
      message: 'Screenshot captured successfully',
    });
  } catch (err) {
    fail(res, err);
  }
});

// ─── POST /volume ─────────────────────────────────────────────────────────────
/**
 * Sets master volume via the Windows Audio API (waveOutSetVolume).
 * Falls back to nircmd if the PowerShell path fails.
 */
router.post('/volume', async (req, res) => {
  const { level } = req.body || {};
  const vol = parseInt(level, 10);

  if (isNaN(vol) || vol < 0 || vol > 100) {
    return res.status(400).json({
      success: false,
      error: 'level must be an integer 0-100',
    });
  }

  // waveOutSetVolume expects a 16-bit value per channel packed into a DWORD
  const rawVol = Math.round((vol / 100) * 65535);

  const script = `
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public class JarvisAudio {
    [DllImport("winmm.dll")]
    public static extern int waveOutSetVolume(System.IntPtr h, uint v);
}
'@
$v = ${rawVol}
[JarvisAudio]::waveOutSetVolume([System.IntPtr]::Zero, ($v -bor ($v -shl 16))) | Out-Null
Write-Output "Volume set to ${vol}%"
`.trim();

  try {
    await psAsync(script, { timeout: 10_000 });
    ok(res, { level: vol, message: `Volume set to ${vol}%` });
  } catch (psErr) {
    // Fallback: nircmd (if installed and on PATH)
    try {
      const nircmdVol = Math.round(vol * 655.35);
      await execAsync(`nircmd.exe setsysvolume ${nircmdVol}`);
      ok(res, { level: vol, message: `Volume set to ${vol}% (via nircmd)` });
    } catch {
      fail(res, psErr);
    }
  }
});

// ─── POST /search ─────────────────────────────────────────────────────────────
router.post('/search', async (req, res) => {
  const { query, engine = 'google' } = req.body || {};

  if (!query || typeof query !== 'string') {
    return res.status(400).json({ success: false, error: 'query is required' });
  }

  const engines = {
    google: 'https://www.google.com/search?q=',
    bing:   'https://www.bing.com/search?q=',
    duck:   'https://duckduckgo.com/?q=',
  };

  const base = engines[engine] || engines.google;
  const url  = `${base}${encodeURIComponent(query)}`;

  try {
    await execAsync(`start "" "${url}"`);
    ok(res, { url, message: `Searching for: ${query}` });
  } catch (err) {
    fail(res, err);
  }
});

// ─── POST /type ───────────────────────────────────────────────────────────────
/**
 * Sends keystrokes to the currently focused window using System.Windows.Forms.SendKeys.
 * Special SendKeys characters (+^%~(){}[]) are automatically escaped.
 */
router.post('/type', async (req, res) => {
  const { text } = req.body || {};

  if (!text || typeof text !== 'string') {
    return res.status(400).json({ success: false, error: 'text is required' });
  }

  // Escape all special SendKeys meta-characters
  const safeText = text.replace(/([+^%~(){}[\]])/g, '{$1}').replace(/'/g, "''");

  const script = `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('${safeText}')
Write-Output "Typed ${text.length} characters"
`.trim();

  try {
    await psAsync(script, { timeout: 10_000 });
    ok(res, { message: `Typed ${text.length} character(s)`, length: text.length });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
