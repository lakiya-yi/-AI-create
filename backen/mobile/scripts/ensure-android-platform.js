const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const mobileDir = path.resolve(__dirname, '..');
const androidPlatformDir = path.join(mobileDir, 'platforms', 'android');

if (fs.existsSync(androidPlatformDir)) {
  process.exit(0);
}

const result = spawnSync('npx', ['cordova', 'platform', 'add', 'android@15.0.0'], {
  cwd: mobileDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status || 0);
