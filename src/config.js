// config.js: reads and validates environment settings. Secrets live in .env (never committed).
require('dotenv').config();
const get = (k, d) => { const v = process.env[k]; return v === undefined || v === '' ? d : v; };
const isProd = process.env.NODE_ENV === 'production';
const port = Number(get('PORT', 3000));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid integer between 1 and 65535.');
const clampInt = (raw, fallback, min, max) => {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback;
};
const cfg = {
  env: get('NODE_ENV', 'development'),
  isProd,
  port,
  mongoUri: get('MONGODB_URI', 'mongodb://127.0.0.1:27017/sarkari_yojana'),
  sessionSecret: get('SESSION_SECRET', 'change-me-locally'),
  firebase: {
    apiKey: get('FIREBASE_API_KEY', ''),
    authDomain: get('FIREBASE_AUTH_DOMAIN', ''),
    projectId: get('FIREBASE_PROJECT_ID', '')
  },
  ai: {
    provider: String(get('AI_PROVIDER', '')).toLowerCase(),
    apiKey: get('AI_API_KEY', ''),
    model: get('AI_MODEL', ''),
    timeoutMs: clampInt(get('AI_TIMEOUT_MS', 15000), 15000, 1000, 60000),
    dailyLimit: clampInt(get('AI_DAILY_LIMIT_PER_USER', 20), 20, 1, 1000)
  }
};
if (isProd) {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be set in production.');
  if (cfg.sessionSecret === 'change-me-locally' || String(cfg.sessionSecret).length < 32) {
    throw new Error('Set a strong SESSION_SECRET (at least 32 characters) before running in production.');
  }
}
module.exports = cfg;
