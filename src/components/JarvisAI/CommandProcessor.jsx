// Command processor — routes voice/text commands to appropriate actions
const BACKEND = 'http://localhost:3001';

const APP_ALIASES = {
  chrome: 'chrome',
  browser: 'chrome',
  'google chrome': 'chrome',
  firefox: 'firefox',
  edge: 'msedge',
  'vs code': 'code',
  vscode: 'code',
  'visual studio code': 'code',
  notepad: 'notepad',
  explorer: 'explorer',
  terminal: 'wt',
  'command prompt': 'cmd',
  cmd: 'cmd',
  spotify: 'spotify',
  discord: 'discord',
  slack: 'slack',
  zoom: 'zoom',
  'task manager': 'taskmgr',
  taskmgr: 'taskmgr',
  calculator: 'calc',
  paint: 'mspaint',
  wordpad: 'wordpad',
  word: 'winword',
  excel: 'excel',
  powerpoint: 'powerpnt',
  outlook: 'outlook',
  teams: 'teams',
  obs: 'obs64',
  vlc: 'vlc',
};

/**
 * Process a command and execute the appropriate action
 * @param {string} command - raw command text
 * @returns {Promise<{handled: boolean, response: string}|null>}
 */
export async function processCommand(command) {
  const cmd = command.toLowerCase().trim();

  // Open app
  const openMatch = cmd.match(/^(?:open|launch|start|run)\s+(.+)$/);
  if (openMatch) {
    const appName = openMatch[1].trim();
    return handleOpenApp(appName);
  }

  // Close app
  const closeMatch = cmd.match(/^(?:close|quit|kill|exit)\s+(.+)$/);
  if (closeMatch) {
    const appName = closeMatch[1].trim();
    return handleCloseApp(appName);
  }

  // Web search
  const searchMatch = cmd.match(/^(?:search|google|find|look up)\s+(.+)$/);
  if (searchMatch) {
    const query = searchMatch[1].trim();
    return handleSearch(query);
  }

  // Volume control
  if (cmd.includes('volume up') || cmd.includes('turn up')) {
    return handleVolumeChange('up');
  }
  if (cmd.includes('volume down') || cmd.includes('turn down') || cmd.includes('quieter')) {
    return handleVolumeChange('down');
  }
  if (cmd.includes('mute') || cmd.includes('silence')) {
    return handleMute();
  }

  // Screenshot
  if (cmd.includes('screenshot') || cmd.includes('capture screen') || cmd.includes('take a screenshot')) {
    return handleScreenshot();
  }

  // System info queries
  if (cmd.includes('cpu') || cmd.includes('processor')) {
    return { handled: true, response: 'Displaying CPU metrics on the system panel, sir.' };
  }
  if (cmd.includes('ram') || cmd.includes('memory')) {
    return { handled: true, response: 'Memory utilization is displayed on the system panel.' };
  }

  // Minimize/maximize
  const minimizeMatch = cmd.match(/^minimize\s+(.+)$/);
  if (minimizeMatch) {
    return handleWindowAction('minimize', minimizeMatch[1]);
  }
  const maximizeMatch = cmd.match(/^maximize\s+(.+)$/);
  if (maximizeMatch) {
    return handleWindowAction('maximize', maximizeMatch[1]);
  }

  // Time/date
  if (cmd.includes('what time') || cmd.includes("what's the time") || cmd.includes('current time')) {
    const now = new Date();
    return {
      handled: true,
      response: `The current time is ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}, sir.`,
    };
  }
  if (cmd.includes('what day') || cmd.includes("what's today") || cmd.includes('what date')) {
    const now = new Date();
    return {
      handled: true,
      response: `Today is ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`,
    };
  }

  // Weather
  if (cmd.includes('weather') || cmd.includes('temperature') || cmd.includes("what's it like outside")) {
    return { handled: true, response: 'Displaying weather data on the meteorology panel.' };
  }

  // News
  if (cmd.includes('news') || cmd.includes('headlines') || cmd.includes('latest news')) {
    return { handled: true, response: 'Current headlines are displayed on the news panel, sir.' };
  }

  // Email
  if (cmd.includes('email') || cmd.includes('mail') || cmd.includes('inbox')) {
    return { handled: true, response: 'Bringing up the communications panel.' };
  }

  // Shutdown/restart
  if (cmd.includes('shut down') || cmd.includes('shutdown')) {
    return handleShutdown();
  }
  if (cmd.includes('restart') || cmd.includes('reboot')) {
    return handleRestart();
  }

  // Lock screen
  if (cmd.includes('lock') && (cmd.includes('screen') || cmd.includes('computer') || cmd.includes('pc'))) {
    return handleLockScreen();
  }

  // Clipboard
  if (cmd.includes('clipboard')) {
    return { handled: true, response: 'Clipboard operations available via the files panel.' };
  }

  // Not a system command — return null to fall through to Claude
  return null;
}

