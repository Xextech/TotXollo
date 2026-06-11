'use strict';

/**
 * JARVIS — Windows Control Service
 *
 * All public functions return Promises and resolve with a result object.
 * Designed for Windows; functions that require PowerShell or Windows APIs
 * will reject gracefully on non-Windows systems.
 *
 * Public API:
 *   openApplication(name)          → launch app by friendly name or path
 *   closeApplication(name)         → taskkill by name or PID
 *   getOpenWindows()               → list of visible windows
 *   setVolume(level)               → set master volume 0-100
 *   takeScreenshot(outputPath?)    → capture primary screen
 *   typeText(text)                 → simulate keyboard input
 *   moveMouse(x, y)                → move cursor to screen coordinates
 *   clickMouse(button?)            → click mouse button
 *   getClipboard()                 → read clipboard text
 *   setClipboard(text)             → write text to clipboard
 *   runPowerShell(cmd)             → run arbitrary PowerShell and return output
 */

const { exec } = require('child_process');
const path     = require('path');
const os       = require('os');

// ─── Internal exec helpers ────────────────────────────────────────────────────

/**
 * Promisified child_process.exec.
 * Uses cmd.exe so that `start`, `taskkill` etc. work correctly.
 * @param {string} cmd
 * @param {object} [opts]
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
function execAsync(cmd, opts = {}) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 20_000, shell: 'cmd.exe', ...opts }, (err, stdout, stderr) => {
      if (err) return reject(Object.assign(err, { stderr: stderr?.trim() }));
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

/**
 * Runs a PowerShell script using -EncodedCommand to bypass shell-escaping issues.
 * The script should be a plain multi-line string — do NOT pre-escape it.
 * @param {string} script  PowerShell script body
 * @param {object} [opts]
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
function psExec(script, opts = {}) {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  return execAsync(
    `powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`,
    opts,
  );
}

// ─── Known application map ────────────────────────────────────────────────────
const APP_MAP = {
  // Browsers
  chrome:          'start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
  'google-chrome': 'start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
  firefox:         'start "" "C:\\Program Files\\Mozilla Firefox\\firefox.exe"',
  edge:            'start msedge',
  brave:           'start "" "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',

  // Dev tools
  vscode:             'start "" code',
  code:               'start "" code',
  terminal:           'start wt',
  'windows-terminal': 'start wt',
  cmd:                'start cmd',
  powershell:         'start powershell',

  // Office
  notepad:    'start notepad',
  wordpad:    'start wordpad',
  word:       'start winword',
  excel:      'start excel',
  powerpoint: 'start powerpnt',
  outlook:    'start outlook',

  // System
  explorer:        'start explorer',
  'file-explorer': 'start explorer',
  calculator:      'start calc',
  paint:           'start mspaint',
  'task-manager':  'start taskmgr',
  settings:        'start ms-settings:',
  control:         'start control',

  // Media / comms
  vlc:     'start "" "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe"',
  spotify: 'start "" "%APPDATA%\\Spotify\\Spotify.exe"',
  discord: 'start "" "%LOCALAPPDATA%\\Discord\\Update.exe" --processStart Discord.exe',
  slack:   'start "" "%LOCALAPPDATA%\\slack\\slack.exe"',
  zoom:    'start "" "%APPDATA%\\Zoom\\bin\\Zoom.exe"',
  teams:   'start "" "%LOCALAPPDATA%\\Microsoft\\Teams\\current\\Teams.exe"',
};

// ─── Public functions ─────────────────────────────────────────────────────────

/**
 * Launches an application by friendly name or absolute path.
 * @param {string} nameOrPath  Friendly name (key in APP_MAP) or full file path
 * @returns {Promise<{success: boolean, command: string}>}
 */
async function openApplication(nameOrPath) {
  const key = nameOrPath.toLowerCase().replace(/\s+/g, '-');
  const cmd = APP_MAP[key]
    || (path.isAbsolute(nameOrPath) ? `start "" "${nameOrPath}"` : `start "" ${nameOrPath}`);

  await execAsync(cmd);
  return { success: true, command: cmd };
}

/**
 * Terminates a process by name or PID using taskkill.
 * @param {string|number} nameOrPid
 * @returns {Promise<{success: boolean, stdout: string}>}
 */
async function closeApplication(nameOrPid) {
  const isNumeric = /^\d+$/.test(String(nameOrPid));
  const cmd = isNumeric
    ? `taskkill /F /PID ${nameOrPid}`
    : `taskkill /F /IM "${nameOrPid}"`;

  const { stdout, stderr } = await execAsync(cmd);
  return { success: true, stdout, stderr };
}

/**
 * Returns an array of all visible desktop windows (non-empty title).
 * Windows-only. Returns empty array on other platforms.
 * @returns {Promise<Array<{ProcessName: string, Id: number, Title: string}>>}
 */
