const { useState, useEffect, useRef } = React;

function weatherDescription(code) {
  if (code === 0) return ["Clear sky", "☀️"];
  if ([1, 2].includes(code)) return ["Partly cloudy", "🌤️"];
  if (code === 3) return ["Overcast", "☁️"];
  if ([45, 48].includes(code)) return ["Foggy", "🌫️"];
  if ([51, 53, 55, 56, 57].includes(code)) return ["Drizzle", "🌦️"];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["Rain", "🌧️"];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ["Snow", "❄️"];
  if ([95, 96, 99].includes(code)) return ["Thunderstorms", "⛈️"];
  return ["Changing conditions", "🌤️"];
}

function getRecommendations(current) {
  const temp = current.temperature_2m;
  const rain = current.precipitation ?? 0;
  const wind = current.wind_speed_10m ?? 0;
  const code = current.weather_code;
  const rainy = rain > 0.5 || [51,53,55,61,63,65,80,81,82,95,96,99].includes(code);
  const cold = temp < 50;
  const hot = temp >= 84;
  const windy = wind >= 19;

  if (rainy) return {
    activities: [
      ["📚", "Visit a museum", "A good option when outdoor conditions are wet.", "Indoor"],
      ["🧘", "Indoor workout", "Stay active without being exposed to rain.", "Indoor"],
      ["☕", "Explore a café", "Enjoy a relaxed change of scenery.", "Indoor"]
    ],
    clothing: "Bring a waterproof jacket and shoes with good traction. Consider indoor plans if rain is persistent."
  };
  if (cold) return {
    activities: [
      ["🥾", "Short hike", "Choose a familiar trail and keep the outing manageable.", "Good with layers"],
      ["🚶", "Brisk walk", "A short walk can be refreshing in cool weather.", "Good with layers"],
      ["📷", "Nature photography", "Explore a nearby park while staying warm.", "Good with layers"]
    ],
    clothing: "Wear warm layers, a coat, and gloves if needed. Cover exposed skin when it is especially cold."
  };
  if (hot) return {
    activities: [
      ["🚴", "Easy bike ride", "Go during a cooler part of the day and take breaks.", "Stay hydrated"],
      ["🏊", "Swimming", "A refreshing option when a safe swimming area is available.", "Stay hydrated"],
      ["🌳", "Shaded park visit", "Look for shaded paths and bring water.", "Stay hydrated"]
    ],
    clothing: "Choose lightweight, breathable clothing, sunglasses, and sunscreen. Bring water and avoid strenuous activity during peak heat."
  };
  return {
    activities: [
      ["🚶", "Walking", "Comfortable conditions for exploring your neighborhood.", "Great choice"],
      ["🚴", "Biking", "A pleasant day for a ride on a suitable route.", "Great choice"],
      ["🥾", "Hiking", "Consider a local trail and check trail conditions first.", "Great choice"],
      ["🧺", "Picnic", "Enjoy time outside at a nearby park.", "Good choice"],
      ["🏃", "Running", "A good opportunity for an outdoor run.", "Good choice"],
      ["📷", "Nature photography", "Explore a local green space and take photos.", "Good choice"]
    ],
    clothing: temp < 64
      ? "A light jacket or long sleeves should help you stay comfortable."
      : "Try comfortable, breathable clothing. Bring sunglasses and sunscreen if you will be outside for a while."
  };
}

