// env.js: reads and validates environment settings. Secrets live in .env (never committed).
require('dotenv').config();
const get = (k, d) => { const v = process.env[k]; return v === undefined || v === '' ? d : v; };
const isProd = process.env.NODE_ENV === 'production';
const cfg = {
  env: get('NODE_ENV', 'development'),
  isProd,
  port: Number(get('PORT', 3000)),
  mongoUri: get('MONGODB_URI', 'mongodb://127.0.0.1:27017/sarkari_yojana'),
  sessionSecret: get('SESSION_SECRET', 'change-me-locally'),
  ai: {
    provider: String(get('AI_PROVIDER', '')).toLowerCase(),
    apiKey: get('AI_API_KEY', ''),
    model: get('AI_MODEL', ''),
    timeoutMs: Number(get('AI_TIMEOUT_MS', 15000)),
    dailyLimit: Number(get('AI_DAILY_LIMIT_PER_USER', 20))
  }
};
if (isProd && cfg.sessionSecret === 'change-me-locally') throw new Error('Set a strong SESSION_SECRET before running in production.');
module.exports = cfg;
