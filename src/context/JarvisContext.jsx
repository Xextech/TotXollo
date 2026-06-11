import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';

const JarvisContext = createContext(null);

export function JarvisProvider({ children }) {
  // ─── Voice / AI state ────────────────────────────────────────────────────
  const [voiceActive, setVoiceActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [currentCommand, setCurrentCommand] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [conversationHistory, setConversationHistory] = useState([]);

  // ─── System metrics ───────────────────────────────────────────────────────
  const [systemMetrics, setSystemMetrics] = useState({
    cpu: 0,
    ram: { total: 0, used: 0, percent: 0 },
    network: { rx: 0, tx: 0 },
    disk: { total: 0, used: 0, percent: 0 },
    os: 'Windows',
  });
  const [cpuHistory, setCpuHistory] = useState(Array(30).fill(0));
  const [processes, setProcesses] = useState([]);
  const [openWindows, setOpenWindows] = useState([]);

  // ─── Panels ───────────────────────────────────────────────────────────────
  const [emails, setEmails] = useState([]);
  const [weather, setWeather] = useState(null);
  const [news, setNews] = useState([]);
  const [activePanel, setActivePanel] = useState('chat');

  // ─── Personality ──────────────────────────────────────────────────────────
  const [jarvisPersonality] = useState({
    name: 'JARVIS',
    greeting: 'Good day. All systems are operational.',
    voice: 'en-GB',
    verbosity: 'concise',
  });

  const [alerts, setAlerts] = useState([]);
  const alertIdRef = useRef(0);

  // ─── Alert system ─────────────────────────────────────────────────────────
  const addAlert = useCallback((message, type = 'info') => {
    const id = ++alertIdRef.current;
    setAlerts((prev) => [...prev, { id, message, type, ts: Date.now() }]);
    setTimeout(() => setAlerts((prev) => prev.filter((a) => a.id !== id)), 4000);
  }, []);

  // ─── Conversation ─────────────────────────────────────────────────────────
  const addMessage = useCallback((role, content) => {
    setConversationHistory((prev) => [...prev, { role, content, ts: Date.now() }]);
  }, []);

  // ─── Poll metrics every 2s ────────────────────────────────────────────────
  useEffect(() => {
    const BACKEND = 'http://localhost:3001';

    const fetchMetrics = async () => {
      try {
        const res = await fetch(`${BACKEND}/api/system/metrics`);
        if (res.ok) {
          const data = await res.json();
          setSystemMetrics(data);
          setCpuHistory((prev) => [...prev.slice(1), data.cpu ?? 0]);
        }
      } catch { /* backend may not be available in browser mode */ }
    };

    const fetchProcesses = async () => {
      try {
        const res = await fetch(`${BACKEND}/api/system/processes`);
        if (res.ok) {
          const data = await res.json();
          setProcesses(data.slice(0, 20));
        }
      } catch {}
    };

    fetchMetrics();
    fetchProcesses();
    const metricsTimer = setInterval(fetchMetrics, 2000);
    const processTimer = setInterval(fetchProcesses, 5000);
    return () => { clearInterval(metricsTimer); clearInterval(processTimer); };
  }, []);

  // ─── Weather + news on mount ──────────────────────────────────────────────
  useEffect(() => {
    const BACKEND = 'http://localhost:3001';

    const fetchWeather = async () => {
      try {
        const res = await fetch(`${BACKEND}/api/weather/current`);
        if (res.ok) setWeather(await res.json());
      } catch {}
    };

    const fetchNews = async () => {
      try {
        const res = await fetch(`${BACKEND}/api/news/headlines`);
        if (res.ok) {
          const data = await res.json();
          setNews(data.articles || []);
        }
      } catch {}
    };

    const fetchEmails = async () => {
      try {
        const res = await fetch(`${BACKEND}/api/emails`);
        if (res.ok) setEmails(await res.json());
      } catch {}
    };

    fetchWeather();
    fetchNews();
    fetchEmails();

    const weatherTimer = setInterval(fetchWeather, 5 * 60 * 1000);
    const newsTimer = setInterval(fetchNews, 10 * 60 * 1000);
    return () => { clearInterval(weatherTimer); clearInterval(newsTimer); };
  }, []);

  const value = {
    // Voice / AI
    voiceActive, setVoiceActive,
    listening, setListening,
    currentCommand, setCurrentCommand,
    aiResponse, setAiResponse,
    aiThinking, setAiThinking,
    conversationHistory, addMessage,

    // System
    systemMetrics, setSystemMetrics,
    cpuHistory,
    processes, setProcesses,
    openWindows, setOpenWindows,

    // Panels
    emails, setEmails,
    weather, setWeather,
    news, setNews,
    activePanel, setActivePanel,

    // Misc
    jarvisPersonality,
    alerts, addAlert,
  };

  return <JarvisContext.Provider value={value}>{children}</JarvisContext.Provider>;
}

export function useJarvis() {
  const ctx = useContext(JarvisContext);
  if (!ctx) throw new Error('useJarvis must be used inside JarvisProvider');
  return ctx;
}
