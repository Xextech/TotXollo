'use strict';

/**
 * JARVIS — Weather routes
 *
 * GET /api/weather/current   → current conditions for a city
 * GET /api/weather/forecast  → 5-day / 3-hour forecast
 *
 * Requires WEATHER_API_KEY (OpenWeatherMap) and optionally WEATHER_CITY in .env.
 * When the API key is absent, realistic mock data is returned so the UI still works.
 */

const express = require('express');
const https   = require('https');

const router = express.Router();

// ─── Constants ────────────────────────────────────────────────────────────────
const OWM_BASE    = 'https://api.openweathermap.org/data/2.5';
const DEFAULT_CITY = process.env.WEATHER_CITY || 'New York';
const API_KEY      = process.env.WEATHER_API_KEY || '';

// ─── HTTP helper ──────────────────────────────────────────────────────────────
/**
 * Minimal HTTPS GET that returns parsed JSON.
 * @param {string} url
 * @returns {Promise<object>}
 */
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 8000 }, (res) => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (data.cod && String(data.cod) !== '200') {
            return reject(new Error(data.message || `OWM error: ${data.cod}`));
          }
          resolve(data);
        } catch (e) {
          reject(new Error('Invalid JSON from weather API'));
        }
      });
    }).on('error', reject).on('timeout', () => reject(new Error('Weather API request timed out')));
  });
}

// ─── Mock data (returned when no API key is configured) ───────────────────────
function mockCurrentWeather(city) {
  return {
    city:        city,
    country:     'US',
    temp:        22,
    feels_like:  20,
    temp_min:    18,
    temp_max:    26,
    description: 'partly cloudy',
    humidity:    55,
    wind_speed:  4.2,
    wind_deg:    210,
    visibility:  10000,
    icon:        '02d',
    icon_url:    'https://openweathermap.org/img/wn/02d@2x.png',
    sunrise:     new Date().setHours(6, 30, 0, 0),
    sunset:      new Date().setHours(20, 15, 0, 0),
    timestamp:   Date.now(),
    mock:        true,
  };
}

function mockForecast() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const icons = ['01d', '02d', '10d', '03d', '01d'];
  const descs = ['clear sky', 'few clouds', 'light rain', 'scattered clouds', 'sunny'];
  return days.map((d, i) => ({
    date:        new Date(Date.now() + i * 86_400_000).toISOString().split('T')[0],
    day:         d,
    temp_max:    24 - i,
    temp_min:    15 + i,
    temp_avg:    Math.round((24 - i + 15 + i) / 2),
    description: descs[i],
    icon:        icons[i],
    icon_url:    `https://openweathermap.org/img/wn/${icons[i]}@2x.png`,
    humidity:    50 + i * 3,
    wind_speed:  3 + i * 0.5,
    mock:        true,
  }));
}

// ─── Data transformers ────────────────────────────────────────────────────────
function transformCurrent(data) {
  const icon = data.weather?.[0]?.icon || '01d';
  return {
    city:        data.name,
    country:     data.sys?.country,
    temp:        Math.round(data.main?.temp),
    feels_like:  Math.round(data.main?.feels_like),
    temp_min:    Math.round(data.main?.temp_min),
    temp_max:    Math.round(data.main?.temp_max),
    description: data.weather?.[0]?.description || '',
    humidity:    data.main?.humidity,
    wind_speed:  parseFloat((data.wind?.speed || 0).toFixed(1)),
    wind_deg:    data.wind?.deg || 0,
    visibility:  data.visibility || 0,
    icon,
    icon_url:    `https://openweathermap.org/img/wn/${icon}@2x.png`,
    sunrise:     (data.sys?.sunrise || 0) * 1000,
    sunset:      (data.sys?.sunset  || 0) * 1000,
    timestamp:   Date.now(),
    mock:        false,
  };
}

function transformForecast(data) {
  // Group 3-hour slots into daily summaries
  const byDay = {};

  for (const entry of data.list || []) {
    const date = entry.dt_txt?.split(' ')[0];
    if (!date) continue;

    if (!byDay[date]) {
      byDay[date] = { temps: [], descs: [], icons: [], humidities: [], winds: [] };
    }

    byDay[date].temps.push(entry.main?.temp);
    byDay[date].descs.push(entry.weather?.[0]?.description || '');
    byDay[date].icons.push(entry.weather?.[0]?.icon || '01d');
    byDay[date].humidities.push(entry.main?.humidity || 0);
    byDay[date].winds.push(entry.wind?.speed || 0);
  }

  return Object.entries(byDay).slice(0, 5).map(([date, d]) => {
    const icon = d.icons.find(i => i.endsWith('d')) || d.icons[0] || '01d';
    return {
      date,
      day:         new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
      temp_max:    Math.round(Math.max(...d.temps)),
      temp_min:    Math.round(Math.min(...d.temps)),
      temp_avg:    Math.round(d.temps.reduce((a, b) => a + b, 0) / d.temps.length),
      description: d.descs[Math.floor(d.descs.length / 2)] || d.descs[0],
      icon,
      icon_url:    `https://openweathermap.org/img/wn/${icon}@2x.png`,
      humidity:    Math.round(d.humidities.reduce((a, b) => a + b, 0) / d.humidities.length),
      wind_speed:  parseFloat((d.winds.reduce((a, b) => a + b, 0) / d.winds.length).toFixed(1)),
      mock:        false,
    };
  });
}

// ─── GET /current ─────────────────────────────────────────────────────────────
router.get('/current', async (req, res) => {
  const city = req.query.city || DEFAULT_CITY;
  const units = req.query.units || 'metric';  // metric | imperial | standard

  if (!API_KEY) {
    console.warn('[weather] No API key configured — returning mock data');
    return res.json(mockCurrentWeather(city));
  }

  try {
    const url  = `${OWM_BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}`;
    const data = await fetchJson(url);
    res.json(transformCurrent(data));
  } catch (err) {
    console.error('[GET /api/weather/current]', err.message);
    // Always return something so the UI doesn't break
    res.json({ ...mockCurrentWeather(city), error: err.message });
  }
});

// ─── GET /forecast ────────────────────────────────────────────────────────────
router.get('/forecast', async (req, res) => {
  const city  = req.query.city  || DEFAULT_CITY;
  const units = req.query.units || 'metric';

  if (!API_KEY) {
    console.warn('[weather] No API key configured — returning mock forecast');
    return res.json({ city, forecast: mockForecast() });
  }

  try {
    const url  = `${OWM_BASE}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}`;
    const data = await fetchJson(url);
    res.json({ city: data.city?.name || city, forecast: transformForecast(data) });
  } catch (err) {
    console.error('[GET /api/weather/forecast]', err.message);
    res.json({ city, forecast: mockForecast(), error: err.message });
  }
});

module.exports = router;
