const express = require('express');
const bodyParser = require('body-parser');
const supabaseClient = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
dotenv.config();

app.use(bodyParser.json());
app.use(express.static(__dirname + '/public'));

// Initialize Supabase Client using the same pattern as the Week 13 example.
// SUPABASE_KEY should be kept secret and configured as a server environment variable.
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase =
  supabaseUrl && supabaseKey
    ? supabaseClient.createClient(supabaseUrl, supabaseKey)
    : null;

function checkSupabase(res) {
  if (!supabase) {
    res.status(503).json({
      message: 'Supabase is not configured. Add SUPABASE_URL and SUPABASE_KEY.',
    });
    return false;
  }
  return true;
}

// Home page: serve the frontend from the public folder.
app.get('/', (req, res) => {
  res.sendFile('public/index.html', { root: __dirname });
});

app.get('/api/locations', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();

    if (search.length < 2) {
      return res.json({ results: [] });
    }

    const geocodingURL = new URL(
      'https://geocoding-api.open-meteo.com/v1/search'
    );

    geocodingURL.search = new URLSearchParams({
      name: search,
      count: '10',
      language: 'en',
      format: 'json',
    }).toString();

    const response = await fetch(geocodingURL);

    if (!response.ok) {
      return res.status(502).json({
        message: 'The location service is unavailable.',
      });
    }

    const data = await response.json();

    res.json({
      results: (data.results || []).map((place) => ({
        name: place.name,
        admin1: place.admin1 || '',
        country: place.country || '',
        latitude: place.latitude,
        longitude: place.longitude,
      })),
    });
  } catch (error) {
    console.log(`Location Error: ${JSON.stringify(error)}`);
    res.status(500).json({
      message: 'An error occurred when searching for locations.',
    });
  }
});

// External-data endpoint: look up a city and retrieve its weather from Open-Meteo.
app.get('/api/weather', async (req, res) => {
  try {
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);

    if (
      req.query.latitude === undefined ||
      req.query.longitude === undefined ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        message: 'Please select a valid location.',
      });
    }

    const place = {
      name: String(req.query.name || 'Selected location'),
      admin1: String(req.query.admin1 || ''),
      country: String(req.query.country || ''),
      latitude,
      longitude,
    };

    const weatherURL = new URL('https://api.open-meteo.com/v1/forecast');

    weatherURL.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      temperature_unit: 'fahrenheit',
      wind_speed_unit: 'mph',
      timezone: 'auto',
      forecast_days: '5',
    }).toString();

    const weatherResponse = await fetch(weatherURL);

    if (!weatherResponse.ok) {
      return res.status(502).json({
        message: 'The weather service is unavailable.',
      });
    }

    const weatherData = await weatherResponse.json();

    res.json({
      location: place,
      current: weatherData.current,
      daily: weatherData.daily,
      timezone: weatherData.timezone,
    });
  } catch (error) {
    console.log(`Weather Error: ${JSON.stringify(error)}`);
    res.status(500).json({
      message: 'An error occurred when retrieving weather data.',
    });
  }
});

// GET endpoint: retrieve all saved OutdoorIQ favorites from Supabase.
app.get('/api/favorites', async (req, res) => {
  if (!checkSupabase(res)) return;

  const { data, error } = await supabase
    .from('favorites')
    .select()
    .order('created_at', { ascending: false });

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({
      message: 'An error occurred when attempting to retrieve your favorites.',
    });
  }

  res.json({ favorites: data });
});

// POST endpoint: save an activity or location to Supabase.
app.post('/api/favorites', async (req, res) => {
  if (!checkSupabase(res)) return;

  const name = String(req.body.name || '').trim();
  const category = String(req.body.category || '').trim();
  const location = req.body.location
    ? String(req.body.location).trim()
    : null;

  if (!name || !category) {
    return res.status(400).json({
      message: 'A favorite name and category are required.',
    });
  }

  const { data, error } = await supabase
    .from('favorites')
    .insert([{ name, category, location }])
    .select()
    .single();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({
      message: 'An error occurred when attempting to save your favorite.',
    });
  }

  res.status(201).json({ favorite: data });
});

// DELETE endpoint: remove a saved favorite.
app.delete('/api/favorites/:id', async (req, res) => {
  if (!checkSupabase(res)) return;

  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: 'Invalid favorite ID.'
    });
  }

  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('id', id);

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({
      message: 'Could not remove your favorite.'
    });
  }

  res.json({ success: true });
});

// Local development uses app.listen. Vercel imports the exported Express app.
if (require.main === module) {
  app.listen(port, () => {
    console.log(`OutdoorIQ is available on port: ${port}`);
  });
}

module.exports = app;
