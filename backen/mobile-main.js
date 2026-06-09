const cordova = require('cordova-bridge');

const dataDir = cordova.app.datadir();
process.env.MOBILE_APP_DATA_DIR = dataDir;
process.env.PORT = process.env.PORT || '3000';

function notify(event, payload) {
  try {
    cordova.channel.post(event, payload);
  } catch (error) {
    console.error(`[mobile] failed to notify ${event}:`, error);
  }
}

try {
  const { startServer, PORT } = require('./server');
  startServer(PORT);
  notify('server-ready', {
    port: PORT,
    url: `http://127.0.0.1:${PORT}`,
  });
} catch (error) {
  console.error('[mobile] failed to start server:', error);
  notify('server-error', {
    message: error.message,
    stack: error.stack,
  });
}
