import React, { useState, useEffect } from 'react';
import { Plus, X, Terminal, Chrome, Code, Music, MessageSquare, Activity, Folder, FileText } from 'lucide-react';

const DEFAULT_APPS = [
  { id: 'chrome',    label: 'Chrome',       icon: '🌐', path: 'chrome' },
  { id: 'vscode',    label: 'VS Code',      icon: '💻', path: 'code' },
  { id: 'terminal',  label: 'Terminal',     icon: '⬛', path: 'cmd' },
  { id: 'explorer',  label: 'Explorer',     icon: '📁', path: 'explorer' },
  { id: 'notepad',   label: 'Notepad',      icon: '📝', path: 'notepad' },
  { id: 'spotify',   label: 'Spotify',      icon: '🎵', path: 'spotify' },
  { id: 'discord',   label: 'Discord',      icon: '💬', path: 'discord' },
  { id: 'taskmgr',   label: 'Task Mgr',    icon: '⚙️', path: 'taskmgr' },
];

const LS_KEY = 'jarvis_custom_apps';
const LS_RECENT = 'jarvis_recent_apps';

const AppButton = ({ app, onLaunch, onRemove, isCustom, isRecent }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        onClick={() => onLaunch(app)}
        style={{
          background: hovered ? 'rgba(0,255,255,0.15)' : 'rgba(0,255,255,0.05)',
          border: `1px solid ${isRecent ? 'rgba(0,255,136,0.6)' : hovered ? 'rgba(0,255,255,0.6)' : 'rgba(0,255,255,0.25)'}`,
          borderRadius: '4px',
          cursor: 'pointer',
          padding: '6px 10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '3px',
          transition: 'all 0.2s',
          boxShadow: hovered ? '0 0 12px rgba(0,255,255,0.3)' : 'none',
          minWidth: '52px',
        }}
      >
        <span style={{ fontSize: '20px', lineHeight: 1 }}>{app.icon}</span>
        <span style={{
          fontSize: '8px', color: hovered ? '#00ffff' : '#00ffff80',
          fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px',
          transition: 'color 0.2s', whiteSpace: 'nowrap',
        }}>
          {app.label}
        </span>
      </button>

      {/* Remove button for custom apps */}
      {isCustom && hovered && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(app.id); }}
          style={{
            position: 'absolute', top: '-6px', right: '-6px',
            background: '#ff3333', border: 'none', borderRadius: '50%',
            width: '14px', height: '14px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 0, zIndex: 10,
          }}
        >
          <X size={8} color="#fff" />
        </button>
      )}

      {/* Recent indicator */}
      {isRecent && (
        <div style={{
          position: 'absolute', top: '-4px', left: '50%', transform: 'translateX(-50%)',
          width: '4px', height: '4px', borderRadius: '50%',
          background: '#00ff88', boxShadow: '0 0 4px #00ff88',
        }} />
      )}
    </div>
  );
};

