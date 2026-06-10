const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const projectDir = path.resolve(__dirname, '..');
const distDir = path.join(projectDir, 'dist');
const stagingDir = path.join(projectDir, 'dist-builder');
const electronDistDir = path.join(stagingDir, 'dist');
const outputDirs = ['win-unpacked', 'win-unpacked.tmp'];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function removeIfExists(targetPath) {
  await fs.promises.rm(targetPath, { recursive: true, force: true }).catch(() => {});
}

async function ensureDir(targetPath) {
  await fs.promises.mkdir(targetPath, { recursive: true });
}

async function emptyDir(targetPath) {
  await ensureDir(targetPath);
  const entries = await fs.promises.readdir(targetPath, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    await removeIfExists(path.join(targetPath, entry.name));
  }
}

async function cleanOutputs() {
  for (const dirName of outputDirs) {
    await removeIfExists(path.join(distDir, dirName));
    await removeIfExists(path.join(stagingDir, dirName));
    await removeIfExists(path.join(electronDistDir, dirName));
  }
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectDir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      },
    });

    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
    });

    child.on('error', reject);
  });
}

async function moveWithRetry(fromPath, toPath, retries = 8) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await removeIfExists(toPath);
      await fs.promises.rename(fromPath, toPath);
      return;
    } catch (error) {
      const isLastAttempt = attempt === retries;
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || isLastAttempt) {
        throw error;
      }
      await sleep(attempt * 500);
    }
  }
}

async function copyDirWithRetry(fromPath, toPath, retries = 8) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await removeIfExists(toPath);
      await fs.promises.cp(fromPath, toPath, { recursive: true, force: true });
      return;
    } catch (error) {
      const isLastAttempt = attempt === retries;
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || isLastAttempt) {
        throw error;
      }
      await sleep(attempt * 500);
    }
  }
}

function resolveLocalElectronDist() {
  return path.join(projectDir, 'node_modules', 'electron', 'dist');
}

async function copyFileWithOverwrite(fromPath, toPath) {
  await ensureDir(path.dirname(toPath));
  await fs.promises.copyFile(fromPath, toPath);
}

async function syncBuildArtifacts(mode) {
  const entries = await fs.promises.readdir(electronDistDir, { withFileTypes: true }).catch(() => []);

  for (const entry of entries) {
    const sourcePath = path.join(electronDistDir, entry.name);
    const targetPath = path.join(distDir, entry.name);

    if (entry.isDirectory()) {
      if (mode === 'pack' && (entry.name === 'win-unpacked' || entry.name === 'win-unpacked.tmp')) {
        await copyDirWithRetry(sourcePath, path.join(distDir, 'win-unpacked'));
        continue;
      }

      await removeIfExists(targetPath);
      await fs.promises.cp(sourcePath, targetPath, { recursive: true, force: true });
      continue;
    }

    await copyFileWithOverwrite(sourcePath, targetPath);
  }

  await removeIfExists(path.join(distDir, 'win-unpacked.tmp'));
}

async function prepareStaging() {
  await emptyDir(stagingDir);
}

async function runBuilder(mode) {
  const args = ['electron-builder'];
  if (mode === 'pack') {
    args.push('--dir');
  } else {
    args.push('--publish', 'never');
  }
  args.push('--projectDir', projectDir);
  args.push('--config.directories.output=dist-builder/dist');
  args.push(`--config.electronDist=${resolveLocalElectronDist()}`);

  await runCommand('npx', args);
}

async function main() {
  const mode = process.argv[2];

  if (mode === 'clean') {
    await cleanOutputs();
    await removeIfExists(stagingDir);
    return;
  }

  if (!['pack', 'dist'].includes(mode)) {
    throw new Error('Usage: node scripts/electron-builder-wrapper.js <clean|pack|dist>');
  }

  await cleanOutputs();
  await prepareStaging();
  await ensureDir(distDir);

  try {
    await runBuilder(mode);
    await syncBuildArtifacts(mode);
  } finally {
    await removeIfExists(stagingDir);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
