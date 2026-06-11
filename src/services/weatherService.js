// Weather service — proxies through backend to hide API key
const BACKEND = 'http://localhost:3001';

const WEATHER_ICONS = {
  'Clear': '☀️',
  'Clouds': '☁️',
  'Rain': '🌧️',
  'Drizzle': '🌦️',
  'Thunderstorm': '⛈️',
  'Snow': '❄️',
  'Mist': '🌫️',
  'Fog': '🌫️',
  'Haze': '🌫️',
  'Smoke': '🌫️',
  'Tornado': '🌪️',
};

export function getWeatherIcon(main) {
  return WEATHER_ICONS[main] || '🌡️';
}

/**
 * Get current weather for a city
 * @param {string} city
 * @returns {Promise<object>}
 */
export async function getCurrentWeather(city = 'Barcelona') {
  try {
    const res = await fetch(`${BACKEND}/api/weather/current?city=${encodeURIComponent(city)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      ...data,
      icon: getWeatherIcon(data.main || 'Clear'),
    };
  } catch (error) {
    console.warn('Weather fetch failed:', error.message);
    return getMockWeather(city);
  }
}

/**
 * Get 5-day forecast
 * @param {string} city
 * @returns {Promise<Array>}
 */
export async function getForecast(city = 'Barcelona') {
  try {
    const res = await fetch(`${BACKEND}/api/weather/forecast?city=${encodeURIComponent(city)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (data.forecast || []).map(day => ({
      ...day,
      icon: getWeatherIcon(day.main || 'Clear'),
    }));
  } catch (error) {
    console.warn('Forecast fetch failed:', error.message);
    return getMockForecast();
  }
}

function getMockWeather(city) {
  return {
    city: city || 'Barcelona',
    country: 'ES',
    temp: 22,
    feels_like: 21,
    temp_min: 18,
    temp_max: 25,
    humidity: 65,
    wind_speed: 3.5,
    description: 'Clear sky',
    main: 'Clear',
    icon: '☀️',
    pressure: 1013,
    visibility: 10000,
    timestamp: Date.now(),
  };
}

function getMockForecast() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const conditions = [
    { main: 'Clear', description: 'Sunny', icon: '☀️' },
    { main: 'Clouds', description: 'Partly cloudy', icon: '⛅' },
    { main: 'Rain', description: 'Light rain', icon: '🌧️' },
    { main: 'Clear', description: 'Sunny', icon: '☀️' },
    { main: 'Clouds', description: 'Cloudy', icon: '☁️' },
  ];
  return days.map((day, i) => ({
    day,
    date: new Date(Date.now() + i * 86400000).toLocaleDateString(),
    temp_max: Math.round(20 + Math.random() * 8),
    temp_min: Math.round(12 + Math.random() * 6),
    ...conditions[i],
  }));
}
