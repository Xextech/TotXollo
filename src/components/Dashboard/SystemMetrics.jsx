import React from 'react';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { useJarvis } from '../../context/JarvisContext.jsx';

const CircularProgress = ({ value, max, label, size = 80 }) => {
  const pct = Math.min(value / max, 1);
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  const color = pct > 0.85 ? '#ff4444' : pct > 0.65 ? '#ffaa00' : '#00ffff';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1a2a3a" strokeWidth="6" />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: 'stroke-dashoffset 0.6s ease' }}
        />
        <text x={size / 2} y={size / 2 + 1} textAnchor="middle" dominantBaseline="middle"
          fill={color} fontSize="11" fontFamily="Orbitron, sans-serif" fontWeight="700">
          {Math.round(pct * 100)}%
        </text>
      </svg>
      <span style={{ fontSize: '9px', color: '#00ffff80', letterSpacing: '1px' }}>{label}</span>
    </div>
  );
};

const MiniBar = ({ value, max, label, unit = '', color = '#00ffff' }) => {
  const pct = Math.min((value || 0) / (max || 1), 1);
  return (
    <div style={{ marginBottom: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#00ffff80', marginBottom: '3px' }}>
        <span>{label}</span>
        <span style={{ color }}>{(value || 0).toFixed(1)} {unit}</span>
      </div>
      <div style={{ height: '4px', background: '#0a1a2a', borderRadius: '2px', overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${pct * 100}%`,
          background: `linear-gradient(90deg, ${color}88, ${color})`,
          borderRadius: '2px',
          boxShadow: `0 0 6px ${color}`,
          transition: 'width 0.5s ease',
        }} />
      </div>
    </div>
  );
};

const SystemMetrics = () => {
  const { systemMetrics, cpuHistory } = useJarvis();

  const metrics = systemMetrics || {
    cpu: 0, ramUsed: 4, ramTotal: 16,
    diskUsed: 120, diskTotal: 500,
    netRx: 0, netTx: 0,
  };

  const chartData = (cpuHistory && cpuHistory.length > 0)
    ? cpuHistory.slice(-30).map((v, i) => ({ i, cpu: v }))
    : Array.from({ length: 30 }, (_, i) => ({ i, cpu: Math.random() * 20 + 5 }));

  const cpuColor = metrics.cpu > 85 ? '#ff4444' : metrics.cpu > 60 ? '#ffaa00' : '#00ffff';

  return (
    <div className="hud-panel" style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '10px',
      position: 'relative',
    }}>
      <div className="corner-bracket" style={{ position: 'absolute', top: 0, left: 0, width: '12px', height: '12px',
        borderTop: '2px solid #00ffff', borderLeft: '2px solid #00ffff' }} />
      <div className="corner-bracket" style={{ position: 'absolute', top: 0, right: 0, width: '12px', height: '12px',
        borderTop: '2px solid #00ffff', borderRight: '2px solid #00ffff' }} />
      <div className="corner-bracket" style={{ position: 'absolute', bottom: 0, left: 0, width: '12px', height: '12px',
        borderBottom: '2px solid #00ffff', borderLeft: '2px solid #00ffff' }} />
      <div className="corner-bracket" style={{ position: 'absolute', bottom: 0, right: 0, width: '12px', height: '12px',
        borderBottom: '2px solid #00ffff', borderRight: '2px solid #00ffff' }} />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#00ff00',
          boxShadow: '0 0 6px #00ff00', display: 'inline-block' }} />
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '3px', color: '#00ffff',
          fontFamily: 'Orbitron, sans-serif' }}>SYSTEM STATUS</span>
      </div>

      {/* CPU Chart */}
      <div style={{ marginBottom: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <span style={{ fontSize: '9px', color: '#00ffff80', letterSpacing: '2px' }}>CPU LOAD</span>
          <span style={{ fontSize: '20px', fontWeight: 700, color: cpuColor, fontFamily: 'Orbitron, sans-serif',
            textShadow: `0 0 8px ${cpuColor}` }}>
            {Math.round(metrics.cpu || 0)}%
          </span>
        </div>
        <div style={{ height: '50px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={cpuColor} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={cpuColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="i" hide />
              <YAxis domain={[0, 100]} hide />
              <Tooltip
                contentStyle={{ background: '#000a1a', border: '1px solid #00ffff44', fontSize: '10px', color: '#00ffff' }}
                formatter={v => [`${v.toFixed(1)}%`, 'CPU']}
                labelFormatter={() => ''}
              />
              <Area type="monotone" dataKey="cpu" stroke={cpuColor} fill="url(#cpuGrad)"
                strokeWidth={1.5} isAnimationActive={false} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* RAM + circular indicators */}
      <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: '8px' }}>
        <CircularProgress value={metrics.ramUsed || 0} max={metrics.ramTotal || 16} label="RAM" />
        <CircularProgress
          value={metrics.diskUsed || 0}
          max={metrics.diskTotal || 500}
          label="DISK"
        />
      </div>

      <div style={{ fontSize: '9px', color: '#00ffff60', textAlign: 'center', marginBottom: '8px' }}>
        RAM: {(metrics.ramUsed || 0).toFixed(1)} / {metrics.ramTotal || 16} GB &nbsp;|&nbsp;
        DISK: {(metrics.diskUsed || 0).toFixed(0)} / {metrics.diskTotal || 500} GB
      </div>

      {/* Network */}
      <div>
        <MiniBar value={metrics.netRx || 0} max={1024} label="↓ NETWORK RX" unit="KB/s" color="#00ffff" />
        <MiniBar value={metrics.netTx || 0} max={1024} label="↑ NETWORK TX" unit="KB/s" color="#0088ff" />
      </div>
    </div>
  );
};

export default SystemMetrics;
