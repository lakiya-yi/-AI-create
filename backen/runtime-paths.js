const fs = require('fs');
const path = require('path');

function getElectronAppSafely() {
  try {
    return require('electron').app;
  } catch (error) {
    return null;
  }
}

function resolveBaseDir() {
  const electronApp = getElectronAppSafely();

  if (electronApp?.isPackaged) {
    return electronApp.getPath('userData');
  }

  return __dirname;
}

function ensureDir(relativeDir) {
  const targetDir = path.join(resolveBaseDir(), relativeDir);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return targetDir;
}

function getDataDir() {
  return ensureDir('data');
}

function getUploadsDir() {
  return ensureDir('uploads');
}

module.exports = {
  getDataDir,
  getUploadsDir,
};
