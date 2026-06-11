import React, { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const MOCK_NEWS = [
  {
    id: 1, source: 'MIT Tech Review', category: 'Technology',
    title: 'New AI Model Surpasses Human-Level Reasoning on Benchmark Tests',
    time: '12 min ago', url: 'https://technologyreview.com',
  },
  {
    id: 2, source: 'Nature', category: 'Science',
    title: 'Fusion Reactor Achieves Net Energy Gain for Third Consecutive Month',
    time: '45 min ago', url: 'https://nature.com',
  },
  {
    id: 3, source: 'Space.com', category: 'Space',
    title: 'SpaceX Starship Completes Full Orbit, Lands Successfully at Texas Facility',
    time: '1h ago', url: 'https://space.com',
  },
  {
    id: 4, source: 'Wired', category: 'Technology',
    title: 'Quantum Computing Startup Demonstrates 1000-Qubit Processor',
    time: '2h ago', url: 'https://wired.com',
  },
  {
    id: 5, source: 'Reuters', category: 'World',
    title: 'Global Clean Energy Investment Hits Record $1.8 Trillion in 2026',
    time: '3h ago', url: 'https://reuters.com',
  },
];

const CATEGORY_COLORS = {
  Technology: '#00ffff',
  Science:    '#00ff88',
  Space:      '#aa88ff',
  World:      '#ffaa00',
  Health:     '#ff88aa',
};

const NewsPanel = () => {
  const { news: ctxNews } = useJarvis();
  const news = (ctxNews && ctxNews.length > 0) ? ctxNews : MOCK_NEWS;
  const [hovered, setHovered] = useState(null);

  const handleClick = (item) => {
    const url = item.url || item.link;
    if (url) {
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch (_) {}
    }
  };

  const tickerText = news.map(n => `[ ${n.source} ] ${n.title}`).join('    ///    ');

  return (
    <div className="hud-panel" style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '10px',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <style>{`
        @keyframes ticker {
          0%   { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .news-ticker { animation: ticker 35s linear infinite; white-space: nowrap; }
      `}</style>

      {/* Corner brackets */}
      {[['top','left'],['top','right'],['bottom','left'],['bottom','right']].map(([v,h]) => (
        <div key={`${v}${h}`} style={{
          position: 'absolute', [v]: 0, [h]: 0, width: '10px', height: '10px',
          [`border${v.charAt(0).toUpperCase()+v.slice(1)}`]: '2px solid #00ffff',
          [`border${h.charAt(0).toUpperCase()+h.slice(1)}`]: '2px solid #00ffff',
        }} />
      ))}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <Newspaper size={14} color="#00ffff" />
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '3px', color: '#00ffff',
          fontFamily: 'Orbitron, sans-serif', flex: 1 }}>NOTICIAS</span>
        <span style={{ fontSize: '9px', color: '#00ff8880', letterSpacing: '1px' }}>LIVE FEED</span>
        <span style={{
          width: '7px', height: '7px', borderRadius: '50%', background: '#00ff88',
          boxShadow: '0 0 6px #00ff88', display: 'inline-block',
          animation: 'pulse 1.5s ease-in-out infinite',
        }} />
      </div>

      {/* News list */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {news.slice(0, 5).map((item, i) => {
          const catColor = CATEGORY_COLORS[item.category] || '#00ffff';
          return (
            <div
              key={item.id || i}
              onClick={() => handleClick(item)}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{
                padding: '7px 4px',
                borderBottom: '1px solid rgba(0,255,255,0.1)',
                cursor: 'pointer',
                background: hovered === i ? 'rgba(0,255,255,0.06)' : 'transparent',
                transition: 'background 0.2s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                <span style={{
                  fontSize: '8px', padding: '1px 5px', borderRadius: '2px',
                  border: `1px solid ${catColor}`,
                  color: catColor, letterSpacing: '1px', fontFamily: 'Orbitron, sans-serif',
                }}>
                  {(item.category || 'NEWS').toUpperCase()}
                </span>
                <span style={{ fontSize: '9px', color: '#ffffff50', flex: 1,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.source}
                </span>
                <span style={{ fontSize: '9px', color: '#00ffff50', flexShrink: 0 }}>
                  {item.time || item.publishedAt || ''}
                </span>
              </div>
              <div style={{
                fontSize: '11px', color: hovered === i ? '#ffffff' : '#ddeeff',
                lineHeight: '1.4', transition: 'color 0.2s',
              }}>
                {item.title}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ticker */}
      <div style={{
        marginTop: '8px',
        borderTop: '1px solid rgba(0,255,255,0.2)',
        paddingTop: '6px',
        overflow: 'hidden',
        height: '20px',
      }}>
        <div className="news-ticker" style={{
          fontSize: '9px', color: '#00ffff80', letterSpacing: '1px',
          fontFamily: 'Orbitron, sans-serif',
        }}>
          {tickerText}
        </div>
      </div>
    </div>
  );
};

export default NewsPanel;
