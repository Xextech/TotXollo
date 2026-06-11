import React from 'react';
import SystemMetrics from './SystemMetrics';
import EmailPanel from './EmailPanel';
import ProcessList from './ProcessList';
import ArcReactor from './ArcReactor';
import WeatherPanel from './WeatherPanel';
import NewsPanel from './NewsPanel';
import CalendarPanel from './CalendarPanel';
import AppLauncher from './AppLauncher';
import JarvisAI from '../JarvisAI';
import GeminiPanel from '../GeminiPanel';
import VoiceControl from '../VoiceControl';

const Dashboard = () => {
  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      backgroundColor: '#000a1a',
      display: 'grid',
      gridTemplateColumns: '25% 50% 25%',
      gridTemplateRows: 'auto 1fr auto',
      overflow: 'hidden',
      position: 'relative',
      fontFamily: "'Orbitron', sans-serif",
    }}>
      {/* Scanline overlay */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 9999,
        backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,255,0.03) 2px, rgba(0,255,255,0.03) 4px)',
        backgroundSize: '100% 4px',
      }} />

      {/* Top metrics bar - spans all columns */}
      <div style={{
        gridColumn: '1 / -1',
        gridRow: '1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 16px',
        borderBottom: '1px solid rgba(0,255,255,0.2)',
        backgroundColor: 'rgba(0,10,26,0.9)',
        zIndex: 10,
      }}>
        <div className="text-cyan" style={{ fontSize: '18px', letterSpacing: '4px', fontWeight: 700 }}>
          J.A.R.V.I.S
        </div>
        <div style={{ display: 'flex', gap: '24px', fontSize: '11px', color: '#00ffff80' }}>
          <span>SYSTEM ONLINE</span>
          <span style={{ color: '#00ff00' }}>● SECURE CONNECTION</span>
          <span>STARK INDUSTRIES v4.2.1</span>
        </div>
        <div className="text-cyan" style={{ fontSize: '12px', letterSpacing: '2px' }}>
          WINDOWS ASSISTANT ACTIVE
        </div>
      </div>

      {/* LEFT COLUMN */}
      <div style={{
        gridColumn: '1',
        gridRow: '2',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '8px',
        overflow: 'hidden',
      }}>
        <div style={{ flex: '0 0 auto' }}>
          <SystemMetrics />
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0 }}>
          <EmailPanel />
        </div>
        <div style={{ flex: '0 0 200px' }}>
          <ProcessList />
        </div>
      </div>

      {/* CENTER COLUMN */}
      <div style={{
        gridColumn: '2',
        gridRow: '2',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        padding: '8px',
        overflow: 'hidden',
      }}>
        <div style={{ flex: '0 0 auto' }}>
          <ArcReactor />
        </div>
        <div style={{ flex: '1 1 0', width: '100%', minHeight: 0 }}>
          <JarvisAI />
        </div>
      </div>

      {/* RIGHT COLUMN */}
      <div style={{
        gridColumn: '3',
        gridRow: '2',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '8px',
        overflow: 'hidden',
      }}>
        <div style={{ flex: '0 0 auto' }}>
          <WeatherPanel />
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0 }}>
          <NewsPanel />
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <GeminiPanel />
        </div>
      </div>

      {/* BOTTOM BAR - spans all columns */}
      <div style={{
        gridColumn: '1 / -1',
        gridRow: '3',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 16px',
        borderTop: '1px solid rgba(0,255,255,0.2)',
        backgroundColor: 'rgba(0,10,26,0.95)',
      }}>
        <div style={{ flex: '0 0 200px' }}>
          <CalendarPanel />
        </div>
        <div style={{ flex: '1 1 0' }}>
          <AppLauncher />
        </div>
        <div style={{ flex: '0 0 220px' }}>
          <VoiceControl />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