const AppLauncher = () => {
  const [customApps, setCustomApps] = useState(() => {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; }
  });
  const [recentIds, setRecentIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem(LS_RECENT) || '[]'); } catch { return []; }
  });
  const [adding, setAdding] = useState(false);
  const [newApp, setNewApp] = useState({ label: '', icon: '🚀', path: '' });
  const [error, setError] = useState('');

  const saveCustomApps = (apps) => {
    setCustomApps(apps);
    localStorage.setItem(LS_KEY, JSON.stringify(apps));
  };

  const saveRecent = (ids) => {
    setRecentIds(ids);
    localStorage.setItem(LS_RECENT, JSON.stringify(ids));
  };

  const launchApp = async (app) => {
    // Track recently used (last 3)
    const updated = [app.id, ...recentIds.filter(id => id !== app.id)].slice(0, 3);
    saveRecent(updated);

    // Try backend first, then window.jarvis, then fallback
    try {
      const res = await fetch('http://localhost:3001/api/commands/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: app.path, label: app.label }),
      });
      if (!res.ok) throw new Error('backend error');
    } catch (_) {
      // Fallback: try window.jarvis API
      if (typeof window !== 'undefined' && window.jarvis?.openApp) {
        window.jarvis.openApp(app.path);
      }
    }
  };

  const removeCustom = (id) => {
    saveCustomApps(customApps.filter(a => a.id !== id));
  };

  const handleAddApp = () => {
    if (!newApp.label.trim() || !newApp.path.trim()) {
      setError('Name and path required');
      return;
    }
    const app = { ...newApp, id: `custom_${Date.now()}`, label: newApp.label.trim(), path: newApp.path.trim() };
    saveCustomApps([...customApps, app]);
    setNewApp({ label: '', icon: '🚀', path: '' });
    setError('');
    setAdding(false);
  };

  const allApps = [...DEFAULT_APPS, ...customApps];
  const recentApps = recentIds.map(id => allApps.find(a => a.id === id)).filter(Boolean);
  const recentSet = new Set(recentIds.slice(0, 3));

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      flex: 1,
      position: 'relative',
    }}>
      {/* Recent section */}
      {recentApps.length > 0 && (
        <>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {recentApps.map(app => (
              <AppButton key={app.id} app={app} onLaunch={launchApp} isRecent={true}
                isCustom={customApps.some(c => c.id === app.id)} onRemove={removeCustom} />
            ))}
          </div>
          <div style={{ width: '1px', height: '40px', background: 'rgba(0,255,255,0.2)', margin: '0 4px' }} />
        </>
      )}

      {/* All apps */}
      <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flex: 1, overflowX: 'auto' }}>
        {DEFAULT_APPS.map(app => (
          <AppButton key={app.id} app={app} onLaunch={launchApp}
            isRecent={recentSet.has(app.id)} isCustom={false} onRemove={removeCustom} />
        ))}
        {customApps.map(app => (
          <AppButton key={app.id} app={app} onLaunch={launchApp}
            isRecent={recentSet.has(app.id)} isCustom={true} onRemove={removeCustom} />
        ))}
      </div>

      {/* Add custom app */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={() => { setAdding(a => !a); setError(''); }}
          style={{
            background: adding ? 'rgba(0,255,255,0.15)' : 'rgba(0,255,255,0.05)',
            border: '1px solid rgba(0,255,255,0.4)',
            borderRadius: '4px',
            cursor: 'pointer',
            padding: '8px',
            color: '#00ffff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Plus size={16} />
        </button>

        {adding && (
          <div style={{
            position: 'absolute', bottom: '110%', right: 0,
            background: 'rgba(0,10,26,0.97)',
            border: '1px solid rgba(0,255,255,0.4)',
            borderRadius: '4px',
            padding: '12px',
            width: '220px',
            zIndex: 100,
            boxShadow: '0 0 20px rgba(0,255,255,0.2)',
          }}>
            <div style={{ fontSize: '10px', color: '#00ffff', fontFamily: 'Orbitron, sans-serif',
              letterSpacing: '2px', marginBottom: '10px' }}>ADD APP</div>

            {error && <div style={{ fontSize: '9px', color: '#ff4444', marginBottom: '6px' }}>{error}</div>}

            {[
              { key: 'icon',  placeholder: 'ICON (emoji)',  },
              { key: 'label', placeholder: 'APP NAME',      },
              { key: 'path',  placeholder: 'EXE PATH / CMD' },
            ].map(({ key, placeholder }) => (
              <input
                key={key}
                placeholder={placeholder}
                value={newApp[key]}
                onChange={e => setNewApp(n => ({ ...n, [key]: e.target.value }))}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#001122', border: '1px solid rgba(0,255,255,0.3)',
                  color: '#00ffff', padding: '5px 8px', fontSize: '11px',
                  fontFamily: 'Orbitron, sans-serif', outline: 'none',
                  borderRadius: '2px', marginBottom: '6px',
                }}
              />
            ))}

            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={handleAddApp} style={{
                flex: 1, background: 'rgba(0,255,255,0.15)', border: '1px solid #00ffff',
                color: '#00ffff', padding: '5px', cursor: 'pointer', fontSize: '10px',
                fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px', borderRadius: '2px',
              }}>ADD</button>
              <button onClick={() => { setAdding(false); setError(''); }} style={{
                flex: 1, background: 'rgba(255,50,50,0.1)', border: '1px solid #ff3333',
                color: '#ff3333', padding: '5px', cursor: 'pointer', fontSize: '10px',
                fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px', borderRadius: '2px',
              }}>CANCEL</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AppLauncher;
