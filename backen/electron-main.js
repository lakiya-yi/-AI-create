const path = require('path');
const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { startServer, stopServer, PORT } = require('./server');

let mainWindow = null;
let isQuitting = false;
let autoUpdater = null;

function getAutoUpdater() {
  if (autoUpdater) {
    return autoUpdater;
  }

  try {
    ({ autoUpdater } = require('electron-updater'));
    return autoUpdater;
  } catch (error) {
    console.warn('electron-updater is unavailable, auto update is disabled:', error.message);
    return null;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#101418',
    webPreferences: {
      preload: path.join(__dirname, 'electron-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(`http://localhost:${PORT}`);
}

function emitUpdateStatus(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send('app-update-status', payload);
}

function setupAutoUpdater() {
  const updater = getAutoUpdater();
  if (!updater) {
    return false;
  }

  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;

  updater.on('checking-for-update', () => {
    emitUpdateStatus({ status: 'checking' });
  });

  updater.on('update-available', (info) => {
    emitUpdateStatus({ status: 'available', info });
  });

  updater.on('update-not-available', (info) => {
    emitUpdateStatus({ status: 'not-available', info });
  });

  updater.on('download-progress', (progress) => {
    emitUpdateStatus({ status: 'downloading', progress });
  });

  updater.on('update-downloaded', async (info) => {
    emitUpdateStatus({ status: 'downloaded', info });

    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      buttons: ['立即安装', '稍后'],
      defaultId: 0,
      cancelId: 1,
      title: '发现新版本',
      message: '新版本已下载完成，是否现在重启并安装？',
    });

    if (result.response === 0) {
      isQuitting = true;
      updater.quitAndInstall();
    }
  });

  updater.on('error', (error) => {
    emitUpdateStatus({
      status: 'error',
      message: error ? error.message : 'Unknown updater error',
    });
  });

  return true;
}

ipcMain.handle('app:check-for-updates', async () => {
  if (!app.isPackaged) {
    return { ok: false, message: 'Auto updates are only available in packaged builds.' };
  }

  const updater = getAutoUpdater();
  if (!updater) {
    return { ok: false, message: 'electron-updater is not installed in this build.' };
  }

  try {
    await updater.checkForUpdates();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error.message };
  }
});

app.whenReady().then(() => {
  startServer();
  createWindow();

  if (app.isPackaged) {
    const updaterReady = setupAutoUpdater();
    if (updaterReady) {
      getAutoUpdater().checkForUpdatesAndNotify().catch((error) => {
        console.error('Auto update check failed:', error);
      });
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', (event) => {
  if (isQuitting) {
    return;
  }

  event.preventDefault();
  isQuitting = true;

  stopServer()
    .catch((error) => {
      console.error('Failed to stop backend server cleanly:', error);
    })
    .finally(() => {
      app.exit();
    });
});
