// server.js: connects to MongoDB, then starts the HTTP server.
const mongoose = require('mongoose');
const cfg = require('./config');
const pkg = require('../package.json');
const { connect, makeSession } = require('./db');
const { getProvider } = require('./services/ai');
const createApp = require('./app');

(async () => {
  await connect(cfg.mongoUri);
  const ai = getProvider(cfg.ai);
  console.log('AI assistant:', ai ? cfg.ai.provider + ' (' + cfg.ai.model + ')' : 'off (template answers only)');
  const app = createApp({ cfg, sessionMiddleware: makeSession(cfg), ai });
  const server = app.listen(cfg.port, () => console.log(`Sarkari Yojana Sahayak v${pkg.version} running at http://localhost:${cfg.port}`));

  let stopping = false;
  const stop = signal => {
    if (stopping) return;
    stopping = true;
    console.log(`Received ${signal}, shutting down...`);
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    server.close(async () => {
      try { await mongoose.connection.close(); }
      finally { clearTimeout(force); process.exit(0); }
    });
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('unhandledRejection', err => console.error('[unhandledRejection]', err && err.message ? err.message : err));
  process.on('uncaughtException', err => {
    console.error('[uncaughtException]', err && err.message ? err.message : err);
    stop('uncaughtException');
  });
})().catch(e => { console.error('Failed to start:', e.message); process.exit(1); });
