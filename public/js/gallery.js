/* =========================================================
   ALPINE ASCENTS — GALLERY + FILM ROOM
   Preserves the advanced filterable masonry gallery, full-screen
   slideshow viewer and the cinematic Pexels film player.
========================================================= */
(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };
  var inPages = /\/pages\//i.test(window.location.pathname);
  var FALLBACK = (inPages ? '../' : '') + 'assets/images/mountain-placeholder.svg';

  /* =========================================================
     Filterable gallery + full-screen slideshow
  ========================================================= */
  var root = document.getElementById('gallery');
  var viewer = document.getElementById('agViewer');

  if (root && viewer) {
    var tiles = $$('.ag-tile', root);
    var grid = document.getElementById('agGrid');
    var countEl = document.getElementById('agCount');
    var filters = $$('.ag-filter', root);
    var indicator = $('.ag-filter-indicator', root);

    function moveIndicator() {
      var active = $('.ag-filter.active', root);
      if (!active || !indicator) return;
      indicator.style.width = active.offsetWidth + 'px';
      indicator.style.transform = 'translateX(' + active.offsetLeft + 'px)';
    }

    var switchTimer;
    filters.forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.classList.contains('active')) return;
        filters.forEach(function (item) {
          var on = item === button;
          item.classList.toggle('active', on);
          item.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        moveIndicator();
        var category = button.dataset.filter;
        grid.classList.add('is-switching');
        window.clearTimeout(switchTimer);
        switchTimer = window.setTimeout(function () {
          var shown = 0;
          tiles.forEach(function (tile) {
            var show = category === 'all' || tile.dataset.category === category;
            tile.hidden = !show;
            if (show) tile.style.setProperty('--d', (shown * 70) + 'ms');
            if (show) shown++;
          });
          grid.classList.toggle('is-filtered', category !== 'all');
          if (countEl) countEl.textContent = String(shown).padStart(2, '0');
          if (countEl) {
            countEl.classList.remove('bump');
            void countEl.offsetWidth;
            countEl.classList.add('bump');
          }
          grid.classList.remove('ag-enter');
          void grid.offsetWidth;
          grid.classList.add('ag-enter');
          grid.classList.remove('is-switching');
        }, 240);
      });
    });

    window.addEventListener('resize', moveIndicator);
    window.addEventListener('load', moveIndicator);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
    moveIndicator();

    var finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    tiles.forEach(function (tile) {
      var inner = $('.ag-tile-in', tile);
      var image = $('img', tile);
      if (image) {
        image.addEventListener('error', function () {
          if (!image.dataset.fallback) {
            image.dataset.fallback = '1';
            image.src = FALLBACK;
          }
        }, { once: true });
      }
      if (finePointer && !reduceMotion && inner) {
        tile.addEventListener('pointermove', function (event) {
          var rect = inner.getBoundingClientRect();
          var x = (event.clientX - rect.left) / rect.width;
          var y = (event.clientY - rect.top) / rect.height;
          inner.style.transform = 'rotateY(' + ((x - 0.5) * 7) + 'deg) rotateX(' + ((0.5 - y) * 7) + 'deg) translateY(-4px)';
          inner.style.setProperty('--mx', (x * 100) + '%');
          inner.style.setProperty('--my', (y * 100) + '%');
        });
        tile.addEventListener('pointerleave', function () { inner.style.transform = ''; });
      }
      tile.addEventListener('click', function () { openViewer(tile, false); });
      tile.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openViewer(tile, false);
        }
      });
    });

    var layers = $$('.ag-v-img', viewer);
    var zoom = document.getElementById('agVZoom');
    var bar = document.getElementById('agVBar');
    var thumbsEl = document.getElementById('agVThumbs');
    var caption = document.getElementById('agVCaption');
    var playBtn = document.getElementById('agVPlay');
    var speedBtn = document.getElementById('agVSpeed');
    var stage = document.getElementById('agVStage');
    var SPEEDS = [3000, 5000, 8000];
    var speedIndex = 1;
    var list = [];
    var index = 0;
    var playing = false;
    var timer = null;
    var front = 0;
    var lastFocus = null;
    var isOpen = false;

    layers.forEach(function (layer) {
      layer.addEventListener('error', function () {
        if (layer.src && layer.src !== FALLBACK) layer.src = FALLBACK;
      });
    });

    function buildThumbs() {
      if (!thumbsEl) return;
      thumbsEl.innerHTML = '';
      list.forEach(function (tile, tileIndex) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'ag-v-thumb';
        button.setAttribute('aria-label', 'Show ' + tile.dataset.title);
        button.innerHTML = '<img src="' + tile.dataset.thumb + '" alt="" loading="lazy">';
        button.addEventListener('click', function () { show(tileIndex); });
        thumbsEl.appendChild(button);
      });
      var total = document.getElementById('agVTotal');
      if (total) total.textContent = String(list.length).padStart(2, '0');
    }

    function restartProgress() {
      if (!bar) return;
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = playing ? 'agProgress ' + SPEEDS[speedIndex] + 'ms linear forwards' : 'none';
      if (!playing) bar.style.width = '0';
    }

    function schedule() {
      window.clearTimeout(timer);
      if (playing) timer = window.setTimeout(function () { show(index + 1); }, SPEEDS[speedIndex]);
    }

    function show(nextIndex) {
      if (!list.length) return;
      var direction = nextIndex < index ? -1 : 1;
      index = (nextIndex + list.length) % list.length;
      var tile = list[index];
      var next = layers[1 - front];
      var current = layers[front];
      next.style.setProperty('--from', (direction * 50) + 'px');
      next.classList.remove('active');
      next.src = tile.dataset.full;
      next.alt = tile.dataset.title || '';
      void next.offsetWidth;
      current.style.setProperty('--from', (-direction * 50) + 'px');
      current.classList.remove('active');
      next.classList.add('active');
      front = 1 - front;

      var bg = document.getElementById('agVBg');
      if (bg) bg.style.backgroundImage = 'url("' + tile.dataset.thumb + '")';
      var indexEl = document.getElementById('agVIndex');
      if (indexEl) indexEl.textContent = String(index + 1).padStart(2, '0');
      var series = document.getElementById('agVSeries');
      var title = document.getElementById('agVTitle');
      var desc = document.getElementById('agVDesc');
      if (series) series.textContent = tile.dataset.series || '';
      if (title) title.textContent = tile.dataset.title || '';
      if (desc) desc.textContent = tile.dataset.desc || '';
      if (caption) {
        caption.classList.remove('in');
        void caption.offsetWidth;
        caption.classList.add('in');
      }
      Array.prototype.forEach.call(thumbsEl.children, function (thumb, thumbIndex) {
        thumb.classList.toggle('active', thumbIndex === index);
      });
      var activeThumb = thumbsEl.children[index];
      if (activeThumb) thumbsEl.scrollTo({ left: activeThumb.offsetLeft - thumbsEl.clientWidth / 2 + activeThumb.offsetWidth / 2, behavior: 'smooth' });
      if (zoom) {
        zoom.classList.remove('kb');
        void zoom.offsetWidth;
        zoom.classList.add('kb');
      }
      var preload = list[(index + 1) % list.length];
      if (preload) {
        var image = new Image();
        image.src = preload.dataset.full;
      }
      restartProgress();
      schedule();
    }

    function setPlaying(on) {
      playing = on;
      viewer.classList.toggle('is-playing', on);
      if (playBtn) {
        playBtn.innerHTML = on
          ? '<i class="bi bi-pause-fill"></i><span>PAUSE</span>'
          : '<i class="bi bi-play-fill"></i><span>PLAY</span>';
      }
      if (on && zoom) {
        zoom.classList.remove('kb');
        void zoom.offsetWidth;
        zoom.classList.add('kb');
      }
      restartProgress();
      schedule();
    }

    function openViewer(tile, autoplay) {
      list = tiles.filter(function (item) { return !item.hidden; });
      if (!list.length) return;
      lastFocus = tile || document.activeElement;
      buildThumbs();
      viewer.style.setProperty('--dur', SPEEDS[speedIndex] + 'ms');
      viewer.hidden = false;
      isOpen = true;
      document.documentElement.classList.add('ag-lock');
      layers.forEach(function (layer) {
        layer.classList.remove('active');
        layer.removeAttribute('src');
      });
      index = tile ? list.indexOf(tile) : 0;
      show(index);
      window.requestAnimationFrame(function () { viewer.classList.add('open'); });
      setPlaying(!!autoplay);
      window.setTimeout(function () {
        var closeButton = document.getElementById('agVClose');
        if (closeButton) closeButton.focus({ preventScroll: true });
      }, 50);
    }

    function closeViewer() {
      if (!isOpen) return;
      isOpen = false;
      setPlaying(false);
      viewer.classList.remove('open');
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      window.setTimeout(function () {
        viewer.hidden = true;
        document.documentElement.classList.remove('ag-lock');
      }, 380);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    window.agOpenSlideshow = function () { openViewer(null, true); };

    var startShow = document.getElementById('agStartShow');
    if (startShow) startShow.addEventListener('click', function () { openViewer(null, true); });
    var closeButton = document.getElementById('agVClose');
    if (closeButton) closeButton.addEventListener('click', closeViewer);
    var prev = document.getElementById('agVPrev');
    var nextButton = document.getElementById('agVNext');
    if (prev) prev.addEventListener('click', function () { show(index - 1); });
    if (nextButton) nextButton.addEventListener('click', function () { show(index + 1); });
    if (playBtn) playBtn.addEventListener('click', function () { setPlaying(!playing); });
    if (speedBtn) {
      speedBtn.addEventListener('click', function () {
        speedIndex = (speedIndex + 1) % SPEEDS.length;
        var label = $('span', speedBtn);
        if (label) label.textContent = (SPEEDS[speedIndex] / 1000) + 's';
        viewer.style.setProperty('--dur', SPEEDS[speedIndex] + 'ms');
        restartProgress();
        schedule();
      });
    }
    var fullButton = document.getElementById('agVFull');
    if (fullButton) {
      fullButton.addEventListener('click', function () {
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
        else if (viewer.requestFullscreen) viewer.requestFullscreen().catch(function () {});
      });
    }

    if (stage) {
      stage.addEventListener('click', function (event) {
        if (event.target === stage || event.target === document.getElementById('agVFrame') || event.target === zoom) {
          closeViewer();
        }
      });
      var startX = null;
      stage.addEventListener('touchstart', function (event) { startX = event.touches[0].clientX; }, { passive: true });
      stage.addEventListener('touchend', function (event) {
        if (startX === null) return;
        var dx = event.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 45) show(index + (dx < 0 ? 1 : -1));
        startX = null;
      }, { passive: true });
    }

    document.addEventListener('keydown', function (event) {
      if (!isOpen) return;
      if (event.key === 'Escape') { event.preventDefault(); closeViewer(); }
      else if (event.key === 'ArrowRight') show(index + 1);
      else if (event.key === 'ArrowLeft') show(index - 1);
      else if (event.key === ' ' || event.key === 'Spacebar') { event.preventDefault(); setPlaying(!playing); }
      else if (event.key === 'f' || event.key === 'F') { if (fullButton) fullButton.click(); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && playing) setPlaying(false);
    });
  }

  /* =========================================================
     Film room
  ========================================================= */
  var filmPlayer = document.getElementById('filmPlayer');
  if (filmPlayer) {
    var films = [
      { title: 'The High <span>Valley</span>', top: '01 / HIGH VALLEY', desc: 'A sweeping aerial journey above a remote high-altitude village, framed by snow-capped peaks under clear mountain light.', scene: 'Snow-capped range', camera: 'Aerial drone', poster: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=85', src: 'https://videos.pexels.com/video-files/19018147/19018147-hd_1920_1080_30fps.mp4' },
      { title: 'River of the <span>Peaks</span>', top: '02 / RIVER OF THE PEAKS', desc: 'A clear blue river winds through a forested mountain valley, with green ridgelines rising on every side.', scene: 'Mountain river valley', camera: 'Aerial drone', poster: 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?w=1600&q=85', src: 'https://videos.pexels.com/video-files/18627974/18627974-hd_1920_1080_30fps.mp4' },
      { title: 'Autumn Alpine <span>Lake</span>', top: '03 / ALPINE LAKE', desc: 'Golden autumn forest surrounds a calm lake, with distant mountains rising behind the still water.', scene: 'Lake and distant peaks', camera: 'Gliding drone', poster: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1600&q=85', src: 'https://videos.pexels.com/video-files/18749708/18749708-hd_1920_1080_60fps.mp4' },
      { title: 'Snowfield <span>Descent</span>', top: '04 / SNOWFIELD', desc: 'Skiers carve down a wide snowy slope beneath rugged, snow-capped peaks and drifting clouds.', scene: 'Snow slopes and ridges', camera: 'Wide cinematic', poster: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&q=85', src: 'https://videos.pexels.com/video-files/18820560/18820560-hd_1920_1080_25fps.mp4' }
    ];
    var frame = document.getElementById('filmFrame');
    var big = document.getElementById('filmBigPlay');
    var playButton = document.getElementById('filmPlayToggle');
    var muteButton = document.getElementById('filmMuteToggle');
    var nextButton = document.getElementById('filmNextBtn');
    var fullButton = document.getElementById('filmFullBtn');
    var progress = document.getElementById('filmProgress');
    var timeEl = document.getElementById('filmTime');
    var thumbs = $$('#filmPlaylist .film-thumb');
    var current = 0;
    var loaded = false;
    var userPaused = false;

    function formatTime(time) {
      if (!isFinite(time)) return '00:00';
      return String(Math.floor(time / 60)).padStart(2, '0') + ':' + String(Math.floor(time % 60)).padStart(2, '0');
    }

    function setInfo(i) {
      var film = films[i];
      var title = document.getElementById('filmTitle');
      var top = document.getElementById('filmTopTitle');
      var desc = document.getElementById('filmDesc');
      var scene = document.getElementById('filmScene');
      var camera = document.getElementById('filmCamera');
      var indexEl = document.getElementById('filmIndex');
      if (title) title.innerHTML = film.title;
      if (top) top.textContent = film.top;
      if (desc) desc.textContent = film.desc;
      if (scene) scene.textContent = film.scene;
      if (camera) camera.textContent = film.camera;
      if (indexEl) indexEl.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(films.length).padStart(2, '0');
      thumbs.forEach(function (thumb, thumbIndex) { thumb.classList.toggle('active', thumbIndex === i); });
    }

    function loadFilm(i, autoplay) {
      current = (i + films.length) % films.length;
      if (frame) frame.classList.remove('has-error');
      filmPlayer.src = films[current].src;
      filmPlayer.poster = films[current].poster;
      filmPlayer.load();
      loaded = true;
      setInfo(current);
      if (progress) progress.style.width = '0%';
      if (timeEl) timeEl.textContent = '00:00 / 00:00';
      if (autoplay) filmPlayer.play().catch(function () {});
    }

    function toggleFilm() {
      if (!loaded) { loadFilm(current, true); userPaused = false; return; }
      if (filmPlayer.paused) { userPaused = false; filmPlayer.play().catch(function () {}); }
      else { userPaused = true; filmPlayer.pause(); }
    }

    function updateFilmUI() {
      var playing = !filmPlayer.paused;
      if (frame) frame.classList.toggle('is-playing', playing);
      if (playButton) playButton.innerHTML = '<i class="bi ' + (playing ? 'bi-pause-fill' : 'bi-play-fill') + '"></i>';
      if (muteButton) muteButton.innerHTML = '<i class="bi ' + (filmPlayer.muted ? 'bi-volume-mute-fill' : 'bi-volume-up-fill') + '"></i>';
    }

    if (big) big.addEventListener('click', toggleFilm);
    if (playButton) playButton.addEventListener('click', toggleFilm);
    filmPlayer.addEventListener('click', toggleFilm);
    if (muteButton) {
      muteButton.addEventListener('click', function () {
        filmPlayer.muted = !filmPlayer.muted;
        updateFilmUI();
      });
    }
    if (nextButton) nextButton.addEventListener('click', function () { userPaused = false; loadFilm(current + 1, true); });
    if (fullButton) {
      fullButton.addEventListener('click', function () {
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (frame && frame.requestFullscreen) frame.requestFullscreen().catch(function () {});
        else if (filmPlayer.webkitEnterFullscreen) filmPlayer.webkitEnterFullscreen();
      });
    }
    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        userPaused = false;
        loadFilm(Number(thumb.dataset.film), true);
      });
    });
    ['play', 'pause', 'volumechange'].forEach(function (eventName) {
      filmPlayer.addEventListener(eventName, updateFilmUI);
    });
    filmPlayer.addEventListener('timeupdate', function () {
      if (progress) progress.style.width = (filmPlayer.duration ? filmPlayer.currentTime / filmPlayer.duration * 100 : 0) + '%';
      if (timeEl) timeEl.textContent = formatTime(filmPlayer.currentTime) + ' / ' + formatTime(filmPlayer.duration);
    });
    filmPlayer.addEventListener('ended', function () { loadFilm(current + 1, true); });
    filmPlayer.addEventListener('error', function () { if (frame) frame.classList.add('has-error'); });
    filmPlayer.addEventListener('playing', function () { if (frame) frame.classList.remove('has-error'); });

    if ('IntersectionObserver' in window && frame) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            if (!loaded) loadFilm(current, true);
            else if (filmPlayer.paused && !userPaused) filmPlayer.play().catch(function () {});
          } else if (!filmPlayer.paused) {
            filmPlayer.pause();
          }
        });
      }, { threshold: 0.35 }).observe(frame);
    }
    setInfo(0);
    updateFilmUI();
  }
})();
