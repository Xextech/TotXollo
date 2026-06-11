import React, { useState, useEffect, useRef } from 'react';

const DAYS = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE',
  'JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

const pad = n => String(n).padStart(2, '0');

const formatUptime = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

const CalendarPanel = () => {
  const [now, setNow] = useState(new Date());
  const startRef = useRef(Date.now());
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => {
      setNow(new Date());
      setUptime(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const dayName  = DAYS[now.getDay()];
  const month    = MONTHS[now.getMonth()];
  const date     = now.getDate();
  const year     = now.getFullYear();
  const hours    = pad(now.getHours());
  const minutes  = pad(now.getMinutes());
  const seconds  = pad(now.getSeconds());

  return (
    <div style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '8px 12px',
      position: 'relative',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}>
      {/* Corner brackets */}
      {[['top','left'],['top','right'],['bottom','left'],['bottom','right']].map(([v,h]) => (
        <div key={`${v}${h}`} style={{
          position: 'absolute', [v]: 0, [h]: 0, width: '8px', height: '8px',
          [`border${v.charAt(0).toUpperCase()+v.slice(1)}`]: '2px solid #00ffff',
          [`border${h.charAt(0).toUpperCase()+h.slice(1)}`]: '2px solid #00ffff',
        }} />
      ))}

      {/* Clock */}
      <div style={{
        fontSize: '22px', fontWeight: 700, color: '#00ffff',
        fontFamily: 'Orbitron, sans-serif', letterSpacing: '3px',
        textShadow: '0 0 12px rgba(0,255,255,0.7)',
        lineHeight: 1,
        marginBottom: '4px',
      }}>
        {hours}:{minutes}
        <span style={{ fontSize: '14px', color: '#00ffff80', letterSpacing: '1px' }}>:{seconds}</span>
      </div>

      {/* Date */}
      <div style={{ fontSize: '9px', color: '#00ffff80', letterSpacing: '2px',
        fontFamily: 'Orbitron, sans-serif', marginBottom: '2px' }}>
        {dayName}
      </div>
      <div style={{ fontSize: '9px', color: '#ffffff60', letterSpacing: '1px',
        fontFamily: 'Orbitron, sans-serif', marginBottom: '4px' }}>
        {month} {pad(date)}, {year}
      </div>

      {/* Uptime */}
      <div style={{
        borderTop: '1px solid rgba(0,255,255,0.15)',
        paddingTop: '4px',
        display: 'flex',
        flexDirection: 'column',
        gap: '1px',
      }}>
        <div style={{ fontSize: '8px', color: '#00ffff50', letterSpacing: '2px',
          fontFamily: 'Orbitron, sans-serif' }}>JARVIS UPTIME</div>
        <div style={{ fontSize: '12px', color: '#00ff88', fontFamily: 'Orbitron, sans-serif',
          letterSpacing: '2px', textShadow: '0 0 6px rgba(0,255,136,0.5)' }}>
          {formatUptime(uptime)}
        </div>
      </div>
    </div>
  );
};

export default CalendarPanel;
