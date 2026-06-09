const crypto = require('crypto');

function md5Password(password) {
  return crypto
    .createHash('md5')
    .update(String(password || ''), 'utf8')
    .digest('hex');
}

function isMd5Hash(value) {
  return /^[a-f0-9]{32}$/i.test(String(value || ''));
}

function normalizePasswordForStorage(password) {
  const value = String(password || '');
  return isMd5Hash(value) ? value.toLowerCase() : md5Password(value);
}

module.exports = {
  isMd5Hash,
  md5Password,
  normalizePasswordForStorage,
};
