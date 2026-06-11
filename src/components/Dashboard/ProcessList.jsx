import React, { useState, useEffect } from 'react';
import { Cpu, X, RefreshCw } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const MOCK_PROCESSES = [
  { pid: 1234, name: 'chrome.exe',      cpu: 12.4, memory: 420 },
  { pid: 5678, name: 'code.exe',        cpu: 8.2,  memory: 310 },
  { pid: 9012, name: 'node.exe',        cpu: 5.6,  memory: 185 },
  { pid: 3456, name: 'explorer.exe',    cpu: 2.1,  memory: 94  },
  { pid: 7890, name: 'jarvis.exe',      cpu: 1.8,  memory: 220 },
  { pid: 2345, name: 'discord.exe',     cpu: 1.2,  memory: 280 },
  { pid: 6789, name: 'spotify.exe',     cpu: 0.9,  memory: 175 },
  { pid: 4321, name: 'taskmgr.exe',     cpu: 0.4,  memory: 32  },
];

const CpuBar = ({ value }) => {
  const pct = Math.min(value, 100);
  const color = pct > 50 ? '#ff4444' : pct > 25 ? '#ffaa00' : '#00ffff';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <div style={{
        width: '36px', height: '5px', background: '#0a1a2a', borderRadius: '2px', overflow: 'hidden',
      }}>
        <div style={{
          height: '100%', width: `${pct}%`,
          background: `linear-gradient(90deg, #00ffff44, ${color})`,
          boxShadow: `0 0 4px ${color}50`,
          transition: 'width 0.4s ease',
        }} />
      </div>
      <span style={{ fontSize: '9px', color, minWidth: '28px', fontFamily: 'Orbitron, sans-serif' }}>
        {pct.toFixed(1)}%
      </span>
    </div>
  );
};

const ProcessList = () => {
  const { processes: ctxProcesses } = useJarvis();
  const [localProcesses, setLocalProcesses] = useState(null);
  const [killing, setKilling] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  const processes = localProcesses || (ctxProcesses && ctxProcesses.length > 0 ? ctxProcesses : MOCK_PROCESSES);

  const fetchProcesses = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/system/processes');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setLocalProcesses(data);
      }
    } catch (_) {}
    setLastRefresh(Date.now());
  };

  useEffect(() => {
    fetchProcesses();
    const interval = setInterval(fetchProcesses, 5000);
    return () => clearInterval(interval);
  }, []);

  const killProcess = async (proc) => {
    setKilling(proc.pid);
    try {
      await fetch('http://localhost:3001/api/system/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: `Stop-Process -Id ${proc.pid} -Force`, type: 'powershell' }),
      });
      // Optimistically remove from list
      if (localProcesses) {
        setLocalProcesses(prev => prev.filter(p => p.pid !== proc.pid));
      }
    } catch (_) {}
    setKilling(null);
  };

  const sorted = [...processes]
    .sort((a, b) => (b.cpu || 0) - (a.cpu || 0))
    .slice(0, 10);

  const timeAgo = Math.floor((Date.now() - lastRefresh) / 1000);

  return (
    <div className="hud-panel" style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '8px',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Corner brackets */}
      {[['top','left'],['top','right'],['bottom','left'],['bottom','right']].map(([v,h]) => (
        <div key={`${v}${h}`} style={{
          position: 'absolute', [v]: 0, [h]: 0, width: '10px', height: '10px',
          [`border${v.charAt(0).toUpperCase()+v.slice(1)}`]: '2px solid #00ffff',
          [`border${h.charAt(0).toUpperCase()+h.slice(1)}`]: '2px solid #00ffff',
        }} />
      ))}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
        <Cpu size={13} color="#00ffff" />
        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '2px', color: '#00ffff',
          fontFamily: 'Orbitron, sans-serif', flex: 1 }}>ACTIVE PROCESSES</span>
        <button
          onClick={fetchProcesses}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#00ffff80', padding: '2px' }}
          title="Refresh"
        >
          <RefreshCw size={11} />
        </button>
        <span style={{ fontSize: '8px', color: '#00ffff40' }}>{timeAgo}s ago</span>
      </div>

      {/* Column headers */}
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 45px 70px 18px',
        gap: '4px', padding: '0 2px 4px',
        borderBottom: '1px solid rgba(0,255,255,0.15)',
        marginBottom: '4px',
      }}>
        {['PROCESS', 'MEM', 'CPU', ''].map((h, i) => (
          <span key={i} style={{ fontSize: '8px', color: '#00ffff50',
            letterSpacing: '1px', fontFamily: 'Orbitron, sans-serif' }}>
            {h}
          </span>
        ))}
      </div>

      {/* Process rows */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {sorted.map((proc) => {
          const isHighCpu = (proc.cpu || 0) > 50;
          const isKilling = killing === proc.pid;
          return (
            <div
              key={proc.pid}
              style={{
                display: 'grid', gridTemplateColumns: '1fr 45px 70px 18px',
                gap: '4px', padding: '3px 2px',
                borderBottom: '1px solid rgba(0,255,255,0.06)',
                background: isHighCpu ? 'rgba(255,50,50,0.06)' : 'transparent',
                alignItems: 'center',
                opacity: isKilling ? 0.4 : 1,
                transition: 'opacity 0.3s',
              }}
            >
              {/* Name */}
              <div style={{
                fontSize: '9px',
                color: isHighCpu ? '#ff8888' : '#aaddff',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                fontFamily: 'monospace',
              }}>
                {proc.name}
                <span style={{ color: '#ffffff30', fontSize: '8px', marginLeft: '3px' }}>
                  {proc.pid}
                </span>
              </div>

              {/* Memory */}
              <div style={{ fontSize: '9px', color: '#00ffff80', fontFamily: 'Orbitron, sans-serif' }}>
                {proc.memory >= 1024
                  ? `${(proc.memory / 1024).toFixed(1)}G`
                  : `${Math.round(proc.memory)}M`}
              </div>

              {/* CPU bar */}
              <CpuBar value={proc.cpu || 0} />

              {/* Kill button */}
              <button
                onClick={() => killProcess(proc)}
                disabled={isKilling}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#ff444480', padding: '1px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  opacity: isKilling ? 0.3 : 1,
                }}
                title={`Kill ${proc.name} (PID ${proc.pid})`}
              >
                <X size={10} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div style={{
        borderTop: '1px solid rgba(0,255,255,0.1)',
        paddingTop: '4px',
        marginTop: '4px',
        fontSize: '8px', color: '#00ffff40',
        fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px',
      }}>
        {sorted.length} / {processes.length} PROCESSES — SORTED BY CPU
      </div>
    </div>
  );
};

export default ProcessList;
