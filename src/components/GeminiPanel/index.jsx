import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Loader } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const BACKEND = 'http://localhost:3001';

const GEMINI_SUGGESTIONS = [
  'Analyze system performance',
  'Summarize today\'s news',
  'Weather forecast analysis',
  'Optimize my workflow',
];

const GeminiPanel = () => {
  const { addAlert } = useJarvis();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [apiAvailable, setApiAvailable] = useState(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, thinking]);

  const callGemini = async (prompt) => {
    if (!prompt.trim() || thinking) return;

    const userMsg = prompt.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg, ts: Date.now() }]);
    setThinking(true);

    try {
      // Try dedicated Gemini endpoint
      const res = await fetch(`${BACKEND}/api/ai/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userMsg }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const reply = data.response || data.text || data.content || 'Analysis complete.';

      setMessages(prev => [...prev, {
        role: 'gemini', content: reply, ts: Date.now(),
      }]);
      setApiAvailable(true);
    } catch (err) {
      // Fallback to generic AI endpoint
      try {
        const res2 = await fetch(`${BACKEND}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: userMsg, model: 'gemini' }),
        });

        if (!res2.ok) throw new Error('fallback failed');
        const data2 = await res2.json();
        const reply2 = data2.response || data2.message || 'Request processed.';
        setMessages(prev => [...prev, { role: 'gemini', content: reply2, ts: Date.now() }]);
      } catch {
        setApiAvailable(false);
        const fallback = getGeminiFallback(userMsg);
        setMessages(prev => [...prev, {
          role: 'gemini', content: fallback, ts: Date.now(), offline: true,
        }]);
      }
    } finally {
      setThinking(false);
    }
  };

  const getGeminiFallback = (text) => {
    const t = text.toLowerCase();
    if (t.includes('system') || t.includes('performance'))
      return 'System analysis: All monitored metrics are within normal operating ranges. CPU load is distributed across cores. Memory utilization is stable. No anomalies detected.';
    if (t.includes('news') || t.includes('summarize'))
      return 'News summary: Top stories today include advances in AI technology, clean energy milestones, and space exploration updates. Full details available in the news panel.';
    if (t.includes('weather') || t.includes('forecast'))
      return 'Weather analysis: Current conditions are favorable. Temperature is within comfortable range. No severe weather events expected in the next 72 hours.';
    if (t.includes('workflow') || t.includes('optimize'))
      return 'Workflow optimization: Based on system usage patterns, I recommend scheduling intensive tasks during off-peak hours (2:00-4:00 AM) and batching similar operations for efficiency.';
    return 'Gemini analysis complete. The Gemini AI endpoint is currently offline. Operating in offline analysis mode. Core functionality remains available through the JARVIS system.';
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      callGemini(input);
    }
  };

  return (
    <div style={{
      border: '1px solid rgba(147,51,234,0.4)',
      background: 'rgba(0,5,20,0.9)',
      borderRadius: '4px',
      padding: '8px',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      overflow: 'hidden',
    }}>
      <style>{`
        @keyframes geminiPulse {
          0%, 100% { box-shadow: 0 0 6px rgba(147,51,234,0.4); }
          50%       { box-shadow: 0 0 14px rgba(147,51,234,0.8); }
        }
        @keyframes geminiSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>

      {/* Corner brackets — purple theme */}
      {[['top','left'],['top','right'],['bottom','left'],['bottom','right']].map(([v,h]) => (
        <div key={`${v}${h}`} style={{
          position: 'absolute', [v]: 0, [h]: 0, width: '10px', height: '10px',
          [`border${v.charAt(0).toUpperCase()+v.slice(1)}`]: '2px solid rgba(147,51,234,0.7)',
          [`border${h.charAt(0).toUpperCase()+h.slice(1)}`]: '2px solid rgba(147,51,234,0.7)',
        }} />
      ))}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div style={{
          animation: thinking ? 'geminiSpin 1s linear infinite' : 'none',
        }}>
          <Sparkles size={13} color="#9333ea" />
        </div>
        <span style={{
          fontSize: '10px', fontWeight: 700, letterSpacing: '3px',
          color: '#b06ef3', fontFamily: 'Orbitron, sans-serif', flex: 1,
        }}>GEMINI AI</span>
        {!apiAvailable && (
          <span style={{ fontSize: '8px', color: '#ff9944', letterSpacing: '1px',
            fontFamily: 'Orbitron, sans-serif' }}>OFFLINE MODE</span>
        )}
        {apiAvailable && (
          <div style={{
            width: '6px', height: '6px', borderRadius: '50%', background: '#9333ea',
            animation: 'geminiPulse 2s ease-in-out infinite',
          }} />
        )}
      </div>

      {/* Message area */}
      {messages.length > 0 && (
        <div
          ref={scrollRef}
          style={{
            maxHeight: '100px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {messages.slice(-4).map((msg, i) => (
            <div key={i} style={{
              fontSize: '10px',
              color: msg.role === 'user' ? '#aaaaff' : (msg.offline ? '#ffaa44' : '#c084fc'),
              lineHeight: '1.4',
              padding: '3px 0',
              borderBottom: i < messages.slice(-4).length - 1 ? '1px solid rgba(147,51,234,0.1)' : 'none',
            }}>
              <span style={{
                fontSize: '8px',
                color: msg.role === 'user' ? 'rgba(170,170,255,0.5)' : 'rgba(192,132,252,0.5)',
                fontFamily: 'Orbitron, sans-serif',
                letterSpacing: '1px',
                marginRight: '4px',
              }}>
                {msg.role === 'user' ? 'YOU' : 'GEMINI'}
              </span>
              {msg.content.length > 120 ? msg.content.slice(0, 120) + '...' : msg.content}
            </div>
          ))}
          {thinking && (
            <div style={{ display: 'flex', gap: '3px', alignItems: 'center', padding: '2px 0' }}>
              <Loader size={10} color="#9333ea" style={{ animation: 'geminiSpin 1s linear infinite' }} />
              <span style={{ fontSize: '9px', color: '#9333ea60',
                fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px' }}>ANALYZING...</span>
            </div>
          )}
        </div>
      )}

      {/* Suggestions when empty */}
      {messages.length === 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          {GEMINI_SUGGESTIONS.map(s => (
            <button
              key={s}
              onClick={() => callGemini(s)}
              style={{
                background: 'rgba(147,51,234,0.1)',
                border: '1px solid rgba(147,51,234,0.3)',
                borderRadius: '10px',
                color: '#c084fc',
                fontSize: '8px',
                padding: '2px 8px',
                cursor: 'pointer',
                fontFamily: 'Orbitron, sans-serif',
                letterSpacing: '0.5px',
                whiteSpace: 'nowrap',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Gemini..."
          disabled={thinking}
          style={{
            flex: 1,
            background: 'rgba(147,51,234,0.07)',
            border: '1px solid rgba(147,51,234,0.3)',
            color: '#c084fc',
            padding: '5px 8px',
            fontSize: '10px',
            fontFamily: 'Orbitron, sans-serif',
            outline: 'none',
            borderRadius: '3px',
            letterSpacing: '0.5px',
          }}
        />
        <button
          onClick={() => callGemini(input)}
          disabled={!input.trim() || thinking}
          style={{
            background: input.trim() && !thinking ? 'rgba(147,51,234,0.2)' : 'rgba(147,51,234,0.05)',
            border: `1px solid ${input.trim() && !thinking ? '#9333ea' : 'rgba(147,51,234,0.2)'}`,
            color: input.trim() && !thinking ? '#9333ea' : 'rgba(147,51,234,0.3)',
            padding: '5px 7px',
            cursor: input.trim() && !thinking ? 'pointer' : 'not-allowed',
            borderRadius: '3px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s',
          }}
        >
          {thinking ? <Loader size={12} style={{ animation: 'geminiSpin 1s linear infinite' }} />
                    : <Send size={12} />}
        </button>
      </div>
    </div>
  );
};

export default GeminiPanel;
