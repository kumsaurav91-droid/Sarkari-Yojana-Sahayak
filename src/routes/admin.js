// admin.js: scheme management, verification log, review queue, users and messages. Every route needs requireAdmin on the server.
const router = require('express').Router();
const { Scheme, User, Message, VerificationLog, EligibilityCheck, RecommendationHistory, SiteSettings } = require('../models');
const { v, HttpError, asyncHandler, schemeDTO, siteImagesDTO, iso, slugify } = require('../utils');
const { requireAdmin } = require('../middleware');
const L = require('../lists');

router.use(requireAdmin); // this router is mounted at /api/admin only

const lines = (x, f) => (Array.isArray(x) ? x : []).map(s => v.str(s, f, { max: 600 })).filter(Boolean).slice(0, 40);
function parseRules(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 30).map((r, i) => {
    const f = `rule ${i + 1}`, operator = v.oneOf(r.op, f + ' operator', L.OPERATORS, { optional: false });
    const out = { criterionKey: v.oneOf(r.k, f + ' criterion', L.CRITERION_KEYS, { optional: false }), operator, isMandatory: r.mand !== false, description: v.str(r.desc, f + ' text', { required: true, max: 400 }) };
    if (operator === 'EQ') out.valueText = v.str(r.val, f + ' value', { required: true, max: 100 });
    if (operator === 'IN' || operator === 'NOT_IN') { out.valueList = lines(r.list, f + ' list'); if (!out.valueList.length) throw new HttpError(400, f + ': list is required'); }
    if (operator === 'LTE') out.valueMax = v.num(r.max, f + ' max', { optional: false });
    if (operator === 'GTE') out.valueMin = v.num(r.min, f + ' min', { optional: false });
    if (operator === 'BETWEEN') {
      out.valueMin = v.num(r.min, f + ' min', { optional: false });
      out.valueMax = v.num(r.max, f + ' max', { optional: false });
      if (out.valueMin > out.valueMax) throw new HttpError(400, f + ': min cannot be greater than max');
    }
    return out;
  });
}
function parseScheme(b) {
  const status = v.oneOf(b.status, 'status', L.STATUSES, { optional: false });
  const faq = (Array.isArray(b.faq) ? b.faq : []).slice(0, 30).map(p => ({ question: v.str(p[0], 'faq question', { max: 300 }), answer: v.str(p[1], 'faq answer', { max: 1000 }) })).filter(f => f.question && f.answer);
  return {
    name: v.str(b.name, 'name', { required: true, max: 200 }),
    category: v.oneOf(b.cat, 'category', L.CATEGORIES, { optional: false }),
    description: v.str(b.summary, 'description', { max: 1500 }), amount: v.str(b.amount, 'amount', { max: 200 }),
    deadline: v.date(b.deadline, 'deadline') || null,
    targetGroups: (Array.isArray(b.target) ? b.target : []).filter(t => L.TARGETS.includes(t)),
    benefits: lines(b.benefits, 'benefits'), documentsRequired: lines(b.docs, 'documents'), applicationSteps: lines(b.steps, 'steps'), faq,
    officialUrl: v.url(b.url, 'official URL'),
    bannerUrl: v.imgUrl(b.bannerUrl, 'banner image URL'),
    helpline: v.str(b.helpline, 'helpline', { max: 200 }),
    ministry: v.str(b.ministry, 'ministry', { max: 200 }), launched: v.str(b.launched, 'launched', { max: 100 }),
    overview: v.str(b.overview, 'overview', { max: 3000 }), whoFor: lines(b.whoFor, 'who can apply'), keyPoints: lines(b.keyPoints, 'good to know'),
    references: (Array.isArray(b.refs) ? b.refs : []).slice(0, 12).map(r => ({ label: v.str(r && r.label, 'link label', { required: true, max: 120 }), url: v.url(r && r.url, 'link URL') })).filter(r => r.url),
    keywords: [...new Set(v.str(b.kw, 'keywords', { max: 400 }).toLowerCase().split(/\s+/).filter(Boolean))],
    eligibilityRules: parseRules(b.rules), rulesComplete: v.bool(b.complete),
    verificationStatus: status, lastVerifiedDate: v.date(b.verified, 'last verified date') || null,
    reviewIntervalDays: v.num(b.interval, 'review interval', { min: 1, max: 1000 }) || 180, isPublished: v.bool(b.pub), isFeatured: v.bool(b.featured)
  };
}
async function uniqueSlug(name) { const base = slugify(name) || 'scheme'; let s = base, n = 2; while (await Scheme.exists({ slug: s })) s = `${base}-${n++}`; return s; }
const log = (req, scheme, action, oldStatus, note) => VerificationLog.create({ schemeId: scheme._id, schemeName: scheme.name, adminId: req.user._id, adminName: req.user.fullName || req.user.email, action, oldStatus, newStatus: scheme.verificationStatus, sourceUrlChecked: scheme.officialUrl, note });

