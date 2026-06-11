import React, { useEffect, useState } from 'react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const ArcReactor = () => {
  const { aiThinking, listening, voiceActive } = useJarvis();
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setPulse(p => !p), 1200);
    return () => clearInterval(interval);
  }, []);

  const getStatus = () => {
    if (aiThinking) return { text: 'THINKING...', color: '#ff9900' };
    if (listening) return { text: 'LISTENING...', color: '#00ff00' };
    if (voiceActive) return { text: 'SPEAKING...', color: '#ff00ff' };
    return { text: 'ONLINE', color: '#00ffff' };
  };

  const status = getStatus();

  const ringDefs = [
    { r: 130, stroke: '#00ffff', width: 1, dur: '20s', reverse: false, dash: '40 20' },
    { r: 110, stroke: '#0088ff', width: 2, dur: '15s', reverse: true,  dash: '30 15' },
    { r: 90,  stroke: '#00ffff', width: 3, dur: '10s', reverse: false, dash: '20 10' },
    { r: 70,  stroke: '#ffffff', width: 1, dur: '8s',  reverse: true,  dash: '15 8'  },
  ];

  const hexPoints = (() => {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 6;
      pts.push(`${Math.cos(angle) * 22},${Math.sin(angle) * 22}`);
    }
    return pts.join(' ');
  })();

  const wedges = Array.from({ length: 6 }, (_, i) => {
    const angle1 = (360 / 6) * i;
    const angle2 = angle1 + 50;
    const r1 = 45, r2 = 65;
    const toRad = d => (d * Math.PI) / 180;
    const x1 = Math.cos(toRad(angle1)) * r1;
    const y1 = Math.sin(toRad(angle1)) * r1;
    const x2 = Math.cos(toRad(angle1)) * r2;
    const y2 = Math.sin(toRad(angle1)) * r2;
    const x3 = Math.cos(toRad(angle2)) * r2;
    const y3 = Math.sin(toRad(angle2)) * r2;
    const x4 = Math.cos(toRad(angle2)) * r1;
    const y4 = Math.sin(toRad(angle2)) * r1;
    return `${x1},${y1} ${x2},${y2} ${x3},${y3} ${x4},${y4}`;
  });

  const trianglePoints = (() => {
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const angle = (120 * i - 90) * (Math.PI / 180);
      pts.push(`${Math.cos(angle) * 28},${Math.sin(angle) * 28}`);
    }
    return pts.join(' ');
  })();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '12px 0',
    }}>
      <style>{`
        @keyframes arcRotate {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes arcRotateReverse {
          from { transform: rotate(360deg); }
          to   { transform: rotate(0deg); }
        }
        @keyframes pulseCore {
          0%, 100% { opacity: 0.85; filter: blur(0px); }
          50%       { opacity: 1;    filter: blur(2px); }
        }
        @keyframes statusBlink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        .arc-ring-fwd  { animation: arcRotate        linear infinite; transform-origin: center; }
        .arc-ring-rev  { animation: arcRotateReverse linear infinite; transform-origin: center; }
        .arc-core-pulse { animation: pulseCore 2s ease-in-out infinite; }
        .status-blink   { animation: statusBlink 1.5s ease-in-out infinite; }
      `}</style>

      <div style={{ position: 'relative', width: 300, height: 300 }}>
        <svg width="300" height="300" viewBox="-150 -150 300 300" style={{ display: 'block' }}>
          <defs>
            <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#00ffff" stopOpacity="1" />
              <stop offset="60%"  stopColor="#0044ff" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#000033" stopOpacity="0.8" />
            </radialGradient>
            <radialGradient id="glowGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#00ffff" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#00ffff" stopOpacity="0" />
            </radialGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id="strongGlow">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {/* Outer ambient glow */}
          <circle r="140" fill="url(#glowGrad)" />

          {/* Rotating rings */}
          {ringDefs.map((ring, i) => (
            <g key={i} className={ring.reverse ? 'arc-ring-rev' : 'arc-ring-fwd'}
              style={{ animationDuration: ring.dur }}>
              <circle
                r={ring.r}
                fill="none"
                stroke={ring.stroke}
                strokeWidth={ring.width}
                strokeDasharray={ring.dash}
                strokeOpacity="0.7"
                filter="url(#glow)"
              />
            </g>
          ))}

          {/* Wedge segments */}
          {wedges.map((pts, i) => (
            <polygon
              key={i}
              points={pts}
              fill="#00ffff"
              fillOpacity={pulse ? 0.18 : 0.10}
              stroke="#00ffff"
              strokeWidth="0.5"
              strokeOpacity="0.5"
              style={{ transition: 'fill-opacity 1.2s ease' }}
            />
          ))}

          {/* Core circle */}
          <circle
            r="40"
            fill="url(#coreGrad)"
            filter="url(#strongGlow)"
            className="arc-core-pulse"
          />

          {/* Inner hex */}
          <polygon
            points={hexPoints}
            fill="none"
            stroke="#00ffff"
            strokeWidth="1.5"
            strokeOpacity="0.8"
            filter="url(#glow)"
          />

          {/* Iron Man triangle */}
          <polygon
            points={trianglePoints}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeOpacity="0.9"
            filter="url(#glow)"
          />

          {/* Center dot */}
          <circle r="6" fill="#00ffff" filter="url(#strongGlow)" />
        </svg>
      </div>

      <div style={{
        marginTop: '6px',
        letterSpacing: '6px',
        fontSize: '11px',
        color: '#00ffff80',
        fontFamily: "'Orbitron', sans-serif",
      }}>
        STARK INDUSTRIES
      </div>

      <div
        className="status-blink"
        style={{
          marginTop: '6px',
          fontSize: '13px',
          fontWeight: 700,
          letterSpacing: '4px',
          color: status.color,
          fontFamily: "'Orbitron', sans-serif",
          textShadow: `0 0 10px ${status.color}`,
          transition: 'color 0.4s ease',
        }}
      >
        {status.text}
      </div>
    </div>
  );
};

export default ArcReactor;
