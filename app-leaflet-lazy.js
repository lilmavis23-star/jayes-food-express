'use strict';
/* Munch Express — load the Leaflet map library after the page has finished loading
   (or the moment a map is opened), instead of blocking the start of every visit.
   Remove the two Leaflet lines from <head> in index.html and load this file after app-map.js. */
(function () {
  var CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  var JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  var pending = null;

  function ready() { return !!(window.L && window.L.map); }

  function ensureLeaflet() {
    if (ready()) return Promise.resolve();
    if (pending) return pending;
    pending = new Promise(function (resolve, reject) {
      if (!document.getElementById('leaflet-css')) {
        var l = document.createElement('link');
        l.id = 'leaflet-css';
        l.rel = 'stylesheet';
        l.href = CSS;
        document.head.appendChild(l);
      }
      var s = document.createElement('script');
      s.src = JS;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { pending = null; reject(new Error('Leaflet failed to load')); };
      document.head.appendChild(s);
    });
    return pending;
  }
  window.ensureLeaflet = ensureLeaflet;

  /* quietly fetch it a moment after the page is up, so maps are usually instant */
  function idle() { ensureLeaflet().then(function () {}, function () {}); }
  if (document.readyState === 'complete') setTimeout(idle, 2500);
  else window.addEventListener('load', function () { setTimeout(idle, 2500); });

  /* delivery pin map (app-map.js) */
  var origInit = window.initLeafletMap;
  if (typeof origInit === 'function') {
    window.initLeafletMap = function (lat, lng) {
      if (ready()) { origInit(lat, lng); return; }
      ensureLeaflet().then(function () { origInit(lat, lng); }, function () {
        toast('Map not available. Please check your connection.');
        if (typeof cancelMapPicker === 'function') cancelMapPicker();
      });
    };
  }

  /* restaurant mini map (menu page info panel) */
  var origToggle = window.toggleRestaurantInfo;
  if (typeof origToggle === 'function') {
    window.toggleRestaurantInfo = function () {
      origToggle.apply(this, arguments);
      var el = document.getElementById('rest-mini-map');
      var panel = document.getElementById('restaurant-info-panel');
      if (!el || !panel || panel.style.display === 'none' || el.classList.contains('leaflet-container')) return;
      var r = (typeof getRestaurant === 'function') ? getRestaurant(state.currentRestaurantId) : null;
      if (!r || !r.lat || !r.lng) return;
      ensureLeaflet().then(function () {
        if (typeof initRestaurantMiniMap === 'function') initRestaurantMiniMap(r.lat, r.lng);
      }, function () {});
    };
  }
})();
