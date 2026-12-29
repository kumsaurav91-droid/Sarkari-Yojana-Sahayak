// auth.js: accounts. Register/login/logout, own profile, saved schemes and account deletion.
// Every query uses req.user from the session, never an id sent by the browser.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { User, Scheme, EligibilityCheck, RecommendationHistory } = require('../models');
const { v, HttpError, asyncHandler, userDTO, parseProfile, compact } = require('../utils');
const { newToken, limiters, requireLogin } = require('../middleware');
const { isFirebaseEnabled, verifyFirebaseToken } = require('../services/firebase');

// ---- register / login / logout
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', 12); // keeps login timing similar for unknown emails
const regenerate = req => new Promise((ok, no) => req.session.regenerate(e => e ? no(e) : ok()));
const saveSession = req => new Promise((ok, no) => req.session.save(e => e ? no(e) : ok()));
async function startSession(req, user) { // new session id on login prevents session fixation
  await regenerate(req);
  req.session.userId = String(user._id);
  req.session.csrf = newToken();
  await saveSession(req);
}

router.post('/auth/register', limiters.auth, asyncHandler(async (req, res) => {
  const name = v.str(req.body.name, 'name', { required: true, max: 100 });
  const email = v.email(req.body.email), password = v.password(req.body.password);
  if (await User.exists({ email })) throw new HttpError(409, 'This email is already registered.');
  const user = await User.create({ email, fullName: name, passwordHash: await bcrypt.hash(password, 12) }); // role is never taken from the request
  await startSession(req, user);
  res.status(201).json({ user: userDTO(user), csrf: req.session.csrf });
}));

router.post('/auth/login', limiters.auth, asyncHandler(async (req, res) => {
  const email = v.email(req.body.email);
  if (typeof req.body.password !== 'string') throw new HttpError(400, 'password: is required');
  const user = await User.findOne({ email }).select('+passwordHash');
  const hasHash = Boolean(user && user.passwordHash);
  const ok = await bcrypt.compare(req.body.password, hasHash ? user.passwordHash : DUMMY_HASH);
  if (!user || !hasHash || !ok || !user.isActive) throw new HttpError(401, 'Invalid email or password.'); // same message for every failure
  if (v.bool(req.body.adminOnly) && user.role !== 'admin') throw new HttpError(403, 'This account does not have administrator access.');
  user.lastLoginAt = new Date(); await user.save();
  await startSession(req, user);
  res.json({ user: userDTO(user), csrf: req.session.csrf });
}));

// ---- Firebase Auth (Google Sign-In popup on the client -> verified ID token here -> same MongoDB session)
router.post('/auth/firebase', limiters.auth, asyncHandler(async (req, res) => {
  const cfg = req.app.locals.cfg;
  if (!isFirebaseEnabled(cfg)) throw new HttpError(503, 'Firebase sign-in is not configured yet.');
  const idToken = v.str(req.body.idToken, 'idToken', { required: true, max: 4096 });
  let profile;
  try { profile = await verifyFirebaseToken(idToken, cfg.firebase.projectId); }
  catch (e) { console.warn('[firebase] token rejected:', e.message); throw new HttpError(401, 'Invalid or expired sign-in token. Please try again.'); }

  let user = await User.findOne({ firebaseUid: profile.uid }).select('+firebaseUid +passwordHash');
  const adminOnly = v.bool(req.body.adminOnly);
  let isNew = false;
  if (!user) {
    user = await User.findOne({ email: profile.email }).select('+firebaseUid +passwordHash');
    if (user) {
      if (adminOnly && user.role !== 'admin') throw new HttpError(403, 'This account does not have administrator access.');
      if (user.firebaseUid && user.firebaseUid !== profile.uid) throw new HttpError(409, 'This email is already linked to another sign-in account.');
      user.firebaseUid = profile.uid;
      if (!user.fullName && profile.name) user.fullName = profile.name;
      if (profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
    } else {
      if (adminOnly) throw new HttpError(403, 'This account does not have administrator access.');
      isNew = true;
      user = new User({
        email: profile.email,
        fullName: profile.name || profile.email.split('@')[0],
        avatarUrl: profile.avatarUrl || '',
        authProvider: profile.provider === 'firebase' ? 'firebase' : 'google',
        firebaseUid: profile.uid
      }); // role defaults to 'user'
    }
  } else if (profile.avatarUrl && user.avatarUrl !== profile.avatarUrl) {
    user.avatarUrl = profile.avatarUrl;
  }
  if (!user.isActive) throw new HttpError(403, 'This account is currently disabled.');
  if (adminOnly && user.role !== 'admin') throw new HttpError(403, 'This account does not have administrator access.');
  user.lastLoginAt = new Date();
  await user.save();
  await startSession(req, user);
  res.json({ user: userDTO(user), csrf: req.session.csrf, isNew });
}));

const clearSessionCookie = (req, res) => res.clearCookie('sys.sid', { httpOnly: true, sameSite: 'lax', secure: Boolean(req.app.locals.cfg && req.app.locals.cfg.isProd) });

router.post('/auth/logout', (req, res, next) => {
  req.session.destroy(err => { if (err) return next(err); clearSessionCookie(req, res); res.json({ ok: true }); });
});

// ---- profile, saved schemes, delete account
router.put('/profile', requireLogin, asyncHandler(async (req, res) => {
  const name = v.str(req.body.name, 'name', { max: 100 });
  const lang = v.oneOf(req.body.lang, 'language', ['en', 'hi']);
  const p = parseProfile(req.body.profile);
  if (name) req.user.fullName = name;
  if (lang) req.user.preferredLanguage = lang;
  req.user.profile = compact(p); // replace: blank fields are cleared
  await req.user.save();
  res.json({ user: userDTO(req.user) });
}));

async function setSaved(req, res, save) {
  const id = v.id(req.params.id);
  if (!(await Scheme.exists({ _id: id, isPublished: true }))) throw new HttpError(404, 'Scheme not found'); // MongoDB has no foreign keys: check first
  const has = req.user.savedSchemes.some(x => String(x.schemeId) === id);
  if (save && !has) req.user.savedSchemes.push({ schemeId: id });
  if (!save && has) req.user.savedSchemes = req.user.savedSchemes.filter(x => String(x.schemeId) !== id);
  await req.user.save();
  res.json({ saved: req.user.savedSchemes.map(x => String(x.schemeId)) });
}
router.post('/schemes/:id/save', requireLogin, asyncHandler((req, res) => setSaved(req, res, true)));
router.post('/schemes/:id/unsave', requireLogin, asyncHandler((req, res) => setSaved(req, res, false)));

router.delete('/account', requireLogin, asyncHandler(async (req, res, next) => {
  const u = await User.findById(req.user._id).select('+passwordHash');
  if (u.passwordHash) {
    if (typeof req.body.password !== 'string' || !(await bcrypt.compare(req.body.password, u.passwordHash))) throw new HttpError(403, 'Password is not correct.');
  } else {
    if (typeof req.body.confirm !== 'string' || req.body.confirm.trim().toUpperCase() !== 'DELETE') throw new HttpError(403, 'Please type DELETE to confirm.');
  }
  await Promise.all([EligibilityCheck.deleteMany({ userId: u._id }), RecommendationHistory.deleteMany({ userId: u._id }), User.deleteOne({ _id: u._id })]);
  req.session.destroy(err => { if (err) return next(err); clearSessionCookie(req, res); res.json({ ok: true }); });
}));

module.exports = router;
