// System information service — fetches from backend API
const BACKEND = 'http://localhost:3001';

/**
 * Get system metrics (CPU, RAM, network, disk)
 * @returns {Promise<object>}
 */
export async function getMetrics() {
  try {
    const res = await fetch(`${BACKEND}/api/system/metrics`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    console.warn('Failed to fetch metrics:', error.message);
    // Return mock data when backend unavailable
    return {
      cpu: Math.round(Math.random() * 40 + 10),
      ram: {
        total: 16 * 1024 * 1024 * 1024,
        used: 8 * 1024 * 1024 * 1024,
        percent: 50,
      },
      network: {
        rx: Math.round(Math.random() * 500),
        tx: Math.round(Math.random() * 200),
      },
      disk: {
        total: 500 * 1024 * 1024 * 1024,
        used: 250 * 1024 * 1024 * 1024,
        percent: 50,
      },
      os: 'Windows 11',
      timestamp: Date.now(),
    };
  }
}

/**
 * Get running processes
 * @returns {Promise<Array>}
 */
export async function getProcesses() {
  try {
    const res = await fetch(`${BACKEND}/api/system/processes`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    console.warn('Failed to fetch processes:', error.message);
    return generateMockProcesses();
  }
}

/**
 * Get list of open windows
 * @returns {Promise<Array>}
 */
export async function getWindowsList() {
  try {
    const res = await fetch(`${BACKEND}/api/system/windows`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    console.warn('Failed to fetch windows:', error.message);
    return [];
  }
}

/**
 * Execute a command via backend
 * @param {string} command - PowerShell command
 * @returns {Promise<{success: boolean, stdout: string, stderr: string}>}
 */
export async function executeCommand(command) {
  try {
    const res = await fetch(`${BACKEND}/api/system/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Open an application
 * @param {string} app - app name or path
 * @returns {Promise<{success: boolean}>}
 */
export async function openApplication(app) {
  // Try Electron IPC first
  if (window.jarvis?.openApp) {
    return window.jarvis.openApp(app);
  }
  // Fall back to backend
  try {
    const res = await fetch(`${BACKEND}/api/commands/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app }),
    });
    return await res.json();
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Kill a process
 * @param {string} name - process name
 * @returns {Promise<{success: boolean}>}
 */
export async function killProcess(name) {
  try {
    const res = await fetch(`${BACKEND}/api/commands/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ process: name }),
    });
    return await res.json();
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Mock data helpers
function generateMockProcesses() {
  const mockProcs = [
    { name: 'chrome', pid: 1234, cpu: 15.2, mem: 512 },
    { name: 'node', pid: 5678, cpu: 8.5, mem: 256 },
    { name: 'electron', pid: 9012, cpu: 5.1, mem: 384 },
    { name: 'code', pid: 3456, cpu: 4.8, mem: 320 },
    { name: 'explorer', pid: 7890, cpu: 1.2, mem: 64 },
    { name: 'svchost', pid: 2345, cpu: 0.8, mem: 48 },
    { name: 'msedge', pid: 6789, cpu: 3.5, mem: 288 },
    { name: 'SearchHost', pid: 4567, cpu: 0.5, mem: 32 },
    { name: 'RuntimeBroker', pid: 8901, cpu: 0.3, mem: 24 },
    { name: 'antimalware', pid: 1357, cpu: 2.1, mem: 96 },
  ];
  return mockProcs.map(p => ({
    ...p,
    cpu: parseFloat((p.cpu + (Math.random() - 0.5) * 2).toFixed(1)),
    mem: Math.round(p.mem + (Math.random() - 0.5) * 50),
  }));
}
