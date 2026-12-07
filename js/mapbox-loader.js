(function (global) {
  'use strict';

  global.loadMapbox = function () {
    const token = String(global.MAPBOX_ACCESS_TOKEN || '').trim();
    if (!token) {
      return Promise.reject(new Error(
        'Set MAPBOX_ACCESS_TOKEN in js/mapbox-config.js to a public Mapbox access token.'
      ));
    }
    if (!global.mapboxgl || !global.mapboxgl.Map) {
      return Promise.reject(new Error('Mapbox GL JS did not load. Check the network connection.'));
    }

    global.mapboxgl.accessToken = token;
    return Promise.resolve(global.mapboxgl);
  };

  global.showMapboxError = function (container, error) {
    const notice = document.createElement('div');
    notice.className = 'mapbox-load-error';
    notice.setAttribute('role', 'alert');
    notice.textContent = error && error.message
      ? error.message
      : 'Mapbox GL JS could not be loaded.';
    container.appendChild(notice);
  };
})(window);
