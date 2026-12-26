/* Load native Capacitor haptics only in the wrapped app. The plain website
   stays dependency-free at runtime and resolves this guard immediately. */
(function () {
  const nativeApp = document.documentElement.classList.contains('native-app');
  if (!nativeApp) {
    window.CapacitorHapticsReady = Promise.resolve(null);
    return;
  }

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = source;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load ${source}`));
      document.head.append(script);
    });
  }

  window.CapacitorHapticsReady = loadScript('js/vendor/capacitor.js')
    .then(() => loadScript('js/vendor/haptics.js'))
    .catch(() => {
      // Haptics are optional; the web interaction continues without them.
      return null;
    });
})();
