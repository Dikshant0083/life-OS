const fs = require('fs');

// google-services.json is gitignored, so builds without it must still work (push is then off).
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  return fs.existsSync(file) ? { ...config, android: { ...config.android, googleServicesFile: file } } : config;
};