function App() {
  const [page, setPage] = useState("home");
  const [city, setCity] = useState("Frederick");
  const [searchText, setSearchText] = useState("Frederick");
  const [locationResults, setLocationResults] = useState([]);
  const [searchingLocations, setSearchingLocations] = useState(false);
  const locationSearchId = useRef(0);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [favorites, setFavorites] = useState([]);
  const [favoriteName, setFavoriteName] = useState("");
  const [favoriteCategory, setFavoriteCategory] = useState("Activity");
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  async function searchLocations(query) {
    const search = query.trim();
    const requestId = ++locationSearchId.current;
  
    if (search.length < 2) {
      setLocationResults([]);
      setSearchingLocations(false);
      return;
    }
  
    setSearchingLocations(true);
    setError("");
  
    try {
      const response = await fetch(
        `/api/locations?search=${encodeURIComponent(search)}`
      );
  
      const data = await response.json();
  
      if (!response.ok) {
        throw new Error(data.message || "Could not search locations.");
      }
  
      // Only show results from the most recent search.
      if (requestId === locationSearchId.current) {
        setLocationResults(data.results || []);
      }
    } catch (err) {
      if (requestId === locationSearchId.current) {
        setLocationResults([]);
        setError(err.message);
      }
    } finally {
      if (requestId === locationSearchId.current) {
        setSearchingLocations(false);
      }
    }
  }

  async function loadWeather(place) {
    setLoading(true);
    setError("");
    setLocationResults([]);
  
    try {
      let selectedPlace = place;
  
      // This also supports the app's initial weather load
      // if it calls loadWeather("Frederick").
      if (typeof place === "string") {
        const searchResponse = await fetch(
          `/api/locations?search=${encodeURIComponent(place)}`
        );
  
        const searchData = await searchResponse.json();
  
        if (!searchResponse.ok) {
          throw new Error(searchData.message || "Location search failed.");
        }
  
        selectedPlace = searchData.results?.[0];
  
        if (!selectedPlace) {
          throw new Error(`No location found for ${place}.`);
        }
      }
  
      const params = new URLSearchParams({
        latitude: String(selectedPlace.latitude),
        longitude: String(selectedPlace.longitude),
        name: selectedPlace.name,
        admin1: selectedPlace.admin1 || "",
        country: selectedPlace.country || "",
      });
  
      const response = await fetch(`/api/weather?${params}`);
      const data = await response.json();
  
      if (!response.ok) {
        throw new Error(data.message || "Weather could not be loaded.");
      }
  
      setWeather(data);
      setCity(data.location.name);
      setSearchText(
        [
          data.location.name,
          data.location.admin1,
          data.location.country,
        ].filter(Boolean).join(", ")
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadFavorites() {
    try {
      // Fetch call 2: retrieve saved favorites through our backend.
      const response = await fetch("/api/favorites");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load favorites.");
      setFavorites(data.favorites || []);
    } catch (err) {
      // The app's weather feature can still be used without Supabase configured.
      setFavorites([]);
      if (!err.message.includes("not configured")) console.warn(err.message);
    }
  }

  function isFavorite(name) {
    return favorites.some((fav) => fav.name === name);
  }
  
  async function toggleFavorite(name, category) {
    const existing = favorites.find((fav) => fav.name === name);
    try {
      if (existing) {
        const response = await fetch(`/api/favorites/${existing.id}`, {
          method: "DELETE"
        });
  
        const data = await response.json();
  
        if (!response.ok) {
          throw new Error(data.message || "Could not remove favorite.");
        }
  
        setFavorites((previous) =>
          previous.filter((fav) => fav.id !== existing.id)
        );
      } else {
        const response = await fetch("/api/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, category, location: city })
        });
  
        const data = await response.json();
  
        if (!response.ok) {
          throw new Error(data.message || "Could not save favorite.");
        }
  
        setFavorites((previous) => [data.favorite, ...previous]);
      }
  
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadWeather("Frederick");
    loadFavorites();
  }, []);

  useEffect(() => {
    if (page !== "home" || !weather || !chartRef.current) return;
    if (chartInstance.current) chartInstance.current.destroy();
    const labels = weather.daily.time.map((day) =>
      new Date(day + "T12:00:00").toLocaleDateString(undefined, { weekday: "short" })
    );
    chartInstance.current = new Chart(chartRef.current, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "High",
            data: weather.daily.temperature_2m_max,
            borderColor: "#28745b",
            backgroundColor: "rgba(40,116,91,.10)",
            fill: true,
            tension: .35
          },
          {
            label: "Low",
            data: weather.daily.temperature_2m_min,
            borderColor: "#9ab7a4",
            backgroundColor: "transparent",
            tension: .35
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { usePointStyle: true, boxWidth: 7 } } },
        scales: { y: { title: { display: true, text: "Temperature (°F)" } } }
      }
    });
    return () => {
      if (chartInstance.current) chartInstance.current.destroy();
    };
  }, [page, weather]);

  const recommendations = weather ? getRecommendations(weather.current) : null;
  const [description, icon] = weather ? weatherDescription(weather.current.weather_code) : ["", "🌤️"];

  function navigation() {
    return <header className="site-header"><div className="nav">
      <div className="brand"><span className="brand-mark">▲</span> OutdoorIQ</div>
      <nav className="nav-links">
        {[["home", "Home"], ["activities", "Activities"], ["about", "About"]].map(([key, label]) =>
          <button key={key} className={page === key ? "active" : ""} onClick={() => setPage(key)}>{label}</button>
        )}
      </nav>
    </div></header>;
  }

  function homePage() {
    return <>
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow">Make the most of today</div>
          <h1>See the weather.<br/>Find something to do.</h1>
          <p>OutdoorIQ turns your local forecast into practical ideas for outdoor activities and what to wear.</p>
          <div className="location-search-wrapper">
            <form className="search-form" onSubmit={(e) => {e.preventDefault(); searchLocations(searchText);}}>
              <input aria-label="Search city" value={searchText} onChange={(e) => {setSearchText(e.target.value); setLocationResults([]); searchLocations(e.target.value);}} placeholder="Search a city, state, or ZIP code"/>
            </form>
            {searchingLocations && (
              <div className="location-status">Searching locations...</div>)}
            {locationResults.length > 0 && (
              <div className="location-dropdown"> {locationResults.map((place, index) => (
                <button type="button" className="location-option" key={`${place.latitude}-${place.longitude}-${index}`} onClick={() => loadWeather(place)}>
                  <span className="location-option-name"> {place.name} </span>
                  <span className="location-option-details"> {[place.admin1, place.country].filter(Boolean).join(", ")}</span>
                </button>))}
              </div>)} </div>
        </div>
      </section>
      {error && <div className="notice error">{error}</div>}
      {weather && <>
        <div className="section-heading"><div><h2>Weather right now</h2><p>{weather.location.admin1 ? weather.location.admin1 + ", " : ""}{weather.location.country}</p></div><span className="muted">Local time: {weather.current.time.replace("T", " ")}</span></div>
        <div className="grid">
          <section className="card">
            <div className="weather-card">
              <div><div className="weather-place">{weather.location.name}</div><div className="temperature">{Math.round(weather.current.temperature_2m)}°F</div><div className="muted">{description}</div></div>
              <div className="weather-icon">{icon}</div>
            </div>
            <div className="metrics">
              <div className="metric"><span className="muted">Feels like</span><strong>{Math.round(weather.current.apparent_temperature)}°</strong></div>
              <div className="metric"><span className="muted">Humidity</span><strong>{weather.current.relative_humidity_2m}%</strong></div>
              <div className="metric"><span className="muted">Wind</span><strong>{Math.round(weather.current.wind_speed_10m)} mph</strong></div>
            </div>
          </section>
          <section className="card" style={{gridColumn: "span 2"}}>
            <div className="section-heading" style={{marginTop: 0}}><div><h2>Today's activity ideas</h2><p>Suggestions based on current conditions</p></div></div>
            <div className="activity-grid">
              {recommendations.activities.slice(0,3).map((item) => <ActivityCard key={item[1]} item={item} isSaved={isFavorite(item[1])} onSave={() => toggleFavorite(item[1], "Activity")} />)}
            </div>
          </section>
        </div>
        <div className="section-heading"><div><h2>Five-day forecast</h2><p>Plan ahead for the days coming up</p></div></div>
        <section className="card">
          <div className="forecast">
            {weather.daily.time.map((day, i) => {
              const [desc, emoji] = weatherDescription(weather.daily.weather_code[i]);
              return <div className="forecast-day" key={day}>
                <strong>{new Date(day + "T12:00:00").toLocaleDateString(undefined, {weekday:"short"})}</strong>
                <div className="weather-icon">{emoji}</div><small>{desc}</small>
                <p><strong>{Math.round(weather.daily.temperature_2m_max[i])}°</strong> / {Math.round(weather.daily.temperature_2m_min[i])}°</p>
                <small>Rain: {weather.daily.precipitation_probability_max[i] ?? 0}%</small>
              </div>;
            })}
          </div>
          <div className="chart-wrap"><canvas ref={chartRef}></canvas></div>
        </section>
        <div className="section-heading"><div><h2>What to wear</h2><p>A quick clothing suggestion for today's conditions</p></div></div>
        <div className="clothing"><div className="clothing-icon">🧥</div><div><h3>Dress for the weather</h3><p>{recommendations.clothing}</p></div></div>
      </>}
    </>;
  }

  function activitiesPage() {
    return <>
      <div className="eyebrow" style={{color:"#64836f"}}>Weather-based ideas</div>
      <h1 className="page-title">Activities for today</h1>
      <p className="prose">OutdoorIQ suggests activities using the current temperature, precipitation, and wind. Recommendations are general ideas; always check local conditions and safety advisories before heading out.</p>
      {weather && <><div className="section-heading"><div><h2>{weather.location.name}: {description}, {Math.round(weather.current.temperature_2m)}°F</h2><p>Here are some ideas based on the current weather.</p></div></div>
        <div className="activity-grid">{recommendations.activities.map((item) => <ActivityCard key={item[1]} item={item} isSaved={isFavorite(item[1])} onSave={() => toggleFavorite(item[1], "Activity")} />)}</div>
        <div className="clothing"><div className="clothing-icon">👕</div><div><h3>Clothing suggestion</h3><p>{recommendations.clothing}</p></div></div>
      </>}
      <div className="section-heading"><div><h2>Your saved favorites</h2><p>Activities and locations you want to remember</p></div></div>
      <div className="card favorite-list">
        {favorites.length === 0 ? <p className="muted">No favorites yet. Save an activity when Supabase is connected.</p> :
          favorites.map((fav) => <div className="favorite-item" key={fav.id}><div><strong>{fav.name}</strong><div className="muted">{fav.category} · {fav.location || "No location"}</div></div><span style={{color: "#2f7650", fontSize: 20}}>♥</span></div>)}
      </div>
    </>;
  }

  function aboutPage() {
    return <>
      <div className="eyebrow" style={{color:"#64836f"}}>About the project</div>
      <h1 className="page-title">Better weather. Better plans.</h1>
      <p className="prose">OutdoorIQ is a weather-based activity recommendation application. Instead of only displaying temperature, rain, and wind, it helps people think about what they could do with that information.</p>
      <div className="grid" style={{marginTop:26}}>
        <div className="card"><div className="activity-icon">🌦️</div><h3>What it does</h3><p className="prose">OutdoorIQ displays current weather and a five-day forecast, then offers activity and clothing suggestions based on the conditions.</p></div>
        <div className="card"><div className="activity-icon">🎯</div><h3>Our goal</h3><p className="prose">Make weather information easier to understand and more useful when planning everyday activities.</p></div>
        <div className="card"><div className="activity-icon">🌲</div><h3>Who it's for</h3><p className="prose">Walkers, runners, hikers, cyclists, families, friends, and anyone who enjoys spending time outdoors.</p></div>
      </div>
      <div className="section-heading"><div><h2>Where the information comes from</h2></div></div>
      <p className="prose">Weather information and city coordinates come from the Open-Meteo Geocoding and Forecast APIs. Favorite activities and locations are stored in Supabase when the database is configured.</p>
    </>;
  }

  return <>{navigation()}<main>
    {page === "home" ? homePage() : page === "activities" ? activitiesPage() : aboutPage()}
  </main><footer>OutdoorIQ · Weather-informed ideas for your day</footer></>;
}

function ActivityCard({ item, onSave, isSaved }) {
  return (
    <article className="card activity">
      <div className="activity-icon">{item[0]}</div>

      <div style={{flex: 1}}>
        <h3>{item[1]}</h3>
        <p>{item[2]}</p>
        <span className="tag">{item[3]}</span>

        <div style={{marginTop: 12}}>
          <button
            className={`favorite-btn ${isSaved ? "saved" : ""}`}
            onClick={onSave}
            aria-label={isSaved ? "Remove favorite" : "Save favorite"}
            aria-pressed={isSaved}
          >
            {isSaved ? "♥ Saved" : "♡ Save"}
          </button>
        </div>
      </div>
    </article>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
