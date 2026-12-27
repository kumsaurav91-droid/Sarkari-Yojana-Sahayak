// middleware.js: sanitising, CSRF, login/admin checks, rate limits and the error handler.
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { User } = require('./models');
const { asyncHandler, clean } = require('./utils');

// ---------------------------------------------------------------- strips $-operators and prototype-pollution keys from body, query and params
const sanitize = (req, res, next) => { for (const k of ['body', 'query', 'params']) if (req[k]) req[k] = clean(req[k]); next(); };

// ---------------------------------------------------------------- synchronizer-token CSRF protection
const newToken = () => crypto.randomBytes(24).toString('hex');
const ensureCsrf = req => { if (!req.session.csrf) req.session.csrf = newToken(); return req.session.csrf; };
function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.get('x-csrf-token'), want = req.session && req.session.csrf;
  if (!sent || !want || sent.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(want)))
    return res.status(403).json({ error: 'Security check failed. Please refresh the page and try again.' });
  next();
}

// ---------------------------------------------------------------- server-side login and admin checks
const attachUser = asyncHandler(async (req, res, next) => {
  if (req.session && req.session.userId) {
    const u = await User.findById(req.session.userId);
    if (u && u.isActive) req.user = u; else delete req.session.userId;
  }
  next();
});
const requireLogin = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'Please log in to continue.' });
const requireAdmin = (req, res, next) => !req.user ? res.status(401).json({ error: 'Please log in to continue.' })
  : req.user.role !== 'admin' ? res.status(403).json({ error: 'Not allowed.' }) : next();

// ---------------------------------------------------------------- per-IP rate limits
const make = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test', message: { error: 'Too many requests. Please wait a little and try again.' } });
const limiters = { api: make(15 * 60e3, 600), auth: make(15 * 60e3, 15), chat: make(60e3, 20), contact: make(60 * 60e3, 8) };

// ---------------------------------------------------------------- safe JSON errors (no stack traces)
const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  let status = err.status || 500, msg = err.expose ? err.message : 'Something went wrong. Please try again.';
  if (err.name === 'ValidationError') { status = 400; msg = 'Some details are not valid.'; }
  else if (err.name === 'CastError') { status = 404; msg = 'Not found'; console.warn('[cast-error]', req.method, req.path, err.message); } // a bad id from the browser; if it shows for a valid id, a query is wrong
  else if (err.code === 11000) { status = 409; msg = 'That value already exists.'; }
  else if (err.type === 'entity.parse.failed') { status = 400; msg = 'Invalid request.'; }
  else if (err.type === 'entity.too.large') { status = 413; msg = 'Request is too large.'; }
  if (status >= 500) console.error('[error]', req.method, req.path, err.name, err.message); // log type and message, never request bodies
  res.status(status).json({ error: msg });
};

module.exports = { sanitize, ensureCsrf, verifyCsrf, newToken, attachUser, requireLogin, requireAdmin, limiters, errorHandler };
