const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

function getCandidateEnvPaths() {
  const candidates = [];

  if (process.env.DOTENV_PATH) {
    candidates.push(process.env.DOTENV_PATH);
  }

  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, '.env'));
  }

  candidates.push(path.join(__dirname, '.env'));
  candidates.push(path.join(process.cwd(), '.env'));

  return [...new Set(candidates.map((item) => path.resolve(item)))];
}

function loadEnv() {
  const envPath = getCandidateEnvPaths().find((candidatePath) => fs.existsSync(candidatePath));

  if (!envPath) {
    return null;
  }

  dotenv.config({ path: envPath });
  return envPath;
}

module.exports = {
  loadEnv,
};
