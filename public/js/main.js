/* =========================================================
   ALPINE ASCENTS — SHARED SITE ENGINE
   Handles the cinematic shell, reveals, counters, generic
   tabs/checklists, the country explorer, story mode and the
   educational mountain assistant.
========================================================= */
(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isPagesFolder = /\/pages\//i.test(window.location.pathname);
  var placeholder = (isPagesFolder ? '../' : '') + 'assets/images/mountain-placeholder.svg';

  document.body.classList.add('page-enter');

  /* ---------------------------------------------------------
     Hero title reveal
     The .split-word / .split-char styles are defined in style.css;
     build the matching markup so the entrance animation actually runs.
  --------------------------------------------------------- */
  function splitHeroLine(line) {
    var walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    var delay = 0;
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      if (!text || !text.trim()) return;
      var fragment = document.createDocumentFragment();
      text.split(/(\s+)/).forEach(function (token) {
        if (!token) return;
        if (/^\s+$/.test(token)) {
          fragment.appendChild(document.createTextNode(token));
          return;
        }
        var word = document.createElement('span');
        word.className = 'split-word';
        for (var i = 0; i < token.length; i++) {
          var char = document.createElement('span');
          char.className = 'split-char';
          char.textContent = token.charAt(i);
          char.style.transitionDelay = (delay++ * 0.018).toFixed(3) + 's';
          word.appendChild(char);
        }
        fragment.appendChild(word);
      });
      node.parentNode.replaceChild(fragment, node);
    });
  }
  $$('.split-line').forEach(splitHeroLine);

  /* ---------------------------------------------------------
     Preloader + hero entrance
  --------------------------------------------------------- */
  function finishPreloader() {
    var preloader = document.getElementById('preloader');
    var percentEl = document.getElementById('loaderPercent');
    var barFill = document.getElementById('loaderBarFill');
    var hero = document.getElementById('home');
    if (!preloader || preloader.dataset.done) return;
    preloader.dataset.done = '1';

    var progress = 0;
    var timer = window.setInterval(function () {
      progress += Math.floor(Math.random() * 11) + 7;
      if (progress >= 100) {
        progress = 100;
        window.clearInterval(timer);
        if (percentEl) percentEl.textContent = '100%';
        if (barFill) barFill.style.width = '100%';
        window.setTimeout(function () {
          preloader.classList.add('hide');
          if (hero) hero.classList.add('hero-ready');
        }, 220);
      } else {
        if (percentEl) percentEl.textContent = progress + '%';
        if (barFill) barFill.style.width = progress + '%';
      }
    }, 42);
  }

  if (document.readyState === 'complete') {
    finishPreloader();
  } else {
    window.addEventListener('load', finishPreloader, { once: true });
    window.setTimeout(finishPreloader, 2800);
  }

  /* ---------------------------------------------------------
     Cursor, magnetic buttons and tilt cards
  --------------------------------------------------------- */
  var finePointer = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var cursorGlow = document.getElementById('cursorGlow');

  if (cursorGlow && finePointer && !reduceMotion) {
    window.addEventListener('mousemove', function (event) {
      cursorGlow.style.left = event.clientX + 'px';
      cursorGlow.style.top = event.clientY + 'px';
    }, { passive: true });

    $$('.magnetic-item').forEach(function (item) {
      item.addEventListener('mousemove', function (event) {
        var rect = item.getBoundingClientRect();
        var x = event.clientX - rect.left - rect.width / 2;
        var y = event.clientY - rect.top - rect.height / 2;
        item.style.transform = 'translate(' + (x * 0.22) + 'px,' + (y * 0.22) + 'px)';
      });
      item.addEventListener('mouseleave', function () {
        item.style.transform = '';
      });
    });

    $$('.tilt-card').forEach(function (card) {
      card.addEventListener('mousemove', function (event) {
        var rect = card.getBoundingClientRect();
        var x = event.clientX - rect.left;
        var y = event.clientY - rect.top;
        card.style.setProperty('--mouse-x', x + 'px');
        card.style.setProperty('--mouse-y', y + 'px');
        var rotateX = ((y - rect.height / 2) / (rect.height / 2 || 1)) * -5;
        var rotateY = ((x - rect.width / 2) / (rect.width / 2 || 1)) * 5;
        card.style.transform = 'perspective(950px) rotateX(' + rotateX.toFixed(2) + 'deg) rotateY(' + rotateY.toFixed(2) + 'deg) translateY(-5px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  } else if (cursorGlow) {
    cursorGlow.style.display = 'none';
  }

  /* ---------------------------------------------------------
     Hero constellation particles
  --------------------------------------------------------- */
  var particleCanvas = document.getElementById('particles');
  if (particleCanvas && particleCanvas.getContext) {
    var ctx = particleCanvas.getContext('2d');
    var particles = [];
    var pointer = { x: null, y: null, radius: 135 };
    var particleCount = window.innerWidth < 768 ? 34 : 66;

    function sizeCanvas() {
      var hero = document.getElementById('home');
      particleCanvas.width = particleCanvas.offsetWidth || (hero ? hero.offsetWidth : window.innerWidth);
      particleCanvas.height = particleCanvas.offsetHeight || (hero ? hero.offsetHeight : window.innerHeight);
    }
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    for (var i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * particleCanvas.width,
        y: Math.random() * particleCanvas.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(Math.random() * 0.4 + 0.15),
        size: Math.random() * 2.1 + 0.8,
        alpha: Math.random() * 0.5 + 0.25
      });
    }

    var heroElement = document.getElementById('home');
    if (heroElement) {
      heroElement.addEventListener('mousemove', function (event) {
        var rect = particleCanvas.getBoundingClientRect();
        pointer.x = event.clientX - rect.left;
        pointer.y = event.clientY - rect.top;
      }, { passive: true });
      heroElement.addEventListener('mouseleave', function () {
        pointer.x = null;
        pointer.y = null;
      });
    }

    (function animateParticles() {
      ctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
      for (var p = 0; p < particles.length; p++) {
        var dot = particles[p];
        dot.x += dot.vx;
        dot.y += dot.vy;
        if (dot.y < 0) { dot.y = particleCanvas.height; dot.x = Math.random() * particleCanvas.width; }
        if (dot.x < 0) dot.x = particleCanvas.width;
        if (dot.x > particleCanvas.width) dot.x = 0;
        if (pointer.x !== null && pointer.y !== null) {
          var dx = dot.x - pointer.x;
          var dy = dot.y - pointer.y;
          var distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < pointer.radius && distance > 0) {
            var force = (pointer.radius - distance) / pointer.radius;
            dot.x += (dx / distance) * force * 2.1;
            dot.y += (dy / distance) * force * 2.1;
          }
        }
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.size, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(77,217,245,' + dot.alpha + ')';
        ctx.fill();
        for (var j = p + 1; j < particles.length; j++) {
          var other = particles[j];
          var ox = dot.x - other.x;
          var oy = dot.y - other.y;
          var od = Math.sqrt(ox * ox + oy * oy);
          if (od < 112) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(77,217,245,' + (0.13 * (1 - od / 112)) + ')';
            ctx.lineWidth = 0.7;
            ctx.moveTo(dot.x, dot.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
        }
      }
      window.requestAnimationFrame(animateParticles);
    })();
  }

  /* ---------------------------------------------------------
     Scroll chrome: progress, navbar, back-to-top, timeline
  --------------------------------------------------------- */
  var navbar = document.getElementById('navbar');
  var backTop = document.getElementById('backTop');
  var scrollProgress = document.getElementById('scrollProgress');
  var historyTimeline = document.getElementById('historyTimeline');
  var timelineFill = document.getElementById('timelineFill');
  var timelineItems = $$('.timeline-item');

  function onScroll() {
    var scrollY = window.scrollY || window.pageYOffset;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    var scrollPct = docHeight > 0 ? (scrollY / docHeight) * 100 : 0;
    if (scrollProgress) scrollProgress.style.width = scrollPct + '%';
    if (navbar) navbar.classList.toggle('scrolled', scrollY > 70);
    if (backTop) backTop.classList.toggle('show', scrollY > 420);

    if (historyTimeline && timelineFill) {
      var rect = historyTimeline.getBoundingClientRect();
      var trigger = window.innerHeight * 0.68;
      var progressPx = trigger - rect.top;
      var clamped = Math.max(0, Math.min(rect.height, progressPx));
      timelineFill.style.height = (clamped / rect.height) * 100 + '%';
      timelineItems.forEach(function (item) {
        item.classList.toggle('active-node', item.getBoundingClientRect().top < trigger);
      });
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (backTop) {
    backTop.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------------------------------------------------------
     Reveal observer + counters + elevation bars
  --------------------------------------------------------- */
  if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('show', 'history-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -35px 0px' });

    $$('.reveal,.reveal-left,.reveal-right,.history-card,.timeline-item').forEach(function (el) {
      revealObserver.observe(el);
    });

    var barObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        $$('.elevation-bar-fill,.aa-bar-fill,[data-bar-width]', entry.target).forEach(function (bar, index) {
          window.setTimeout(function () {
            bar.style.width = bar.dataset.width || bar.dataset.barWidth || '100%';
          }, index * 120);
        });
        barObserver.unobserve(entry.target);
      });
    }, { threshold: 0.2 });
    $$('.elevation-panel,.aa-record-bars,[data-bar-group]').forEach(function (group) {
      barObserver.observe(group);
    });
  } else {
    document.documentElement.classList.add('no-io');
    $$('.reveal,.reveal-left,.reveal-right,.history-card').forEach(function (el) {
      el.classList.add('show', 'history-visible');
    });
    $$('.elevation-bar-fill,.aa-bar-fill').forEach(function (bar) {
      bar.style.width = bar.dataset.width || '100%';
    });
  }

  var counters = $$('.counter');
  if (counters.length && 'IntersectionObserver' in window) {
    var counterObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var counter = entry.target;
        var target = Number(counter.dataset.target || 0);
        var suffix = counter.dataset.suffix || '';
        var current = 0;
        var duration = 1600;
        var step = target / (duration / 16);
        (function update() {
          current += step;
          if (current < target) {
            counter.textContent = Math.ceil(current).toLocaleString() + suffix;
            window.requestAnimationFrame(update);
          } else {
            counter.textContent = target.toLocaleString() + suffix;
          }
        })();
        counterObserver.unobserve(counter);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (counter) { counterObserver.observe(counter); });
  }

  /* ---------------------------------------------------------
     Live clock / ticker / footer year
  --------------------------------------------------------- */
  var portalClock = document.getElementById('portalClock');
  function tickClock() {
    if (!portalClock) return;
    portalClock.textContent = new Date().toLocaleString(undefined, {
      weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }
  tickClock();
  window.setInterval(tickClock, 1000);

  function updateTicker() {
    var now = new Date();
    var date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    var time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    var text = 'DATE: ' + date + ' · TIME: ' + time + ' · ALPINE ASCENTS';
    ['tickerText', 'tickerText2'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }
  updateTicker();
  window.setInterval(updateTicker, 1000);

  $$('.current-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------------------------------------------------------
     Hero video controls and parallax
  --------------------------------------------------------- */
  var heroVideo = document.getElementById('heroBgVideo');
  var videoToggleBtn = document.getElementById('videoToggleBtn');
  var videoToggleIcon = document.getElementById('videoToggleIcon');
  var videoToggleText = document.getElementById('videoToggleText');

  if (heroVideo) {
    ['loadeddata', 'canplay', 'playing'].forEach(function (eventName) {
      heroVideo.addEventListener(eventName, function () { heroVideo.classList.add('video-loaded'); });
    });
    if (heroVideo.readyState >= 2) heroVideo.classList.add('video-loaded');
    /* Respect reduced-motion and data-saver preferences: show the poster instead of streaming video. */
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    if (reduceMotion || saveData) {
      heroVideo.removeAttribute('autoplay');
      heroVideo.preload = 'none';
      heroVideo.pause();
      if (videoToggleIcon) videoToggleIcon.className = 'bi bi-play-circle';
      if (videoToggleText) videoToggleText.textContent = 'AMBIENT VIDEO: PAUSED';
    } else {
      var playAttempt = heroVideo.play();
      if (playAttempt && playAttempt.catch) {
        playAttempt.catch(function () {
          heroVideo.muted = true;
          var retry = heroVideo.play();
          if (retry && retry.catch) retry.catch(function () {});
        });
      }
    }
    if (videoToggleBtn) {
      videoToggleBtn.addEventListener('click', function () {
        if (heroVideo.paused) {
          heroVideo.play().catch(function () {});
          if (videoToggleIcon) videoToggleIcon.className = 'bi bi-pause-circle';
          if (videoToggleText) videoToggleText.textContent = 'AMBIENT VIDEO: ON';
        } else {
          heroVideo.pause();
          if (videoToggleIcon) videoToggleIcon.className = 'bi bi-play-circle';
          if (videoToggleText) videoToggleText.textContent = 'AMBIENT VIDEO: PAUSED';
        }
      });
    }
    window.addEventListener('scroll', function () {
      if (window.innerWidth > 768 && !reduceMotion) {
        heroVideo.style.transform = 'translateY(' + (window.scrollY * 0.16) + 'px) scale(1.12)';
      }
    }, { passive: true });
  }

  /* ---------------------------------------------------------
     Mobile navigation collapse
  --------------------------------------------------------- */
  $$('#mainNav .nav-link').forEach(function (link) {
    link.addEventListener('click', function () {
      var nav = document.getElementById('mainNav');
      if (!nav || !nav.classList.contains('show')) return;
      if (window.bootstrap && window.bootstrap.Collapse) {
        var instance = window.bootstrap.Collapse.getOrCreateInstance(nav);
        instance.hide();
      } else {
        nav.classList.remove('show');
      }
    });
  });

  /* ---------------------------------------------------------
     Generic tabs — used by the climbing guide
  --------------------------------------------------------- */
  $$('[data-aa-tabs]').forEach(function (group) {
    var buttons = $$('[data-aa-tab]', group);
    var panels = $$('.aa-tab-panel', group);
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        var key = button.dataset.aaTab;
        buttons.forEach(function (item) {
          var on = item === button;
          item.classList.toggle('active', on);
          item.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        panels.forEach(function (panel) {
          panel.classList.toggle('active', panel.dataset.aaPanel === key);
        });
      });
    });
  });

  /* ---------------------------------------------------------
     Generic interactive checklists with optional persistence
  --------------------------------------------------------- */
  $$('.js-checklist').forEach(function (checklist) {
    var key = checklist.dataset.storeKey;
    var inputs = $$('input[type="checkbox"]', checklist);
    var scope = checklist.closest('.js-checklist-scope') || checklist.parentElement;
    var progress = $('[data-checklist-progress]', scope);
    var readout = $('[data-checklist-count]', scope);
    var reset = $('[data-checklist-reset]', scope);

    function store() {
      if (!key) return;
      try {
        localStorage.setItem(key, JSON.stringify(inputs.map(function (input) { return input.checked; })));
      } catch (error) { /* storage may be disabled */ }
    }

    function update() {
      var done = inputs.filter(function (input) { return input.checked; }).length;
      var pct = inputs.length ? Math.round((done / inputs.length) * 100) : 0;
      if (progress) progress.style.width = pct + '%';
      if (readout) readout.textContent = done + ' / ' + inputs.length;
      store();
    }

    if (key) {
      try {
        var saved = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(saved)) {
          inputs.forEach(function (input, index) {
            if (saved[index]) input.checked = true;
          });
        }
      } catch (error) { /* ignore malformed storage */ }
    }

    inputs.forEach(function (input) { input.addEventListener('change', update); });
    if (reset) {
      reset.addEventListener('click', function () {
        inputs.forEach(function (input) { input.checked = false; });
        update();
      });
    }
    update();
  });

  /* ---------------------------------------------------------
     Image fallbacks
  --------------------------------------------------------- */
  $$('img').forEach(function (img) {
    if (!img.dataset.noFallback && img.id !== 'heroBgVideo') {
      img.addEventListener('error', function handleImageError() {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        img.src = placeholder;
      });
    }
    if (!img.closest('.hero') && img.id !== 'galleryPreview' && !img.hasAttribute('loading')) {
      img.loading = 'lazy';
    }
  });

  /* ---------------------------------------------------------
     Cinematic story mode
  --------------------------------------------------------- */
  var storyStages = $$('.story-stage');
  if (storyStages.length && 'IntersectionObserver' in window) {
    var storyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        storyStages.forEach(function (stage) { stage.classList.toggle('active', stage === entry.target); });
        var progress = $('.story-progress span', entry.target);
        if (progress) progress.style.width = '100%';
      });
    }, { threshold: 0.4 });
    storyStages.forEach(function (stage) { storyObserver.observe(stage); });
  }

  /* ---------------------------------------------------------
     Interactive country / mountain explorer
  --------------------------------------------------------- */
  var countries = {
    nepal: {
      continent: 'ASIA · HIMALAYAN REGION', name: 'Nepal',
      history: 'Nepal is home to a large section of the Himalayan range. Its mountain geography has shaped local communities, cultural traditions and the history of high-altitude exploration.',
      mountains: ['Mount Everest', 'Lhotse', 'Annapurna'], peak: 'Mount Everest', range: 'Himalaya',
      note: 'Home to the world’s highest mountain above sea level.'
    },
    pakistan: {
      continent: 'ASIA · KARAKORAM & HIMALAYA', name: 'Pakistan',
      history: 'Northern Pakistan contains the Karakoram, western Himalaya and Hindu Kush ranges. The region is known for dramatic glaciated peaks and a rich tradition of mountain communities.',
      mountains: ['K2', 'Nanga Parbat', 'Broad Peak'], peak: 'K2', range: 'Karakoram',
      note: 'K2 is the second-highest mountain in the world.'
    },
    switzerland: {
      continent: 'EUROPE · THE ALPS', name: 'Switzerland',
      history: 'The Swiss Alps are central to the country’s geography and cultural identity. Alpine valleys, glaciers and historic mountain villages have influenced travel, science and the history of European alpinism.',
      mountains: ['Matterhorn', 'Dufourspitze', 'Jungfrau'], peak: 'Dufourspitze', range: 'Alps',
      note: 'The Alps extend across several European countries.'
    },
    usa: {
      continent: 'NORTH AMERICA · ALASKA & ROCKIES', name: 'United States',
      history: 'The United States contains several major mountain systems, including the Alaska Range, Rocky Mountains and Sierra Nevada. These regions include protected wilderness areas and important geological landscapes.',
      mountains: ['Denali', 'Mount Whitney', 'Mount Rainier'], peak: 'Denali', range: 'Alaska Range',
      note: 'Denali is the highest mountain in North America.'
    },
    tanzania: {
      continent: 'AFRICA · EAST AFRICAN HIGHLANDS', name: 'Tanzania',
      history: 'Tanzania’s mountain landscapes include volcanic highlands and the East African Rift region. Mount Kilimanjaro is a major natural landmark and an important part of the country’s heritage.',
      mountains: ['Kilimanjaro', 'Mount Meru', 'Ol Doinyo Lengai'], peak: 'Kilimanjaro', range: 'Eastern Rift',
      note: 'Kilimanjaro is the highest mountain in Africa.'
    },
    argentina: {
      continent: 'SOUTH AMERICA · THE ANDES', name: 'Argentina',
      history: 'The Andes form a dramatic natural boundary along western Argentina. The region contains high volcanic and non-volcanic peaks, including Aconcagua, the highest mountain outside Asia.',
      mountains: ['Aconcagua', 'Monte Pissis', 'Cerro Bonete'], peak: 'Aconcagua', range: 'Andes',
      note: 'Aconcagua is the highest mountain in the Americas.'
    }
  };

  var explorerGrid = document.getElementById('explorerCountryGrid');
  function selectCountry(key) {
    var country = countries[key];
    if (!country) return;
    if (explorerGrid) {
      $$('[data-country]', explorerGrid).forEach(function (button) {
        button.classList.toggle('active', button.dataset.country === key);
      });
    }
    var values = {
      explorerContinent: country.continent,
      explorerCountryName: country.name,
      explorerHistory: country.history,
      explorerPeak: country.peak,
      explorerRange: country.range,
      explorerNote: country.note
    };
    Object.keys(values).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = values[id];
    });
    var tags = document.getElementById('explorerMountains');
    if (tags) {
      tags.innerHTML = '';
      country.mountains.forEach(function (name) {
        var chip = document.createElement('span');
        chip.className = 'feature-chip';
        chip.textContent = name;
        tags.appendChild(chip);
      });
    }
  }
  if (explorerGrid) {
    $$('[data-country]', explorerGrid).forEach(function (button) {
      button.addEventListener('click', function () { selectCountry(button.dataset.country); });
    });
  }

  /* The mountain assistant lives in js/assistant.js so the contact panel
     and the floating homepage widget share one engine and one API hook. */

  /* Add a subtle year stamp to the console for maintainers. */
  if (window.console && console.info) {
    console.info('%cALPINE ASCENTS', 'color:#4dd9f5;font-weight:900;letter-spacing:2px', 'multi-page experience ready');
  }
})();
