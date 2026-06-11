import React from 'react';
import { Cloud } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const MOCK_WEATHER = {
  city: 'Barcelona',
  country: 'ES',
  temp: 22,
  feelsLike: 20,
  humidity: 68,
  windSpeed: 14,
  condition: 'Clear',
  forecast: [
    { day: 'JUE', icon: '☀️', high: 24, low: 16 },
    { day: 'VIE', icon: '⛅', high: 21, low: 15 },
    { day: 'SAB', icon: '🌧️', high: 18, low: 13 },
  ],
};

const getWeatherIcon = (condition = '') => {
  const c = condition.toLowerCase();
  if (c.includes('clear') || c.includes('sunny')) return '☀️';
  if (c.includes('cloud')) return '⛅';
  if (c.includes('rain') || c.includes('drizzle')) return '🌧️';
  if (c.includes('snow')) return '❄️';
  if (c.includes('storm') || c.includes('thunder')) return '⛈️';
  if (c.includes('fog') || c.includes('mist')) return '🌫️';
  return '🌡️';
};

const WeatherPanel = () => {
  const { weather: ctxWeather } = useJarvis();
  const weather = (ctxWeather && ctxWeather.city) ? ctxWeather : MOCK_WEATHER;

  const icon = getWeatherIcon(weather.condition);
  const isSunny = weather.condition?.toLowerCase().includes('clear') || weather.condition?.toLowerCase().includes('sunny');
  const isRainy = weather.condition?.toLowerCase().includes('rain');

  return (
    <div className="hud-panel" style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '10px',
      position: 'relative',
    }}>
      <style>{`
        @keyframes sunSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes rainPulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
        .weather-sun  { display:inline-block; animation: sunSpin 8s linear infinite; }
        .weather-rain { display:inline-block; animation: rainPulse 1.2s ease-in-out infinite; }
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <Cloud size={14} color="#00ffff" />
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '3px', color: '#00ffff',
          fontFamily: 'Orbitron, sans-serif' }}>METEOROLOGÍA</span>
      </div>

      {/* Main display */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div>
          <div style={{
            fontSize: '42px', fontWeight: 700, color: '#00ffff',
            fontFamily: 'Orbitron, sans-serif', lineHeight: 1,
            textShadow: '0 0 20px rgba(0,255,255,0.6)',
          }}>
            {Math.round(weather.temp)}°
          </div>
          <div style={{ fontSize: '10px', color: '#00ffff80', letterSpacing: '2px', marginTop: '4px' }}>
            {(weather.city || 'Unknown').toUpperCase()}
          </div>
          <div style={{ fontSize: '9px', color: '#ffffff60', marginTop: '2px' }}>
            {weather.condition || 'Clear'}
          </div>
        </div>
        <div style={{ fontSize: '48px', lineHeight: 1 }}>
          <span className={isSunny ? 'weather-sun' : isRainy ? 'weather-rain' : ''}>
            {icon}
          </span>
        </div>
      </div>

      {/* Secondary info */}
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr',
        gap: '6px', marginBottom: '10px',
        borderTop: '1px solid rgba(0,255,255,0.15)',
        borderBottom: '1px solid rgba(0,255,255,0.15)',
        padding: '8px 0',
      }}>
        {[
          { label: 'HUMEDAD', value: `${weather.humidity || 0}%` },
          { label: 'VIENTO', value: `${weather.windSpeed || 0} km/h` },
          { label: 'SENSACIÓN', value: `${Math.round(weather.feelsLike || weather.temp)}°` },
        ].map(({ label, value }) => (
          <div key={label} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '9px', color: '#00ffff60', letterSpacing: '1px', marginBottom: '2px' }}>{label}</div>
            <div style={{ fontSize: '12px', color: '#00ffff', fontFamily: 'Orbitron, sans-serif' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* 3-day forecast */}
      <div style={{ display: 'flex', justifyContent: 'space-around' }}>
        {(weather.forecast || MOCK_WEATHER.forecast).map((day, i) => (
          <div key={i} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '9px', color: '#00ffff80', letterSpacing: '1px', marginBottom: '4px' }}>{day.day}</div>
            <div style={{ fontSize: '20px', marginBottom: '4px' }}>{day.icon || getWeatherIcon('')}</div>
            <div style={{ fontSize: '10px', color: '#00ffff', fontFamily: 'Orbitron, sans-serif' }}>{day.high}°</div>
            <div style={{ fontSize: '9px', color: '#ffffff50' }}>{day.low}°</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WeatherPanel;
