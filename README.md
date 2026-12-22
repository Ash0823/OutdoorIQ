# OutdoorIQ

OutdoorIQ turns weather information into ideas for what to do outside. Search for a city to view current weather, a five-day forecast, activity recommendations, and clothing suggestions.

## Target browsers
Designed for contemporary desktop and mobile browsers, including current versions of Chrome, Firefox, Safari, and Edge. The layout is responsive for mobile-sized screens.

## Features
- Search for a city using the Open-Meteo Geocoding API.
- View current weather and a five-day forecast.
- See activity and clothing recommendations based on current conditions.
- Save favorite activities and locations using Supabase (after setup).
- View forecast high and low temperatures in a Chart.js visualization.

## Run locally
```bash
npm install
cp .env.example .env
# Add your Supabase values to .env
npm run dev
```
Visit `http://localhost:3000`.

## Developer Manual
See [docs/DeveloperManual.md](docs/DeveloperManual.md) for installation, configuration, database setup, API endpoint details, testing, known limitations, and future development.

## Technology
React, CSS, Node.js, Express, Open-Meteo, Supabase, Chart.js, and Vercel.
