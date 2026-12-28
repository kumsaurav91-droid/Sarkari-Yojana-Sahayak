// schemes.js: everything about discovering schemes. Page bootstrap, scheme list/detail, eligibility check, recommendations and history.
// The server owns every decision; the browser only displays the result.
const router = require('express').Router();
const { Scheme, EligibilityCheck, RecommendationHistory, SiteSettings } = require('../models');
const { v, HttpError, asyncHandler, schemeDTO, userDTO, profileForEngine, siteImagesDTO, iso, parseProfile, compact } = require('../utils');
const { ensureCsrf, requireLogin } = require('../middleware');
const { evaluateScheme, checkScheme, recommend } = require('../services/eligibility');
const { publicFirebaseConfig } = require('../services/firebase');
const L = require('../lists');

// ---- bootstrap: CSRF token, current user and published schemes for the page
router.get('/bootstrap', asyncHandler(async (req, res) => {
  const csrf = ensureCsrf(req);
  const [schemes, settings] = await Promise.all([
    Scheme.find({ isPublished: true }).sort({ name: 1 }).lean(),
    SiteSettings.findOne({ key: 'default' }).lean()
  ]);
  const elig = {};
  if (req.user) { const p = profileForEngine(req.user.profile); schemes.forEach(s => { elig[String(s._id)] = evaluateScheme(s, p).overall; }); }
  res.json({ csrf, user: req.user ? userDTO(req.user) : null, firebase: publicFirebaseConfig(req.app.locals.cfg), siteImages: siteImagesDTO(settings), schemes: schemes.map(schemeDTO), elig });
}));

// ---- scheme list and detail (published only)
router.get('/schemes', asyncHandler(async (req, res) => {
  const category = v.oneOf(req.query.category, 'category', L.CATEGORIES);
  const q = v.str(req.query.q, 'q', { max: 80 }).toLowerCase();
  const filter = { isPublished: true }; if (category) filter.category = category;
  let list = await Scheme.find(filter).sort({ name: 1 }).lean();
  if (q) list = list.filter(s => (s.name + ' ' + (s.keywords || []).join(' ') + ' ' + (s.description || '')).toLowerCase().includes(q));
  res.json({ schemes: list.map(schemeDTO) });
}));
router.get('/schemes/:id', asyncHandler(async (req, res) => {
  const s = await Scheme.findOne({ _id: v.id(req.params.id), isPublished: true }).lean();
  if (!s) throw new HttpError(404, 'Scheme not found');
  res.json({ scheme: schemeDTO(s) });
}));

// ---- eligibility check
// Anonymous users can run a check (nothing is saved). Logged-in users get it saved to their history.

router.post('/eligibility/check/:id', asyncHandler(async (req, res) => {
  const scheme = await Scheme.findOne({ _id: v.id(req.params.id), isPublished: true }).lean();
  if (!scheme) throw new HttpError(404, 'Scheme not found');
  const answers = compact(parseProfile(req.body.answers));
  const stored = req.user ? profileForEngine(req.user.profile) : {};
  const profile = { ...compact(stored), ...answers };
  const others = (await Scheme.find({ isPublished: true }).lean()).filter(x => String(x._id) !== String(scheme._id)); // not { $ne }: see note in admin.js
  const result = checkScheme(scheme, profile, others);
  if (req.user) {
    await EligibilityCheck.create({ userId: req.user._id, schemeId: scheme._id, schemeName: scheme.name, overallStatus: result.overall, resultDetail: result.items, profileUsed: answers, schemeVerifiedOn: scheme.lastVerifiedDate });
    if (v.bool(req.body.saveToProfile)) { req.user.profile = compact({ ...stored, ...answers }); await req.user.save(); }
  }
  res.json(result);
}));

// ---- recommendations
const row = r => ({ id: String(r.scheme._id), name: r.scheme.name, category: r.scheme.category, label: r.label,
  reasons: r.eligibility.items.map(i => ({ key: i.rule.criterionKey, status: i.status })) }); // the numeric score is internal and never sent

router.post('/recommendations', requireLogin, asyncHandler(async (req, res) => {
  const category = v.oneOf(req.body.category, 'category', L.CATEGORIES) || null;
  const schemes = await Scheme.find({ isPublished: true }).lean();
  const { main, other } = recommend(profileForEngine(req.user.profile), { category }, schemes);
  const out = { main: main.map(row), other: other.slice(0, 6).map(row) };
  await RecommendationHistory.create({ userId: req.user._id, intentSummary: category || 'All categories', results: [...main, ...other].slice(0, 8).map(r => ({ schemeId: r.scheme._id, name: r.scheme.name, label: r.label })) });
  res.json(out);
}));

// ---- history (own data only)
router.get('/history/eligibility', requireLogin, asyncHandler(async (req, res) => {
  const rows = await EligibilityCheck.find({ userId: req.user._id }).sort({ checkedAt: -1 }).limit(100).lean();
  res.json({ checks: rows.map(c => ({ schemeId: String(c.schemeId), name: c.schemeName, overall: c.overallStatus, at: iso(c.checkedAt), verifiedOn: iso(c.schemeVerifiedOn) })) });
}));
router.get('/history/recommendations', requireLogin, asyncHandler(async (req, res) => {
  const rows = await RecommendationHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ runs: rows.map(r => ({ at: iso(r.createdAt), intent: r.intentSummary, items: r.results.map(i => ({ id: String(i.schemeId), name: i.name, label: i.label })) })) });
}));

module.exports = router;
