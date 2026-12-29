// app.js: builds the Express app. Order matters: static files, then body parsing and sanitising, then sessions, CSRF and routes.
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const pkg = require('../package.json');
const { sanitize, verifyCsrf, attachUser, limiters, errorHandler } = require('./middleware');
const { DailyQuota } = require('./services/ai');

function createApp({ cfg, sessionMiddleware, ai = null }) {
  const app = express();
  app.set('trust proxy', cfg.isProd ? 1 : 0);
  app.disable('x-powered-by');
  app.locals.cfg = cfg;
  app.locals.ai = ai;
  app.locals.quota = new DailyQuota(cfg.ai.dailyLimit);

  app.use(helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // required for Firebase Google Sign-In popup
    contentSecurityPolicy: { directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://www.gstatic.com', 'https://apis.google.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ['https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://www.googleapis.com'],
      frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      'upgrade-insecure-requests': cfg.isProd ? [] : null
    } }
  }));
  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: cfg.isProd ? '1h' : 0, dotfiles: 'ignore' }));
  app.get(['/auth/action', '/auth/action/', '/auth/reset', '/auth/reset/', '/reset-password'], (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'auth', 'action.html')));

  // Lightweight health/readiness check for load balancers & monitoring (no session/CSRF/rate-limit overhead)
  app.get('/api/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ok' : 'degraded',
      version: pkg.version,
      db: dbReady ? 'connected' : 'disconnected',
      uptimeSec: Math.floor(process.uptime())
    });
  });

  app.use('/api', express.json({ limit: '50kb' }), sanitize, limiters.api, sessionMiddleware, verifyCsrf, attachUser);
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/auth'), require('./routes/schemes'), require('./routes/chat'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '..', 'public', '404.html')));
  app.use(errorHandler);
  return app;
}
module.exports = createApp;
