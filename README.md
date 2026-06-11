# JARVIS AI — Iron Man Windows Assistant

A full-screen Iron Man HUD-style AI assistant for Windows, powered by Electron + React + Node.js + Python.

```
╔══════════════════════════════════════════════════════════════════════════╗
║  ┌──────────┐   ┌────────────────────────────┐   ┌──────────────────┐  ║
║  │  SYSTEM  │   │                            │   │    WEATHER       │  ║
║  │  METRICS │   │     ◉  ARC REACTOR         │   │    PANEL         │  ║
║  │  CPU/RAM │   │   /  JARVIS ONLINE  \      │   │                  │  ║
║  │  NETWORK │   │  |   ○  ○  ○  ○  ○  |     │   ├──────────────────┤  ║
║  ├──────────┤   │   \_______________/        │   │    NEWS          │  ║
║  │  EMAIL   │   │                            │   │    PANEL         │  ║
║  │  PANEL   │   ├────────────────────────────┤   │                  │  ║
║  ├──────────┤   │   JARVIS AI CHAT           │   ├──────────────────┤  ║
║  │ PROCESS  │   │   ─────────────────        │   │    GEMINI        │  ║
║  │   LIST   │   │   > You: Open Chrome       │   │    AI PANEL      │  ║
║  └──────────┘   │   > J: Opening Chrome...   │   └──────────────────┘  ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │ 🕐 14:32:07  │  [Chrome] [VSCode] [Terminal] [+]  │ 🎤 VOICE   │   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
╚══════════════════════════════════════════════════════════════════════════╝
```

## Features

- **Full-screen Iron Man HUD** — Cyan/teal neon aesthetic, dark background, animated arc reactor
- **Voice Recognition** — "Hey Jarvis" wake word + Web Speech API
- **Claude AI** — Anthropic SDK integration as the AI brain
- **Gemini AI** — Google Gemini Studio integration
- **Windows Control** — Open apps, manage windows, execute PowerShell commands
- **System Metrics** — Live CPU, RAM, network speed, disk usage (updates every 2s)
- **Email Panel** — Gmail integration via backend API
- **Weather Panel** — OpenWeatherMap live weather + 3-day forecast
- **News Panel** — NewsAPI headlines with scrolling ticker
- **Gesture Control** — MediaPipe hand tracking via webcam
- **MCP Server Config** — Connect existing Claude MCP servers
- **App Launcher** — Quick launch bar with custom app support

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  Electron (main.js)              │
│  - BrowserWindow fullscreen/frameless            │
│  - IPC handlers for system control               │
│  - Global shortcut Alt+J                         │
│  - System tray                                   │
└────────────────────┬────────────────────────────┘
                     │ IPC
┌────────────────────▼────────────────────────────┐
│              React Frontend (Vite)               │
│  ├─ Dashboard (HUD layout)                       │
│  │   ├─ ArcReactor (animated SVG)                │
│  │   ├─ SystemMetrics (Recharts)                 │
│  │   ├─ JarvisAI chat (Claude)                   │
│  │   ├─ VoiceControl (Web Speech API)            │
│  │   ├─ EmailPanel, WeatherPanel, NewsPanel       │
│  │   ├─ GeminiPanel, CalendarPanel               │
│  │   ├─ AppLauncher, ProcessList                 │
│  ├─ Context (JarvisContext)                      │
│  ├─ Services (claude.js, gemini.js, systemInfo)  │
│  └─ Hooks (useVoice, useSystemMetrics)           │
└────────────────────┬────────────────────────────┘
                     │ HTTP/WebSocket
┌────────────────────▼────────────────────────────┐
│           Node.js Backend (Express)              │
│  ├─ /api/system   (metrics, processes, windows) │
│  ├─ /api/commands (open, close, screenshot)     │
│  ├─ /api/weather  (OpenWeatherMap proxy)        │
│  ├─ /api/news     (NewsAPI proxy)               │
│  ├─ /api/claude   (Anthropic SDK proxy)         │
│  ├─ /api/gemini   (Google Generative AI proxy)  │
│  ├─ /api/emails   (Gmail API)                   │
│  └─ /ws/metrics   (WebSocket live stream)       │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│              Python Scripts                      │
│  ├─ gesture_control.py (MediaPipe webcam)        │
│  └─ voice_processor.py (SpeechRecognition)       │
└─────────────────────────────────────────────────┘
```

## Installation

### Prerequisites
- Windows 10/11
- Node.js 18+ ([nodejs.org](https://nodejs.org))
- Python 3.9+ ([python.org](https://python.org))

### Quick Install (PowerShell as Admin)

```powershell
cd C:\path\to\jarvis-ai-windows
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

