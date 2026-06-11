const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jarvis', {
  // System commands
  executeCommand: (cmd) => ipcRenderer.invoke('execute-command', cmd),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  listWindows: () => ipcRenderer.invoke('list-windows'),
  openApp: (appPath) => ipcRenderer.invoke('open-app', appPath),
  closeApp: (processName) => ipcRenderer.invoke('close-app', processName),
  minimizeApp: (pid) => ipcRenderer.invoke('minimize-app', pid),
  maximizeApp: (pid) => ipcRenderer.invoke('maximize-app', pid),
  takeScreenshot: () => ipcRenderer.invoke('take-screenshot'),

  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowToggleFullscreen: () => ipcRenderer.invoke('window-toggle-fullscreen'),

  // Voice IPC bridge (renderer → main → renderer)
  onVoiceCommand: (callback) => {
    ipcRenderer.on('voice-command', (_event, text) => callback(text));
  },
  sendVoiceResult: (text) => {
    ipcRenderer.send('voice-result', text);
  },

  // Platform info
  platform: process.platform,
  isElectron: true,
});
