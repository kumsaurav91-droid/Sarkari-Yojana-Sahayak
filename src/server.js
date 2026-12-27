// server.js: connects to MongoDB, then starts the HTTP server.
const cfg = require('./config');
const { connect, makeSession } = require('./db');
const { getProvider } = require('./services/ai');
const createApp = require('./app');

(async () => {
  await connect(cfg.mongoUri);
  const ai = getProvider(cfg.ai);
  console.log('AI assistant:', ai ? cfg.ai.provider + ' (' + cfg.ai.model + ')' : 'off (template answers only)');
  const app = createApp({ cfg, sessionMiddleware: makeSession(cfg), ai });
  const server = app.listen(cfg.port, () => console.log(`Sarkari Yojana Sahayak running at http://localhost:${cfg.port}`));
  const stop = () => server.close(() => require('mongoose').connection.close().then(() => process.exit(0)));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch(e => { console.error('Failed to start:', e.message); process.exit(1); });