async function handleOpenApp(appName) {
  const normalized = appName.toLowerCase();
  const resolvedApp = APP_ALIASES[normalized] || appName;

  try {
    const res = await fetch(`${BACKEND}/api/commands/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: resolvedApp }),
    });
    const data = await res.json();
    if (data.success) {
      return { handled: true, response: `Opening ${appName} for you, sir.` };
    } else {
      return { handled: true, response: `I was unable to open ${appName}. ${data.error || ''}` };
    }
  } catch {
    // Try Electron IPC
    if (window.jarvis?.openApp) {
      await window.jarvis.openApp(resolvedApp);
      return { handled: true, response: `Launching ${appName}.` };
    }
    return { handled: true, response: `Unable to open ${appName} — backend unavailable.` };
  }
}

async function handleCloseApp(appName) {
  const normalized = appName.toLowerCase();
  const processName = APP_ALIASES[normalized] || appName.replace(/\s+/g, '');

  try {
    const res = await fetch(`${BACKEND}/api/commands/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ process: processName }),
    });
    const data = await res.json();
    return {
      handled: true,
      response: data.success
        ? `${appName} has been closed, sir.`
        : `I could not close ${appName}. It may not be running.`,
    };
  } catch {
    return { handled: true, response: `Unable to close ${appName} — backend unavailable.` };
  }
}

async function handleSearch(query) {
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

  if (window.jarvis?.openApp) {
    await window.jarvis.openApp(url);
  } else {
    window.open(url, '_blank');
  }

  return { handled: true, response: `Searching for "${query}" on Google.` };
}

async function handleVolumeChange(direction) {
  try {
    const res = await fetch(`${BACKEND}/api/commands/volume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction }),
    });
    const data = await res.json();
    return {
      handled: true,
      response: direction === 'up' ? 'Increasing volume.' : 'Decreasing volume.',
    };
  } catch {
    return { handled: true, response: `Volume ${direction} command sent.` };
  }
}

async function handleMute() {
  try {
    await fetch(`${BACKEND}/api/commands/volume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mute: true }),
    });
    return { handled: true, response: 'Audio muted.' };
  } catch {
    return { handled: true, response: 'Mute command issued.' };
  }
}

async function handleScreenshot() {
  try {
    if (window.jarvis?.takeScreenshot) {
      const result = await window.jarvis.takeScreenshot();
      return {
        handled: true,
        response: result.success
          ? `Screenshot captured and saved to ${result.path}, sir.`
          : 'Screenshot failed.',
      };
    }

    const res = await fetch(`${BACKEND}/api/commands/screenshot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json();
    return {
      handled: true,
      response: data.success ? `Screenshot saved to ${data.path}.` : 'Screenshot failed.',
    };
  } catch {
    return { handled: true, response: 'Unable to take screenshot — backend unavailable.' };
  }
}

async function handleWindowAction(action, appName) {
  try {
    const res = await fetch(`${BACKEND}/api/commands/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ process: appName }),
    });
    return { handled: true, response: `${action === 'minimize' ? 'Minimizing' : 'Maximizing'} ${appName}.` };
  } catch {
    return { handled: true, response: `${action} command sent.` };
  }
}

async function handleShutdown() {
  return {
    handled: true,
    response: 'Shutdown command requires confirmation. Please use Start Menu > Power > Shutdown for safety.',
  };
}

async function handleRestart() {
  return {
    handled: true,
    response: 'Restart requires confirmation. Please use Start Menu > Power > Restart for safety.',
  };
}

async function handleLockScreen() {
  try {
    await fetch(`${BACKEND}/api/system/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'rundll32.exe user32.dll,LockWorkStation' }),
    });
    return { handled: true, response: 'Locking your workstation, sir.' };
  } catch {
    return { handled: true, response: 'Lock screen command issued.' };
  }
}
