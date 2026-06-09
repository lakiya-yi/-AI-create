(function () {
  const SERVER_URL = 'http://127.0.0.1:3000';
  const statusElement = document.getElementById('status');

  function setStatus(message) {
    if (statusElement) {
      statusElement.textContent = message;
    }
  }

  function openServer(url) {
    window.location.replace(url || SERVER_URL);
  }

  function startNodeBackend() {
    if (!window.nodejs) {
      setStatus('Node.js mobile runtime is unavailable.');
      return;
    }

    nodejs.channel.on('server-ready', function (payload) {
      setStatus('Service ready. Opening app...');
      openServer(payload && payload.url);
    });

    nodejs.channel.on('server-error', function (payload) {
      const message = payload && payload.message ? payload.message : 'Unknown startup error';
      setStatus('Backend failed to start: ' + message);
      console.error('Backend startup failed:', payload);
    });

    nodejs.start('mobile-main.js', function (error) {
      if (error) {
        setStatus('Node.js mobile runtime failed to start.');
        console.error(error);
        return;
      }

      setStatus('Local service is booting...');
    });
  }

  document.addEventListener('deviceready', startNodeBackend, false);
}());
