(function () {
  'use strict';

  const nativeQuery = new URLSearchParams(window.location.search).get('native');
  if (window.location.protocol === 'capacitor:' || ['expo', 'capacitor'].includes(nativeQuery)) {
    document.documentElement.classList.add('native-app');
  }
})();