### Manual Install

```bash
# 1. Install Node dependencies
npm install

# 2. Install Python dependencies
pip install -r scripts/requirements.txt

# 3. Configure environment
cp .env.example .env
# Edit .env with your API keys

# 4. Start development
npm run dev
```

## Configuration

Edit `.env` with your API keys:

| Key | Required | Source |
|-----|----------|--------|
| `ANTHROPIC_API_KEY` | **Required** | [console.anthropic.com](https://console.anthropic.com) |
| `GEMINI_API_KEY` | Optional | [aistudio.google.com](https://aistudio.google.com) |
| `WEATHER_API_KEY` | Optional | [openweathermap.org](https://openweathermap.org/api) (free) |
| `NEWS_API_KEY` | Optional | [newsapi.org](https://newsapi.org) (free) |
| `WEATHER_CITY` | Optional | Default: `Barcelona` |

Without API keys, the app runs in demo mode with mock data.

## Voice Commands

Activate with "**Hey Jarvis**" then speak:

| Command | Action |
|---------|--------|
| `Open Chrome` | Launches Chrome browser |
| `Open VS Code` | Launches Visual Studio Code |
| `Close Spotify` | Closes Spotify process |
| `Search quantum computing` | Google search |
| `Take a screenshot` | Captures screen |
| `Volume up / Volume down` | Adjusts system volume |
| `What time is it?` | Speaks current time |
| `What's the weather?` | Shows weather panel |
| `Show emails` | Opens email panel |
| `Lock screen` | Locks workstation |
| `Minimize Chrome` | Minimizes Chrome window |
| Any other text | Routed to Claude AI |

## Gesture Commands (Webcam required)

Start gesture control: `python scripts/gesture_control.py`

| Gesture | Action |
|---------|--------|
| ✊ Fist | Minimize current window |
| 🖐 Open hand | Maximize window |
| 👍 Thumbs up | Volume up |
| 👎 Thumbs down | Volume down |
| ✌️ Peace sign | Scroll up |
| 🤟 Three fingers | Scroll down |
| ← Swipe left | Previous window |
| → Swipe right | Next window |
| 🤌 Pinch | Click |

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Alt+J` | Toggle JARVIS window |
| `Alt+F` | Toggle fullscreen |
| System tray | Right-click for menu |

## Development

```bash
# Start all services (backend + vite + electron)
npm run dev

# Start backend only
npm run backend

# Start Vite only (browser mode without Electron)
npm run vite

# Build for production
npm run build

# Package for distribution
npm run dist
```

## MCP Server Integration

Configure MCP servers in `mcp/mcp-config.json`. Pre-configured:
- **filesystem** — Local file system access
- **brave-search** — Web search
- **memory** — Persistent JARVIS memory
- **github** — GitHub access
- **puppeteer** — Browser automation
- **sequential-thinking** — Enhanced reasoning

## File Structure

```
jarvis-ai-windows/
├── electron/
│   ├── main.js          # Electron main process
│   └── preload.js       # Context bridge / IPC
├── src/
│   ├── components/
│   │   ├── Dashboard/   # All HUD panels
│   │   ├── VoiceControl/
│   │   └── JarvisAI/    # AI chat + command processor
│   ├── context/         # React context (global state)
│   ├── services/        # API service modules
│   ├── hooks/           # Custom React hooks
│   └── styles/          # HUD CSS + animations
├── backend/
│   ├── server.js        # Express + WebSocket server
│   ├── routes/          # API route handlers
│   └── services/        # Windows control service
├── scripts/
│   ├── gesture_control.py
│   ├── voice_processor.py
│   ├── install.ps1
│   └── requirements.txt
├── mcp/
│   └── mcp-config.json  # MCP server configuration
└── .env.example         # Environment template
```

## Troubleshooting

**Backend not starting**: Check `BACKEND_PORT` in `.env` is not in use. Default: 3001.

**Voice not working**: Ensure microphone permissions are granted in Windows Settings > Privacy > Microphone.

**Gesture control laggy**: Lower MediaPipe model complexity in `gesture_control.py`: `model_complexity=0`.

**Claude not responding**: Check `ANTHROPIC_API_KEY` in `.env` and ensure internet connection.

**Electron blank screen**: Run `npm run vite` first and open `http://localhost:5173` to debug React errors.

---

*STARK INDUSTRIES — JUST A RATHER VERY INTELLIGENT SYSTEM*
