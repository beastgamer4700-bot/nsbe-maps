(function (global) {
  'use strict';

  global.loadMapbox = function () {
    const isNative = document.documentElement.classList.contains('native-app');
    const configuredToken = isNative
      ? global.MAPBOX_NATIVE_ACCESS_TOKEN
      : global.MAPBOX_WEB_ACCESS_TOKEN;
    const token = String(configuredToken || '').trim();
    if (!token) {
      return Promise.reject(new Error(
        'Configure the public Mapbox web and mobile tokens before building this app.'
      ));
    }
    if (!global.mapboxgl || !global.mapboxgl.Map) {
      return Promise.reject(new Error('Mapbox GL JS did not load. Check the network connection.'));
    }

    global.MAPBOX_ACCESS_TOKEN = token;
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