// Date/negation filters are done in JavaScript (25 records). Mongoose's sanitizeFilter, which blocks injection, also rewrites our own $ne/$lt/$or.
const needsReview = (s, now = new Date()) => s.verificationStatus !== 'verified' || (s.nextReviewDate && s.nextReviewDate < now);
router.get('/summary', asyncHandler(async (req, res) => {
  const now = new Date(), [list, users, msgs] = await Promise.all([Scheme.find().lean(), User.countDocuments(), Message.find({}, 'isRead').lean()]);
  const n = status => list.filter(s => s.verificationStatus === status).length;
  res.json({ total: list.length, verified: n('verified'), underReview: n('under_review'), needsVerification: n('needs_verification'), overdue: list.filter(s => s.nextReviewDate && s.nextReviewDate < now).length, users, messages: msgs.length, unreadMessages: msgs.filter(m => !m.isRead).length });
}));
router.get('/schemes', asyncHandler(async (req, res) => { res.json({ schemes: (await Scheme.find().sort({ name: 1 }).lean()).map(schemeDTO) }); }));
router.get('/review-queue', asyncHandler(async (req, res) => {
  const list = (await Scheme.find().sort({ name: 1 }).lean()).filter(s => needsReview(s));
  res.json({ schemes: list.map(schemeDTO) });
}));
router.get('/schemes/:id', asyncHandler(async (req, res) => {
  const s = await Scheme.findById(v.id(req.params.id)).lean(); if (!s) throw new HttpError(404, 'Scheme not found');
  res.json({ scheme: schemeDTO(s) });
}));
router.post('/schemes', asyncHandler(async (req, res) => {
  const data = parseScheme(req.body); data.slug = await uniqueSlug(data.name);
  if (data.verificationStatus === 'verified' && !data.lastVerifiedDate) data.lastVerifiedDate = new Date();
  const s = await Scheme.create(data); await log(req, s, 'created', '', v.str(req.body.note, 'note', { max: 400 }));
  res.status(201).json({ scheme: schemeDTO(s) });
}));
router.put('/schemes/:id', asyncHandler(async (req, res) => {
  const s = await Scheme.findById(v.id(req.params.id)); if (!s) throw new HttpError(404, 'Scheme not found');
  const old = s.verificationStatus, data = parseScheme(req.body);
  if (data.verificationStatus === 'verified' && !data.lastVerifiedDate) data.lastVerifiedDate = new Date();
  s.set(data); await s.save(); // pre-save recalculates nextReviewDate
  const action = s.verificationStatus === 'outdated' && old !== 'outdated' ? 'marked_outdated' : s.verificationStatus === 'verified' && old !== 'verified' ? 'verified' : 'edited';
  await log(req, s, action, old, v.str(req.body.note, 'note', { max: 400 }));
  res.json({ scheme: schemeDTO(s) });
}));
router.post('/schemes/:id/publish', asyncHandler(async (req, res) => { // schemes are never hard-deleted: unpublish keeps history valid
  const s = await Scheme.findById(v.id(req.params.id)); if (!s) throw new HttpError(404, 'Scheme not found');
  s.isPublished = v.bool(req.body.publish); await s.save();
  await log(req, s, 'edited', s.verificationStatus, s.isPublished ? 'Published' : 'Unpublished');
  res.json({ scheme: schemeDTO(s) });
}));
router.post('/schemes/:id/featured', asyncHandler(async (req, res) => {
  const s = await Scheme.findById(v.id(req.params.id)); if (!s) throw new HttpError(404, 'Scheme not found');
  s.isFeatured = v.bool(req.body.featured); await s.save();
  res.json({ featured: s.isFeatured });
}));
router.get('/users', asyncHandler(async (req, res) => {
  const list = await User.find().sort({ createdAt: -1 }).lean();
  res.json({ users: list.map(u => ({ id: String(u._id), name: u.fullName || '', email: u.email, role: u.role, active: u.isActive, created: iso(u.createdAt) })) });
}));
router.post('/users/:id/toggle', asyncHandler(async (req, res) => {
  const id = v.id(req.params.id); if (id === String(req.user._id)) throw new HttpError(400, 'You cannot disable your own account.');
  const u = await User.findById(id); if (!u) throw new HttpError(404, 'User not found');
  u.isActive = !u.isActive; await u.save(); res.json({ active: u.isActive }); // roles are never changed through the API
}));
router.delete('/users/:id', asyncHandler(async (req, res) => {
  const id = v.id(req.params.id);
  if (id === String(req.user._id)) throw new HttpError(400, 'You cannot delete your own account.');
  const u = await User.findById(id); if (!u) throw new HttpError(404, 'User not found');
  await Promise.all([
    EligibilityCheck.deleteMany({ userId: u._id }),
    RecommendationHistory.deleteMany({ userId: u._id }),
    User.deleteOne({ _id: u._id })
  ]);
  res.json({ ok: true });
}));
router.get('/messages', asyncHandler(async (req, res) => {
  const list = await Message.find().sort({ createdAt: -1 }).limit(200).populate('schemeId', 'name').lean();
  res.json({ messages: list.map(m => ({ id: String(m._id), name: m.name, email: m.email, topic: m.topic, scheme: m.schemeId ? m.schemeId.name : '', text: m.text, read: Boolean(m.isRead), at: iso(m.createdAt) })) });
}));
router.post('/messages/:id/read', asyncHandler(async (req, res) => {
  const m = await Message.findById(v.id(req.params.id));
  if (!m) throw new HttpError(404, 'Message not found');
  m.isRead = v.bool(req.body.read);
  await m.save();
  res.json({ read: m.isRead });
}));
router.delete('/messages/:id', asyncHandler(async (req, res) => {
  const id = v.id(req.params.id);
  const del = await Message.deleteOne({ _id: id });
  if (!del.deletedCount) throw new HttpError(404, 'Message not found');
  res.json({ ok: true });
}));
router.get('/media', asyncHandler(async (req, res) => {
  const [settings, schemes] = await Promise.all([
    SiteSettings.findOne({ key: 'default' }).lean(),
    Scheme.find().sort({ name: 1 }).lean()
  ]);
  res.json({ siteImages: siteImagesDTO(settings), schemes: schemes.map(schemeDTO) });
}));
router.put('/media', asyncHandler(async (req, res) => {
  const parseMap = (obj, label) => {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const cat of L.CATEGORIES) {
        if (obj[cat] !== undefined) {
          const clean = v.imgUrl(obj[cat], `${label} (${cat})`);
          if (clean) out[cat] = clean;
        }
      }
    }
    return out;
  };
  let doc = await SiteSettings.findOne({ key: 'default' });
  if (!doc) doc = new SiteSettings({ key: 'default' });
  if (req.body.categories !== undefined) {
    doc.categoryImages = new Map(Object.entries(parseMap(req.body.categories, 'category image')));
    // Clear legacy category-level banner overrides when saving the unified Category images section
    if (req.body.banners === undefined) doc.bannerImages = new Map();
  }
  if (req.body.banners !== undefined) {
    doc.bannerImages = new Map(Object.entries(parseMap(req.body.banners, 'banner image')));
  }
  await doc.save();
  res.json({ siteImages: siteImagesDTO(doc) });
}));
router.put('/media/scheme/:id', asyncHandler(async (req, res) => {
  const s = await Scheme.findById(v.id(req.params.id));
  if (!s) throw new HttpError(404, 'Scheme not found');
  if (req.body.bannerUrl !== undefined) s.bannerUrl = v.imgUrl(req.body.bannerUrl, 'banner image URL');
  if (req.body.summary !== undefined) s.description = v.str(req.body.summary, 'short description', { max: 1500 });
  if (req.body.featured !== undefined) s.isFeatured = v.bool(req.body.featured);
  await s.save();
  res.json({ scheme: schemeDTO(s) });
}));
router.get('/logs', asyncHandler(async (req, res) => {
  const list = await VerificationLog.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ logs: list.map(l => ({ at: iso(l.createdAt), admin: l.adminName, name: l.schemeName, action: l.action, old: l.oldStatus, nw: l.newStatus, note: l.note })) });
}));
module.exports = router;