async function getOpenWindows() {
  const script = `
Get-Process |
  Where-Object { $_.MainWindowTitle -ne '' } |
  Select-Object ProcessName, Id, @{N='Title';E={$_.MainWindowTitle}} |
  ConvertTo-Json -Depth 3
`.trim();

  try {
    const { stdout } = await psExec(script);
    if (!stdout) return [];
    const parsed = JSON.parse(stdout);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

/**
 * Sets the system master volume.
 * Uses waveOutSetVolume (winmm.dll); falls back to nircmd.
 * @param {number} level  0-100
 * @returns {Promise<{success: boolean, level: number}>}
 */
async function setVolume(level) {
  const vol = Math.max(0, Math.min(100, parseInt(level, 10)));
  if (isNaN(vol)) throw new Error('level must be a number 0-100');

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
Write-Output "OK"
`.trim();

  try {
    await psExec(script, { timeout: 10_000 });
    return { success: true, level: vol };
  } catch (psErr) {
    // Fallback: nircmd
    try {
      const nircmdVol = Math.round(vol * 655.35);
      await execAsync(`nircmd.exe setsysvolume ${nircmdVol}`);
      return { success: true, level: vol, via: 'nircmd' };
    } catch {
      throw psErr; // surface the original PS error
    }
  }
}

/**
 * Captures the primary screen to a PNG file.
 * @param {string} [outputPath]  Full path for the output PNG.
 *   Defaults to %TEMP%\jarvis_screenshot_<timestamp>.png
 * @returns {Promise<{success: boolean, path: string}>}
 */
async function takeScreenshot(outputPath) {
  const target = outputPath
    || path.join(os.tmpdir(), `jarvis_screenshot_${Date.now()}.png`);

  // PowerShell uses backslashes; escape them for the string literal
  const psTarget = target.replace(/\\/g, '\\\\');

  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$screen   = [System.Windows.Forms.Screen]::PrimaryScreen
$bounds   = $screen.Bounds
$bitmap   = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bitmap.Save('${psTarget}', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
Write-Output '${psTarget}'
`.trim();

  const { stdout } = await psExec(script, { timeout: 15_000 });
  return { success: true, path: stdout || target };
}

/**
 * Simulates keyboard input using System.Windows.Forms.SendKeys.
 * Special SendKeys characters are automatically escaped.
 * @param {string} text
 * @returns {Promise<{success: boolean, length: number}>}
 */
async function typeText(text) {
  if (typeof text !== 'string') throw new Error('text must be a string');

  // Escape all SendKeys meta-characters
  const safe = text
    .replace(/([+^%~(){}[\]])/g, '{$1}')
    .replace(/'/g, "''");   // PowerShell string escaping

  const script = `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('${safe}')
Write-Output "OK"
`.trim();

  await psExec(script, { timeout: 10_000 });
  return { success: true, length: text.length };
}

/**
 * Moves the mouse cursor to absolute screen coordinates.
 * @param {number} x
 * @param {number} y
 * @returns {Promise<{success: boolean, x: number, y: number}>}
 */
async function moveMouse(x, y) {
  const xi = Math.round(x);
  const yi = Math.round(y);

  const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class JarvisMouse {
    [DllImport("user32.dll", SetLastError=true)]
    public static extern bool SetCursorPos(int X, int Y);
}
'@
[JarvisMouse]::SetCursorPos(${xi}, ${yi}) | Out-Null
Write-Output "OK"
`.trim();

  await psExec(script, { timeout: 5_000 });
  return { success: true, x: xi, y: yi };
}

/**
 * Simulates a mouse click.
 * @param {'left'|'right'|'middle'} [button='left']
 * @returns {Promise<{success: boolean, button: string}>}
 */
async function clickMouse(button = 'left') {
  // mouse_event flags
  const DOWN_UP = {
    left:   { down: 0x0002, up: 0x0004 },
    right:  { down: 0x0008, up: 0x0010 },
    middle: { down: 0x0020, up: 0x0040 },
  };

  const flags = DOWN_UP[button] || DOWN_UP.left;

  const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class JarvisClick {
    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);
}
'@
[JarvisClick]::mouse_event(${flags.down}, 0, 0, 0, 0)
[JarvisClick]::mouse_event(${flags.up},   0, 0, 0, 0)
Write-Output "OK"
`.trim();

  await psExec(script, { timeout: 5_000 });
  return { success: true, button };
}

/**
 * Reads text from the Windows clipboard.
 * @returns {Promise<{success: boolean, text: string}>}
 */
async function getClipboard() {
  const script = `
Add-Type -AssemblyName System.Windows.Forms
$text = [System.Windows.Forms.Clipboard]::GetText()
Write-Output $text
`.trim();

  const { stdout } = await psExec(script, { timeout: 5_000 });
  return { success: true, text: stdout };
}

/**
 * Writes text to the Windows clipboard.
 * @param {string} text
 * @returns {Promise<{success: boolean}>}
 */
async function setClipboard(text) {
  if (typeof text !== 'string') throw new Error('text must be a string');

  const safe = text.replace(/'/g, "''");

  const script = `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Clipboard]::SetText('${safe}')
Write-Output "OK"
`.trim();

  await psExec(script, { timeout: 5_000 });
  return { success: true };
}

/**
 * Runs an arbitrary PowerShell command and returns its output.
 * This is the base utility that all other PS-based functions build on.
 * @param {string} cmd  PowerShell script or command string
 * @returns {Promise<{success: boolean, stdout: string, stderr: string}>}
 */
async function runPowerShell(cmd) {
  const { stdout, stderr } = await psExec(cmd, { timeout: 30_000 });
  return { success: true, stdout, stderr };
}

// ─── Exports ──────────────────────────────────────────────────────────────────
module.exports = {
  openApplication,
  closeApplication,
  getOpenWindows,
  setVolume,
  takeScreenshot,
  typeText,
  moveMouse,
  clickMouse,
  getClipboard,
  setClipboard,
  runPowerShell,
};
