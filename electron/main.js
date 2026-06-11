const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const { exec, spawn } = require('child_process');
const si = require('systeminformation');

let mainWindow = null;
let tray = null;
let backendProcess = null;
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// ─── Boot backend ────────────────────────────────────────────────────────────
function startBackend() {
  const serverPath = path.join(__dirname, '..', 'backend', 'server.js');
  backendProcess = spawn(process.execPath, [serverPath], {
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: 'pipe',
  });
  backendProcess.stdout.on('data', (d) => console.log('[BACKEND]', d.toString().trim()));
  backendProcess.stderr.on('data', (d) => console.error('[BACKEND ERR]', d.toString().trim()));
  backendProcess.on('exit', (code) => console.log('[BACKEND] exited with code', code));
}

// ─── Create window ────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: false,
    frame: false,
    transparent: false,
    backgroundColor: '#000814',
    alwaysOnTop: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ─── Tray ─────────────────────────────────────────────────────────────────────
function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
  } catch {
    icon = nativeImage.createEmpty();
  }

  tray = new Tray(icon);
  const menu = Menu.buildFromTemplate([
    { label: 'Show JARVIS', click: () => mainWindow?.show() },
    { label: 'Hide JARVIS', click: () => mainWindow?.hide() },
    { type: 'separator' },
    { label: 'Reload', click: () => mainWindow?.reload() },
    { label: 'DevTools', click: () => mainWindow?.webContents.openDevTools({ mode: 'detach' }) },
    { type: 'separator' },
    { label: 'Quit JARVIS', click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  tray.setToolTip('JARVIS AI Assistant');
  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow?.show();
    }
  });
}

// ─── App lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  if (!isDev) startBackend();
  createWindow();
  createTray();

  // Alt+J toggle
  globalShortcut.register('Alt+J', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (backendProcess) backendProcess.kill();
});

app.on('before-quit', () => { app.isQuitting = true; });

// ─── IPC: execute PowerShell command ─────────────────────────────────────────
ipcMain.handle('execute-command', async (_event, cmd) => {
  return new Promise((resolve) => {
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${cmd.replace(/"/g, '\\"')}"`,
      { timeout: 15000 },
      (err, stdout, stderr) => {
        resolve({ success: !err, stdout: stdout?.trim(), stderr: stderr?.trim(), error: err?.message });
      }
    );
  });
});

// ─── IPC: system info ────────────────────────────────────────────────────────
ipcMain.handle('get-system-info', async () => {
  try {
    const [cpu, mem, net, disk, osInfo] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.networkStats(),
      si.fsSize(),
      si.osInfo(),
    ]);
    return {
      cpu: Math.round(cpu.currentLoad),
      ram: {
        total: mem.total,
        used: mem.used,
        percent: Math.round((mem.used / mem.total) * 100),
      },
      network: net[0] ? {
        rx: Math.round(net[0].rx_sec / 1024),
        tx: Math.round(net[0].tx_sec / 1024),
      } : { rx: 0, tx: 0 },
      disk: disk[0] ? {
        total: disk[0].size,
        used: disk[0].used,
        percent: Math.round(disk[0].use),
      } : null,
      os: osInfo.distro,
    };
  } catch (e) {
    return { error: e.message };
  }
});

// ─── IPC: list open windows (PowerShell) ─────────────────────────────────────
ipcMain.handle('list-windows', async () => {
  return new Promise((resolve) => {
    exec(
      `powershell -NoProfile -Command "Get-Process | Where-Object {$_.MainWindowTitle -ne ''} | Select-Object ProcessName,Id,@{N='Title';E={$_.MainWindowTitle}} | ConvertTo-Json"`,
      { timeout: 10000 },
      (err, stdout) => {
        if (err) { resolve([]); return; }
        try {
          const parsed = JSON.parse(stdout);
          resolve(Array.isArray(parsed) ? parsed : [parsed]);
        } catch { resolve([]); }
      }
    );
  });
});

// ─── IPC: open app ────────────────────────────────────────────────────────────
ipcMain.handle('open-app', async (_event, appPath) => {
  return new Promise((resolve) => {
    if (appPath.startsWith('http')) {
      shell.openExternal(appPath);
      resolve({ success: true });
    } else {
      exec(`start "" "${appPath}"`, { shell: true }, (err) => {
        resolve({ success: !err, error: err?.message });
      });
    }
  });
});

// ─── IPC: close app by process name ──────────────────────────────────────────
ipcMain.handle('close-app', async (_event, processName) => {
  return new Promise((resolve) => {
    exec(
      `powershell -NoProfile -Command "Stop-Process -Name '${processName}' -Force -ErrorAction SilentlyContinue"`,
      (err) => resolve({ success: !err, error: err?.message })
    );
  });
});

// ─── IPC: minimize window by PID ─────────────────────────────────────────────
ipcMain.handle('minimize-app', async (_event, pid) => {
  return new Promise((resolve) => {
    exec(
      `powershell -NoProfile -Command "(Get-Process -Id ${pid}).MinimizeWindow()"`,
      (err) => resolve({ success: !err })
    );
  });
});

// ─── IPC: maximize window by PID ─────────────────────────────────────────────
ipcMain.handle('maximize-app', async (_event, pid) => {
  return new Promise((resolve) => {
    exec(
      `powershell -NoProfile -Command "[System.Runtime.InteropServices.Marshal]::GetActiveObject('Shell.Application')"`,
      (err) => resolve({ success: !err })
    );
  });
});

// ─── IPC: screenshot ─────────────────────────────────────────────────────────
ipcMain.handle('take-screenshot', async () => {
  return new Promise((resolve) => {
    const ts = Date.now();
    const outPath = path.join(app.getPath('pictures'), `jarvis_screenshot_${ts}.png`);
    const ps = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen | ForEach-Object { $bmp = New-Object System.Drawing.Bitmap($_.Bounds.Width, $_.Bounds.Height); $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($_.Bounds.Location, [System.Drawing.Point]::Empty, $_.Bounds.Size); $bmp.Save('${outPath.replace(/\\/g, '\\\\')}') }`;
    exec(`powershell -NoProfile -Command "${ps}"`, (err) => {
      resolve({ success: !err, path: outPath, error: err?.message });
    });
  });
});

// ─── IPC: window controls ─────────────────────────────────────────────────────
ipcMain.handle('window-minimize', () => mainWindow?.minimize());
ipcMain.handle('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.restore();
  else mainWindow?.maximize();
});
ipcMain.handle('window-close', () => mainWindow?.close());
ipcMain.handle('window-toggle-fullscreen', () => {
  mainWindow?.setFullScreen(!mainWindow.isFullScreen());
});
