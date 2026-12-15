/* =========================================================
   ALPINE ASCENTS — MOUNTAIN NEWS DESK
   Topic-filtered Google News RSS headlines (via /api/news)
   with a graceful editorial fallback when the feed is unavailable.
========================================================= */
(function () {
  'use strict';

  var grid = document.getElementById('newsGrid');
  var statusEl = document.getElementById('newsStatus');
  var refreshBtn = document.getElementById('newsRefresh');
  var filters = Array.prototype.slice.call(document.querySelectorAll('.news-filter[data-topic]'));

  if (!grid) return;

  var TOPICS = {
    all: {
      label: 'All stories',
      query: 'mountaineering OR "mountain expedition" OR "alpine climbing"',
      icon: 'bi-globe-americas'
    },
    expeditions: {
      label: 'Climbing & expeditions',
      query: '"mountaineering expedition" OR "alpine ascent" OR "climbing expedition"',
      icon: 'bi-flag'
    },
    conservation: {
      label: 'Conservation',
      query: '"mountain conservation" OR "glacier retreat" OR "alpine environment"',
      icon: 'bi-tree'
    },
    karakoram: {
      label: 'Pakistan & Karakoram',
      query: 'Karakoram OR "K2 mountain" OR "Pakistan mountaineering"',
      icon: 'bi-geo-alt'
    }
  };

  var activeTopic = 'all';
  var cache = {};
  var requestToken = 0;

  var FALLBACK = [
    {
      topic: 'expeditions',
      title: 'Reading the Himalaya: how expedition seasons shape a summit push',
      description: 'A field-journal look at pre-monsoon and post-monsoon windows, acclimatisation rhythm and the patient work behind a Himalayan ascent.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.himalayanclub.org/',
      date: 'Field notes'
    },
    {
      topic: 'expeditions',
      title: 'The summit is only halfway: planning an unhurried descent',
      description: 'Most accidents happen on the way down. Good teams protect energy, weather margins and decision time before the summit is reached.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.thebmc.co.uk/',
      date: 'Safety briefing'
    },
    {
      topic: 'expeditions',
      title: 'First ascents that changed how we approach big mountains',
      description: 'From the Alps to the Karakoram, landmark ascents reshaped equipment, tactics and the ethical questions that surround high places.',
      source: 'Alpine Ascents Journal',
      url: 'https://publications.americanalpineclub.org/',
      date: 'History'
    },
    {
      topic: 'conservation',
      title: 'Why mountain glaciers are sensitive indicators of a warming world',
      description: 'Glaciers respond to long-term changes in temperature and snowfall. Their retreat affects water supplies, landscapes and mountain communities.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.usgs.gov/programs/climate-research-and-development-program/science/glaciers-and-climate-change',
      date: 'Explainer'
    },
    {
      topic: 'conservation',
      title: 'Leave no trace above the tree line',
      description: 'Packed-out waste, careful route choice and respect for wildlife keep fragile alpine environments intact for the next group.',
      source: 'Alpine Ascents Journal',
      url: 'https://lnt.org/',
      date: 'Conservation'
    },
    {
      topic: 'conservation',
      title: 'Snow, rock and ice: reading a mountain forecast with care',
      description: 'A forecast is a starting point, not a guarantee. Local terrain, wind loading and temperature inversions can change conditions quickly.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.meteoalarm.org/',
      date: 'Weather'
    },
    {
      topic: 'karakoram',
      title: 'The Karakoram: a landscape of immense glaciers and high peaks',
      description: 'The Karakoram holds some of the world’s most dramatic mountain terrain, including K2 and a dense concentration of very high summits.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.alpineclub.org.pk/',
      date: 'Regional guide'
    },
    {
      topic: 'karakoram',
      title: 'Mountain communities and the changing rhythm of Karakoram life',
      description: 'Local knowledge, seasonal migration and community stewardship are central to how people live among the high mountains of northern Pakistan.',
      source: 'Alpine Ascents Journal',
      url: 'https://www.himalayanclub.org/',
      date: 'Community'
    },
    {
      topic: 'karakoram',
      title: 'K2: why the world’s second-highest mountain remains a benchmark',
      description: 'Steep faces, unpredictable weather and technical terrain make K2 a defining objective in high-altitude mountaineering.',
      source: 'Alpine Ascents Journal',
      url: 'https://publications.americanalpineclub.org/',
      date: 'Peak profile'
    }
  ];

  function stripHtml(value) {
    var doc = document.createElement('div');
    doc.innerHTML = value || '';
    return (doc.textContent || doc.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function safeUrl(value) {
    try {
      var url = new URL(value, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (error) { /* invalid link */ }
    return '';
  }

  function setStatus(message, busy) {
    if (!statusEl) return;
    statusEl.innerHTML = '';
    var dot = document.createElement('span');
    dot.className = 'live-dot';
    var text = document.createElement('span');
    text.textContent = message;
    if (busy) {
      dot.style.background = 'var(--orange)';
      dot.style.boxShadow = '0 0 12px var(--orange)';
    }
    statusEl.appendChild(dot);
    statusEl.appendChild(text);
  }

  function renderLoading() {
    grid.innerHTML = '<div class="news-loading"><i class="bi bi-arrow-repeat" aria-hidden="true"></i>' +
      '<strong>Opening the mountain news wire</strong><br>Fetching recent headlines and checking sources.</div>';
  }

  function buildCard(item) {
    var topic = TOPICS[item.topic] || TOPICS.all;
    var card = document.createElement('article');
    card.className = 'news-card reveal show';
    card.dataset.topic = item.topic || 'expeditions';

    var top = document.createElement('div');
    top.className = 'news-card-top';

    var icon = document.createElement('span');
    icon.className = 'aa-icon';
    icon.innerHTML = '<i class="bi ' + topic.icon + '" aria-hidden="true"></i>';

    var source = document.createElement('span');
    source.className = 'news-source';
    source.textContent = item.source || 'Mountain news';

    top.appendChild(icon);
    top.appendChild(source);

    var title = document.createElement('h3');
    var link = document.createElement('a');
    link.textContent = item.title || 'Untitled mountain story';
    var href = safeUrl(item.url);
    link.href = href || '#';
    if (href) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.setAttribute('aria-disabled', 'true');
    }
    title.appendChild(link);

    var description = document.createElement('p');
    description.textContent = item.description || 'Open the story for the full report from the original publisher.';

    var footer = document.createElement('div');
    footer.className = 'news-card-footer';

    var meta = document.createElement('span');
    meta.textContent = (item.date || topic.label).toUpperCase();

    var read = document.createElement('a');
    read.textContent = 'READ STORY';
    read.href = href || '#';
    if (href) {
      read.target = '_blank';
      read.rel = 'noopener noreferrer';
    }
    read.innerHTML = 'READ STORY <i class="bi bi-arrow-up-right" aria-hidden="true"></i>';

    footer.appendChild(meta);
    footer.appendChild(read);

    card.appendChild(top);
    card.appendChild(title);
    card.appendChild(description);
    card.appendChild(footer);
    return card;
  }

  function renderItems(items, note) {
    grid.innerHTML = '';
    if (!items.length) {
      grid.innerHTML = '<div class="news-empty"><strong>No headlines found for this topic.</strong><br>Try another topic or refresh the wire.</div>';
      return;
    }
    var fragment = document.createDocumentFragment();
    items.slice(0, 9).forEach(function (item) { fragment.appendChild(buildCard(item)); });
    grid.appendChild(fragment);
    if (note) {
      var message = document.createElement('div');
      message.className = 'news-empty';
      message.style.gridColumn = '1 / -1';
      message.style.padding = '22px';
      message.innerHTML = '<i class="bi bi-info-circle me-2" style="color:var(--blue)"></i>' + note;
      grid.appendChild(message);
    }
  }

  function formatDate(iso) {
    var date = iso ? new Date(iso) : null;
    return date && !isNaN(date) ? date.toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Recent';
  }

  /* Headlines come from our own /api/news endpoint (Google News RSS fetched
     server-side), so there is no dependency on public CORS proxies. */
  async function fetchTopic(topicKey) {
    var controller = new AbortController();
    var timer = window.setTimeout(function () { controller.abort(); }, 12000);
    try {
      var response = await fetch('/api/news?topic=' + encodeURIComponent(topicKey), {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      if (!response.ok) return null;
      var payload = await response.json();
      var items = (payload.items || []).map(function (item) {
        return {
          topic: topicKey === 'all' ? 'expeditions' : topicKey,
          title: stripHtml(item.title),
          description: stripHtml(item.description) || 'Read the full report at the original publisher.',
          source: stripHtml(item.source) || 'Google News',
          url: item.url,
          date: formatDate(item.published)
        };
      }).filter(function (item) { return item.title && safeUrl(item.url); });
      return items.length ? items : null;
    } catch (error) {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function load(topicKey) {
    activeTopic = topicKey;
    requestToken++;
    filters.forEach(function (button) {
      var on = button.dataset.topic === topicKey;
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    if (cache[topicKey]) {
      renderItems(cache[topicKey]);
      setStatus('Live mountain wire · ' + (TOPICS[topicKey] || TOPICS.all).label.toLowerCase() + ' · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return;
    }

    renderLoading();
    setStatus('Connecting to the live mountain wire…', true);

    var ticket = ++requestToken;
    var items = await fetchTopic(topicKey);
    if (ticket !== requestToken) return;   // a newer selection superseded this one
    if (items && items.length) {
      cache[topicKey] = items;
      renderItems(items);
      setStatus('Live mountain wire · ' + (TOPICS[topicKey] || TOPICS.all).label.toLowerCase() + ' · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return;
    }

    var fallback = FALLBACK.filter(function (item) {
      return topicKey === 'all' || item.topic === topicKey;
    });
    renderItems(fallback, 'Live headlines are unavailable right now, so the editorial desk is showing evergreen field notes. Refresh to try the wire again.');
    setStatus('Editorial fallback · live RSS unavailable', false);
  }

  filters.forEach(function (button) {
    button.addEventListener('click', function () { load(button.dataset.topic); });
  });

  if (refreshBtn) {
    refreshBtn.addEventListener('click', function () {
      cache = {};
      load(activeTopic);
    });
  }

  load('all');
})();
