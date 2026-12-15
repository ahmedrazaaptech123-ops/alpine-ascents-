/* =========================================================
   ALPINE ASCENTS — NAVIGATION CONTROLLER
   Shared desktop/mobile navigation, premium quick-access rail,
   active page state and lightweight page-transition feedback.
========================================================= */
(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };
  var inPages = /\/pages\//i.test(window.location.pathname);

  /* ---------------------------------------------------------
     Premium quick-access sidebar
  --------------------------------------------------------- */
  var panel = document.getElementById('premiumQuickSidebar');
  var toggle = document.getElementById('premiumSideToggle');
  var close = document.getElementById('premiumSideClose');
  var backdrop = document.getElementById('premiumSideBackdrop');
  var lastFocus = null;

  function openPanel() {
    if (!panel) return;
    lastFocus = document.activeElement;
    panel.classList.add('open');
    if (backdrop) backdrop.classList.add('show');
    panel.setAttribute('aria-hidden', 'false');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    var firstLink = $('a,button', panel);
    if (firstLink) window.setTimeout(function () { firstLink.focus({ preventScroll: true }); }, 160);
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove('open');
    if (backdrop) backdrop.classList.remove('show');
    panel.setAttribute('aria-hidden', 'true');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (toggle) toggle.addEventListener('click', function () {
    if (panel && panel.classList.contains('open')) closePanel(); else openPanel();
  });
  if (close) close.addEventListener('click', closePanel);
  if (backdrop) backdrop.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && panel && panel.classList.contains('open')) closePanel();
  });
  $$('#premiumQuickSidebar a').forEach(function (link) {
    link.addEventListener('click', closePanel);
  });

  var sideTop = document.getElementById('aaSideTop');
  if (sideTop) sideTop.addEventListener('click', function () {
    closePanel();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  var sideSlideshow = document.getElementById('aaSideSlideshow');
  if (sideSlideshow) sideSlideshow.addEventListener('click', function () {
    closePanel();
    if (typeof window.agOpenSlideshow === 'function') {
      window.agOpenSlideshow();
    } else {
      window.location.href = (inPages ? 'gallery.html' : 'pages/gallery.html') + '#gallery';
    }
  });

  /* ---------------------------------------------------------
     Active state fallback (navigation is also marked server-side)
  --------------------------------------------------------- */
  var currentPage = document.body.dataset.page || '';
  var PAGE_NAMES = {
    home: 'Home', about: 'About', guide: 'Guide', safety: 'Safety', records: 'Records',
    clubs: 'Clubs', gallery: 'Gallery', news: 'News', weather: 'Weather', tools: 'Tools', contact: 'Contact'
  };

  if (currentPage) {
    $$('.navbar-nav .nav-link').forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var file = href.split('#')[0].split('/').pop().replace('.html', '');
      var target = file === 'index' || file === '' ? 'home' : file;
      link.classList.toggle('active', target === currentPage);
      if (target === currentPage) link.setAttribute('aria-current', 'page');
    });

    $$('#premiumQuickSidebar .aa-side-nav a').forEach(function (link) {
      var target = link.dataset.page || '';
      link.classList.toggle('is-current', target === currentPage);
      if (target === currentPage) link.setAttribute('aria-current', 'page');
    });

    var nowName = document.getElementById('aaNowName');
    if (nowName) nowName.textContent = PAGE_NAMES[currentPage] || 'Explore';

    var nowPct = document.getElementById('aaNowPct');
    var nowBar = document.getElementById('aaNowBar');
    function updatePageProgress() {
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var pct = scrollable > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100))) : 0;
      if (nowPct) nowPct.textContent = pct + '%';
      if (nowBar) nowBar.style.width = pct + '%';
    }
    window.addEventListener('scroll', updatePageProgress, { passive: true });
    updatePageProgress();
  }

  /* ---------------------------------------------------------
     Page transition feedback on internal links
  --------------------------------------------------------- */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    $$('a[href]').forEach(function (link) {
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#' || link.target === '_blank' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0 || href.indexOf('http') === 0) return;
      if (!/\.html(?:#.*)?$/.test(href) && href.indexOf('#') === -1) return;
      link.addEventListener('click', function () {
        document.body.style.transition = 'opacity .18s ease';
        document.body.style.opacity = '.82';
      });
    });
  }

  /* ---------------------------------------------------------
     Optional shared-location panel
  --------------------------------------------------------- */
  var geoButton = document.getElementById('geoButton');
  if (geoButton) {
    geoButton.addEventListener('click', function () {
      var status = document.getElementById('geoStatus');
      var details = document.getElementById('geoDetails');
      var label = document.getElementById('portalLocation');
      if (!navigator.geolocation) {
        if (status) status.textContent = 'Unavailable';
        if (details) details.textContent = 'This browser does not support location sharing.';
        return;
      }
      if (status) status.textContent = 'Requesting permission…';
      if (details) details.textContent = 'Your browser will ask whether this page may access your location.';
      navigator.geolocation.getCurrentPosition(function (position) {
        var lat = position.coords.latitude.toFixed(4);
        var lon = position.coords.longitude.toFixed(4);
        if (status) status.textContent = 'Location received';
        if (details) details.textContent = 'Coordinates: ' + lat + ', ' + lon + '. This information is shown only in this page and is not sent to a server by this feature.';
        if (label) label.textContent = 'LOCATION: ' + lat + ', ' + lon;
        geoButton.innerHTML = '<i class="bi bi-check2-circle me-2"></i>LOCATION SHARED';
      }, function (error) {
        if (status) status.textContent = 'Not available';
        if (details) details.textContent = error.code === 1
          ? 'Permission was not granted. You can continue browsing without sharing your location.'
          : 'Location could not be obtained. Check browser and device settings.';
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    });
  }
})();
