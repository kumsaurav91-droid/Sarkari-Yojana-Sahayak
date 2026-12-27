// auth.js: accounts. Register/login/logout, own profile, saved schemes and account deletion.
// Every query uses req.user from the session, never an id sent by the browser.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { User, Scheme, EligibilityCheck, RecommendationHistory } = require('../models');
const { v, HttpError, asyncHandler, userDTO, parseProfile, compact } = require('../utils');
const { newToken, limiters, requireLogin } = require('../middleware');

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
  const ok = await bcrypt.compare(req.body.password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok || !user.isActive) throw new HttpError(401, 'Invalid email or password.'); // same message for every failure
  user.lastLoginAt = new Date(); await user.save();
  await startSession(req, user);
  res.json({ user: userDTO(user), csrf: req.session.csrf });
}));

router.post('/auth/logout', (req, res, next) => {
  req.session.destroy(err => { if (err) return next(err); res.clearCookie('sys.sid'); res.json({ ok: true }); });
});

// ---- profile, saved schemes, delete account
router.put('/profile', requireLogin, asyncHandler(async (req, res) => {
  const name = v.str(req.body.name, 'name', { max: 100 });
  const p = parseProfile(req.body.profile);
  if (name) req.user.fullName = name;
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
  if (typeof req.body.password !== 'string' || !(await bcrypt.compare(req.body.password, u.passwordHash))) throw new HttpError(403, 'Password is not correct.');
  await Promise.all([EligibilityCheck.deleteMany({ userId: u._id }), RecommendationHistory.deleteMany({ userId: u._id }), User.deleteOne({ _id: u._id })]);
  req.session.destroy(err => { if (err) return next(err); res.clearCookie('sys.sid'); res.json({ ok: true }); });
}));

module.exports = router;
