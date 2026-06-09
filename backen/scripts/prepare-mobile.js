const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const backendDir = path.resolve(__dirname, '..');
const mobileDir = path.join(backendDir, 'mobile');
const nodeProjectDir = path.join(mobileDir, 'www', 'nodejs-project');

const filesToCopy = [
  'conn.js',
  'mobile-main.js',
  'runtime-paths.js',
  'server.js',
];

const dirsToCopy = [
  'config',
  'router',
  'views',
];

function remove(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function copyFile(relativePath) {
  const source = path.join(backendDir, relativePath);
  const target = path.join(nodeProjectDir, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

function copyDir(relativePath) {
  const source = path.join(backendDir, relativePath);
  const target = path.join(nodeProjectDir, relativePath);
  fs.cpSync(source, target, {
    recursive: true,
    force: true,
    filter: (item) => {
      const normalized = path.relative(source, item).replace(/\\/g, '/');
      return !normalized.startsWith('node_modules') &&
        !normalized.startsWith('dist') &&
        !normalized.startsWith('data') &&
        !normalized.startsWith('uploads');
    },
  });
}

function writeMobilePackageJson() {
  const backendPackage = require(path.join(backendDir, 'package.json'));
  const mobilePackage = {
    name: `${backendPackage.name}-node-mobile`,
    version: backendPackage.version,
    private: true,
    main: 'mobile-main.js',
    dependencies: backendPackage.dependencies,
  };

  fs.writeFileSync(
    path.join(nodeProjectDir, 'package.json'),
    `${JSON.stringify(mobilePackage, null, 2)}\n`
  );
}

function installDependencies() {
  const result = spawnSync('npm', ['install', '--omit=dev'], {
    cwd: nodeProjectDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

function main() {
  remove(nodeProjectDir);
  fs.mkdirSync(nodeProjectDir, { recursive: true });

  for (const file of filesToCopy) {
    copyFile(file);
  }

  for (const dir of dirsToCopy) {
    copyDir(dir);
  }

  writeMobilePackageJson();
  installDependencies();

  console.log(`Mobile Node project prepared at ${nodeProjectDir}`);
}

main();
