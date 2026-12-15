/* =========================================================
   ALPINE ASCENTS — WEATHER + PEAK ATLAS
   Open-Meteo geocoding and forecast data, a seven-day outlook,
   browser geolocation, the home summit preview and the 3D globe.
========================================================= */
(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };

  var PEAKS = {
    everest: { name: 'Mount Everest', region: 'Nepal · Himalaya · 8,848.86 m', lat: 27.9881, lon: 86.9250 },
    k2: { name: 'K2', region: 'Pakistan / China · Karakoram · 8,611 m', lat: 35.8808, lon: 76.5158 },
    kangchenjunga: { name: 'Kangchenjunga', region: 'Nepal / India · Himalaya · 8,586 m', lat: 27.7025, lon: 88.1475 },
    lhotse: { name: 'Lhotse', region: 'Nepal / China · Himalaya · 8,516 m', lat: 27.9617, lon: 86.9331 },
    makalu: { name: 'Makalu', region: 'Nepal / China · Himalaya · 8,485 m', lat: 27.8897, lon: 87.0886 },
    nangaparbat: { name: 'Nanga Parbat', region: 'Pakistan · Himalaya · 8,126 m', lat: 35.2375, lon: 74.5892 },
    denali: { name: 'Denali', region: 'Alaska · United States · 6,190 m', lat: 63.0695, lon: -151.0074 },
    kilimanjaro: { name: 'Mount Kilimanjaro', region: 'Tanzania · Eastern Rift · 5,895 m', lat: -3.0674, lon: 37.3556 },
    matterhorn: { name: 'Matterhorn', region: 'Switzerland / Italy · Pennine Alps · 4,478 m', lat: 45.9763, lon: 7.6586 },
    montblanc: { name: 'Mont Blanc', region: 'France / Italy · Alps · 4,808.7 m', lat: 45.8326, lon: 6.8652 },
    aconcagua: { name: 'Aconcagua', region: 'Argentina · Andes · 6,961 m', lat: -32.6532, lon: -70.0109 }
  };

  var WEATHER_CODES = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
    56: 'Freezing drizzle', 57: 'Dense freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
    66: 'Freezing rain', 67: 'Heavy freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
    77: 'Snow grains', 80: 'Rain showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers',
    86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with heavy hail'
  };

  var WEATHER_ICONS = {
    0: 'bi-sun', 1: 'bi-cloud-sun', 2: 'bi-cloud-sun', 3: 'bi-cloud', 45: 'bi-cloud-fog', 48: 'bi-cloud-fog',
    51: 'bi-cloud-drizzle', 53: 'bi-cloud-drizzle', 55: 'bi-cloud-drizzle', 56: 'bi-cloud-drizzle', 57: 'bi-cloud-drizzle',
    61: 'bi-cloud-rain', 63: 'bi-cloud-rain', 65: 'bi-cloud-rain-heavy', 66: 'bi-cloud-rain-heavy', 67: 'bi-cloud-rain-heavy',
    71: 'bi-cloud-snow', 73: 'bi-cloud-snow', 75: 'bi-cloud-snow', 77: 'bi-cloud-snow', 80: 'bi-cloud-rain',
    81: 'bi-cloud-rain', 82: 'bi-cloud-rain-heavy', 85: 'bi-cloud-snow', 86: 'bi-cloud-snow',
    95: 'bi-cloud-lightning-rain', 96: 'bi-cloud-lightning-rain', 99: 'bi-cloud-lightning-rain'
  };

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function setIcon(id, code) {
    var el = document.getElementById(id);
    if (el) el.className = 'bi ' + (WEATHER_ICONS[code] || 'bi-cloud');
  }

  async function fetchForecast(lat, lon) {
    var url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,cloud_cover,wind_speed_10m,weather_code',
      hourly: 'temperature_2m,precipitation_probability,cloud_cover,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
      forecast_days: '7',
      timezone: 'auto',
      wind_speed_unit: 'kmh'
    }).toString();
    var response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Weather service returned ' + response.status);
    return response.json();
  }

  /* ---------------------------------------------------------
     Home page live summit preview
  --------------------------------------------------------- */
  var preview = document.getElementById('summitWeatherPreview');
  if (preview) {
    var previewKey = 'everest';
    var previewButtons = $$('.preview-peak', preview);
    var previewStatus = document.getElementById('previewStatus');

    function renderPreview(data, place) {
      var current = data.current || {};
      setText('previewPlaceName', place.name);
      setText('previewPlaceRegion', place.region);
      setText('previewTemp', Math.round(current.temperature_2m));
      setText('previewCondition', WEATHER_CODES[current.weather_code] || 'Conditions unavailable');
      setText('previewFeels', 'Feels like ' + Math.round(current.apparent_temperature) + '°C');
      setText('previewWind', Math.round(current.wind_speed_10m) + ' km/h');
      setText('previewHumidity', current.relative_humidity_2m + '%');
      setText('previewCloud', current.cloud_cover + '%');
      setIcon('previewIcon', current.weather_code);
      if (previewStatus) previewStatus.textContent = 'UPDATED ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    async function loadPreview(key) {
      var place = PEAKS[key] || PEAKS.everest;
      previewKey = key;
      previewButtons.forEach(function (button) {
        button.classList.toggle('active', button.dataset.place === key);
      });
      if (previewStatus) previewStatus.textContent = 'LOADING…';
      try {
        var data = await fetchForecast(place.lat, place.lon);
        renderPreview(data, place);
      } catch (error) {
        if (previewStatus) previewStatus.textContent = 'LIVE DATA UNAVAILABLE';
        setText('previewCondition', 'Preview unavailable');
      }
    }

    previewButtons.forEach(function (button) {
      button.addEventListener('click', function () { loadPreview(button.dataset.place); });
    });
    loadPreview(previewKey);
  }

  /* ---------------------------------------------------------
     Full weather dashboard
  --------------------------------------------------------- */
  var searchForm = document.getElementById('weatherSearchForm');
  var searchInput = document.getElementById('weatherSearchInput');
  var geoButton = document.getElementById('weatherGeoBtn');
  var statusEl = document.getElementById('weatherStatus');
  var chartData = null;

  function setWeatherStatus(message, isError) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', !!isError);
  }

  function drawChart(values, times) {
    var canvas = document.getElementById('weatherChart');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var ratio = window.devicePixelRatio || 1;
    var width = canvas.clientWidth || 620;
    var height = 190;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    var numbers = (values || []).slice(0, 24).map(function (value) { return Number(value); }).filter(Number.isFinite);
    if (!numbers.length) return;
    var min = Math.floor(Math.min.apply(null, numbers) - 2);
    var max = Math.ceil(Math.max.apply(null, numbers) + 2);
    var pad = { l: 30, r: 12, t: 18, b: 26 };

    function x(index) { return pad.l + index * (width - pad.l - pad.r) / Math.max(1, numbers.length - 1); }
    function y(value) { return pad.t + (max - value) * (height - pad.t - pad.b) / Math.max(1, max - min); }

    ctx.strokeStyle = 'rgba(255,255,255,.10)';
    ctx.lineWidth = 1;
    for (var g = 0; g < 4; g++) {
      var gy = pad.t + g * (height - pad.t - pad.b) / 3;
      ctx.beginPath();
      ctx.moveTo(pad.l, gy);
      ctx.lineTo(width - pad.r, gy);
      ctx.stroke();
    }

    ctx.beginPath();
    numbers.forEach(function (value, index) {
      if (index) ctx.lineTo(x(index), y(value)); else ctx.moveTo(x(index), y(value));
    });
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#4dd9f5';
    ctx.shadowColor = '#4dd9f5';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    var fill = ctx.createLinearGradient(0, pad.t, 0, height - pad.b);
    fill.addColorStop(0, 'rgba(77,217,245,.26)');
    fill.addColorStop(1, 'rgba(77,217,245,0)');
    ctx.lineTo(x(numbers.length - 1), height - pad.b);
    ctx.lineTo(x(0), height - pad.b);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.fillStyle = '#9fb6c3';
    ctx.font = '9px Montserrat, sans-serif';
    ctx.fillText(max + '°', 3, pad.t + 4);
    ctx.fillText(min + '°', 3, height - pad.b);

    if (times && times.length) {
      ctx.fillStyle = '#728c9a';
      ctx.font = '8px Montserrat, sans-serif';
      var first = new Date(times[0]);
      var last = new Date(times[Math.min(23, times.length - 1)]);
      if (!isNaN(first)) ctx.fillText(first.toLocaleTimeString([], { hour: 'numeric' }), pad.l, height - 7);
      if (!isNaN(last)) {
        var label = last.toLocaleTimeString([], { hour: 'numeric' });
        ctx.fillText(label, width - pad.r - ctx.measureText(label).width, height - 7);
      }
    }
  }

  function renderWeather(data, place) {
    var current = data.current || {};
    var hourly = data.hourly || {};
    var daily = data.daily || {};

    setText('weatherPlaceName', place.name);
    setText('weatherPlaceRegion', place.region || 'Current forecast location');
    setText('weatherTemperature', Number.isFinite(current.temperature_2m) ? Math.round(current.temperature_2m) : '--');
    setText('weatherCondition', WEATHER_CODES[current.weather_code] || 'Conditions unavailable');
    setText('weatherFeels', Number.isFinite(current.apparent_temperature) ? 'Feels like ' + Math.round(current.apparent_temperature) + '°C' : 'Feels like --°C');
    setText('weatherWind', Number.isFinite(current.wind_speed_10m) ? Math.round(current.wind_speed_10m) + ' km/h' : '-- km/h');
    setText('weatherHumidity', Number.isFinite(current.relative_humidity_2m) ? current.relative_humidity_2m + '%' : '--%');
    setText('weatherRain', Number.isFinite(current.precipitation) ? current.precipitation + ' mm' : '-- mm');
    setText('weatherCloud', Number.isFinite(current.cloud_cover) ? current.cloud_cover + '%' : '--%');
    setIcon('weatherIcon', current.weather_code);

    var hourlyWrap = document.getElementById('weatherHourly');
    if (hourlyWrap) {
      hourlyWrap.innerHTML = '';
      var now = new Date();
      var start = (hourly.time || []).findIndex(function (time) { return new Date(time) >= now; });
      if (start < 0) start = 0;
      for (var i = start; i < Math.min(start + 12, (hourly.time || []).length); i++) {
        var time = new Date(hourly.time[i]);
        var temp = hourly.temperature_2m ? hourly.temperature_2m[i] : null;
        var rain = hourly.precipitation_probability ? hourly.precipitation_probability[i] : null;
        var item = document.createElement('div');
        item.className = 'weather-hour';
        item.innerHTML = '<small>' + time.toLocaleTimeString([], { hour: 'numeric' }) + '</small>' +
          '<strong>' + (Number.isFinite(temp) ? Math.round(temp) + '°' : '--') + '</strong>' +
          '<small>' + (Number.isFinite(rain) ? rain + '% rain' : '—') + '</small>';
        hourlyWrap.appendChild(item);
      }
    }

    var dailyWrap = document.getElementById('weatherDaily');
    if (dailyWrap) {
      dailyWrap.innerHTML = '';
      (daily.time || []).slice(0, 7).forEach(function (day, index) {
        var date = new Date(day + 'T12:00:00');
        var code = daily.weather_code ? daily.weather_code[index] : 0;
        var card = document.createElement('div');
        card.className = 'weather-day-card';
        card.innerHTML = '<small>' + date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + '</small>' +
          '<i class="bi ' + (WEATHER_ICONS[code] || 'bi-cloud') + '" aria-hidden="true"></i>' +
          '<strong>' + Math.round(daily.temperature_2m_max ? daily.temperature_2m_max[index] : 0) + '° / ' + Math.round(daily.temperature_2m_min ? daily.temperature_2m_min[index] : 0) + '°</strong>' +
          '<span>' + (WEATHER_CODES[code] || 'Forecast') + '</span>';
        dailyWrap.appendChild(card);
      });
    }

    chartData = { values: hourly.temperature_2m || [], times: hourly.time || [] };
    drawChart(chartData.values, chartData.times);
    setWeatherStatus('Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Open-Meteo forecast · 7-day outlook');
  }

  async function loadPlace(place) {
    if (!place) return;
    setWeatherStatus('Loading forecast data…');
    try {
      $$('.weather-quick button').forEach(function (button) {
        button.classList.toggle('active', button.dataset.place === place.key);
      });
      var data = await fetchForecast(place.lat, place.lon);
      renderWeather(data, place);
    } catch (error) {
      setWeatherStatus('Weather data could not load. Check your internet connection and try again.', true);
      setText('weatherCondition', 'Data unavailable');
    }
  }

  async function searchLocation(query) {
    if (!query || !query.trim()) return;
    var term = query.trim();
    setWeatherStatus('Searching for “' + term + '”…');
    try {
      var url = new URL('https://geocoding-api.open-meteo.com/v1/search');
      url.search = new URLSearchParams({ name: term, count: '5', language: 'en', format: 'json' }).toString();
      var response = await fetch(url.toString());
      if (!response.ok) throw new Error('Search failed');
      var payload = await response.json();
      if (!payload.results || !payload.results.length) {
        setWeatherStatus('No location matched “' + term + '”. Try a city, village or mountain name.', true);
        return;
      }
      var result = payload.results[0];
      var detail = [result.admin1, result.country].filter(Boolean).join(' · ');
      var place = {
        key: 'search',
        name: result.name,
        region: detail + (result.elevation ? ' · ' + Math.round(result.elevation) + ' m' : ''),
        lat: result.latitude,
        lon: result.longitude
      };
      await loadPlace(place);
      if (searchInput) searchInput.value = result.name;
    } catch (error) {
      setWeatherStatus('Location search is unavailable right now. Please try a peak shortcut instead.', true);
    }
  }

  if (searchForm) {
    searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      searchLocation(searchInput ? searchInput.value : '');
    });
  }

  $$('.weather-quick button[data-place]').forEach(function (button) {
    button.addEventListener('click', function () {
      var place = PEAKS[button.dataset.place];
      if (place) loadPlace({ key: button.dataset.place, name: place.name, region: place.region, lat: place.lat, lon: place.lon });
    });
  });

  if (geoButton) {
    geoButton.addEventListener('click', function () {
      if (!navigator.geolocation) {
        setWeatherStatus('Geolocation is not supported by this browser.', true);
        return;
      }
      setWeatherStatus('Requesting your location…');
      navigator.geolocation.getCurrentPosition(async function (position) {
        var lat = position.coords.latitude;
        var lon = position.coords.longitude;
        try {
          await loadPlace({
            key: 'geo',
            name: 'My location',
            region: 'Browser location · ' + lat.toFixed(2) + ', ' + lon.toFixed(2),
            lat: lat,
            lon: lon
          });
        } catch (error) {
          setWeatherStatus('Location found, but the forecast could not load.', true);
        }
      }, function (error) {
        setWeatherStatus(error.code === 1
          ? 'Location permission was not granted. Search for a peak or city instead.'
          : 'Your location could not be determined. Search for a location instead.', true);
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    });
  }

  var dashboard = document.getElementById('weatherDashboard');
  if (dashboard) {
    var defaultPlace = PEAKS.everest;
    loadPlace({ key: 'everest', name: defaultPlace.name, region: defaultPlace.region, lat: defaultPlace.lat, lon: defaultPlace.lon });
  }

  var resizeTimer;
  window.addEventListener('resize', function () {
    if (!chartData) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { drawChart(chartData.values, chartData.times); }, 180);
  });

  /* ---------------------------------------------------------
     Interactive 3D peak atlas
  --------------------------------------------------------- */
  var mountainData = [
    { name: 'Mount Everest', height: '8,848.86', range: 'Himalaya', region: 'NEPAL / CHINA · ASIA', country: 'Nepal / China', lat: 27.9881, lng: 86.9250, description: "Earth's highest mountain above mean sea level, located in the Mahalangur Himalaya on the Nepal–China border." },
    { name: 'K2', height: '8,611', range: 'Karakoram', region: 'PAKISTAN / CHINA · ASIA', country: 'Pakistan / China', lat: 35.8808, lng: 76.5158, description: "The world's second-highest mountain, part of the Karakoram range near the Pakistan–China border." },
    { name: 'Kangchenjunga', height: '8,586', range: 'Himalaya', region: 'NEPAL / INDIA · ASIA', country: 'Nepal / India', lat: 27.7025, lng: 88.1475, description: 'The third-highest mountain in the world, located on the border between Nepal and the Indian state of Sikkim.' },
    { name: 'Nanga Parbat', height: '8,126', range: 'Himalaya', region: 'PAKISTAN · ASIA', country: 'Pakistan', lat: 35.2375, lng: 74.5892, description: 'A dramatic peak in the western Himalaya, known for its immense vertical relief and demanding routes.' },
    { name: 'Denali', height: '6,190', range: 'Alaska Range', region: 'ALASKA · UNITED STATES', country: 'United States', lat: 63.0695, lng: -151.0074, description: 'The highest mountain in North America, located in the Alaska Range within Denali National Park.' },
    { name: 'Matterhorn', height: '4,478', range: 'Pennine Alps', region: 'SWITZERLAND / ITALY · EUROPE', country: 'Switzerland / Italy', lat: 45.9763, lng: 7.6586, description: 'An iconic pyramid-shaped peak in the Pennine Alps, on the border between Switzerland and Italy.' }
  ];

  function updateGlobePanel(mountain) {
    var values = {
      globeInfoName: mountain.name,
      globeInfoHeight: mountain.height,
      globeInfoDescription: mountain.description,
      globeInfoRegion: mountain.region,
      globeInfoRange: mountain.range,
      globeInfoCountry: mountain.country
    };
    Object.keys(values).forEach(function (id) { setText(id, values[id]); });
  }

  var globeHost = document.getElementById('mountainGlobe');
  if (globeHost) {
    updateGlobePanel(mountainData[0]);
    if (typeof window.Globe === 'function') {
      try {
        var globe = window.Globe()(globeHost)
          .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
          .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
          .backgroundColor('rgba(0,0,0,0)')
          .showAtmosphere(true)
          .atmosphereColor('#4dd9f5')
          .atmosphereAltitude(0.18)
          .pointsData(mountainData)
          .pointLat(function (d) { return d.lat; })
          .pointLng(function (d) { return d.lng; })
          .pointColor(function () { return '#ffb36b'; })
          .pointAltitude(0.025)
          .pointRadius(0.42)
          .pointResolution(12)
          .pointsMerge(false)
          .onPointClick(function (point) { updateGlobePanel(point); })
          .pointLabel(function (d) {
            return '<div style="background:#071725;border:1px solid #4dd9f5;padding:8px 10px;border-radius:8px;color:white;font:12px Montserrat,sans-serif"><strong>' + d.name + '</strong><br><span style="color:#4dd9f5">' + d.height + ' m</span></div>';
          });
        globe.controls().autoRotate = true;
        globe.controls().autoRotateSpeed = 0.42;
        globe.controls().enableDamping = true;
        globe.controls().minDistance = 150;
        globe.controls().maxDistance = 450;
        var resizeGlobe = function () {
          var width = globeHost.clientWidth;
          globe.width(width);
          globe.height(Math.max(330, globeHost.clientHeight));
        };
        resizeGlobe();
        window.addEventListener('resize', resizeGlobe);
      } catch (error) {
        globeHost.innerHTML = '<div class="h-100 d-flex align-items-center justify-content-center text-center p-4 text-white-50 small">The 3D globe could not initialize. Check your internet connection and reload this page.</div>';
      }
    } else {
      globeHost.innerHTML = '<div class="h-100 d-flex align-items-center justify-content-center text-center p-4 text-white-50 small">3D globe library is unavailable. Connect to the internet and reload the page.</div>';
    }
  }
})();
