// utils.js: small helpers used everywhere: errors, validators, profile parsing, browser JSON shapes (DTOs) and slugs.
const L = require('./lists');

// ---------------------------------------------------------------- errors and async wrapper
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; this.expose = true; }
}
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------------------------------------------------------------- input validators (each throws a safe 400)
const bad = (field, why) => { throw new HttpError(400, `${field}: ${why}`); };
const v = {
  str(x, field, { min = 0, max = 500, required = false } = {}) {
    if (x === undefined || x === null || x === '') { if (required) bad(field, 'is required'); return ''; }
    if (typeof x !== 'string') bad(field, 'must be text');
    const s = x.trim();
    if (required && !s) bad(field, 'is required');
    if (s.length < min) bad(field, `must be at least ${min} characters`);
    if (s.length > max) bad(field, `must be at most ${max} characters`);
    return s;
  },
  email(x) {
    const s = v.str(x, 'email', { required: true, max: 254 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) bad('email', 'is not valid');
    return s;
  },
  password(x) {
    if (typeof x !== 'string') bad('password', 'is required');
    if (x.length < 8 || x.length > 128) bad('password', 'must be 8 to 128 characters');
    if (!/[A-Za-z]/.test(x) || !/\d/.test(x)) bad('password', 'must contain a letter and a number');
    return x;
  },
  oneOf(x, field, list, { optional = true } = {}) {
    if (x === undefined || x === null || x === '') { if (optional) return undefined; bad(field, 'is required'); }
    if (typeof x !== 'string' || !list.includes(x)) bad(field, 'has an invalid value');
    return x;
  },
  num(x, field, { min = 0, max = 1e12, optional = true } = {}) {
    if (x === undefined || x === null || (typeof x === 'string' && !x.trim())) { if (optional) return undefined; bad(field, 'is required'); }
    const n = Number(x);
    if (!Number.isFinite(n) || n < min || n > max) bad(field, 'is not a valid number');
    return n;
  },
  date(x, field, { optional = true, past = false } = {}) {
    if (x === undefined || x === null || x === '') { if (optional) return undefined; bad(field, 'is required'); }
    if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) bad(field, 'must be a date (YYYY-MM-DD)');
    const d = new Date(x + 'T00:00:00.000Z');
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== x) bad(field, 'is not a valid date');
    if (past && d > new Date()) bad(field, 'cannot be in the future');
    return d;
  },
  id(x) {
    if (typeof x !== 'string' || !/^[a-f\d]{24}$/i.test(x)) throw new HttpError(404, 'Not found');
    return x;
  },
  url(x, field = 'url') {
    const s = v.str(x, field, { max: 500 });
    if (!s) return '';
    let u; try { u = new URL(s); } catch (e) { bad(field, 'is not a valid URL'); }
    if (!['http:', 'https:'].includes(u.protocol)) bad(field, 'must start with http or https');
    return s;
  },
  imgUrl(x, field = 'image URL') {
    const s = v.str(x, field, { max: 500 });
    if (!s) return '';
    if (/^img\/[a-z0-9/_-]+\.(?:jpg|jpeg|png|webp|svg|avif)$/i.test(s) && !s.includes('..')) return s;
    let u; try { u = new URL(s); } catch (e) { bad(field, 'must be an https:// URL or local img/ path'); }
    if (u.protocol !== 'https:') bad(field, 'must start with https://');
    return s;
  },
  bool: x => x === true || x === 'true' || x === 'on' || x === 1 || x === '1'
};

// ---------------------------------------------------------------- profile-shaped input (profile form, eligibility answers)
function parseProfile(p = {}) {
  if (typeof p !== 'object' || p === null || Array.isArray(p)) p = {};
  return {
    dateOfBirth: v.date(p.dateOfBirth, 'dateOfBirth', { past: true }),
    state: v.oneOf(p.state, 'state', L.STATES),
    educationLevel: v.oneOf(p.educationLevel, 'educationLevel', L.EDUCATION),
    occupation: v.oneOf(p.occupation, 'occupation', L.OCCUPATION),
    annualFamilyIncome: v.num(p.annualFamilyIncome, 'annualFamilyIncome', { min: 0, max: 1e9 }),
    gender: v.oneOf(p.gender, 'gender', L.GENDER),
    areaType: v.oneOf(p.areaType, 'areaType', L.AREA_TYPES),
    rationCard: v.oneOf(p.rationCard, 'rationCard', L.RATION_CARD),
    socialCategory: v.oneOf(p.socialCategory, 'socialCategory', L.SOCIAL_CATEGORIES),
    disabilityStatus: v.oneOf(p.disabilityStatus, 'disabilityStatus', L.DISABILITY_STATUS)
  };
}
const compact = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined));

// ---------------------------------------------------------------- database documents -> JSON for the browser
const iso = d => (d ? new Date(d).toISOString().slice(0, 10) : null);
const id = x => String(x._id || x.id);

function ruleDTO(r) {
  return { k: r.criterionKey, op: r.operator, mand: r.isMandatory !== false, desc: r.description, val: r.valueText, list: r.valueList && r.valueList.length ? r.valueList : undefined, min: r.valueMin, max: r.valueMax };
}
function schemeDTO(s) {
  return {
    id: id(s), slug: s.slug, name: s.name, cat: s.category, summary: s.description || '', amount: s.amount || '', deadline: iso(s.deadline) || '',
    target: s.targetGroups || [], st: s.availableIn || 'All India', benefits: s.benefits || [], docs: s.documentsRequired || [], steps: s.applicationSteps || [],
    faq: (s.faq || []).map(f => [f.question, f.answer]), url: s.officialUrl || '', bannerUrl: s.bannerUrl || '', kw: (s.keywords || []).join(' '), helpline: s.helpline || '', ministry: s.ministry || '', launched: s.launched || '', overview: s.overview || '', whoFor: s.whoFor || [], keyPoints: s.keyPoints || [], refs: (s.references || []).map(r => ({ label: r.label, url: r.url })),
    status: s.verificationStatus, verified: iso(s.lastVerifiedDate), interval: s.reviewIntervalDays || 180, nextReview: iso(s.nextReviewDate),
    pub: !!s.isPublished, featured: !!s.isFeatured, complete: !!s.rulesComplete, rules: (s.eligibilityRules || []).map(ruleDTO), notes: s.notes || ''
  };
}
function profileDTO(p = {}) {
  return {
    dateOfBirth: iso(p.dateOfBirth) || '', state: p.state || '', educationLevel: p.educationLevel || '',
    occupation: p.occupation || '', annualFamilyIncome: p.annualFamilyIncome ?? '', gender: p.gender || '',
    areaType: p.areaType || '', rationCard: p.rationCard || '', socialCategory: p.socialCategory || '', disabilityStatus: p.disabilityStatus || ''
  };
}
function userDTO(u) {
  return {
    id: id(u), name: u.fullName || '', email: u.email, role: u.role, lang: u.preferredLanguage || 'en',
    avatarUrl: u.avatarUrl || '',
    authProvider: u.authProvider || 'local',
    hasPassword: u.authProvider !== 'google' || Boolean(u.passwordHash),
    profile: profileDTO(u.profile), saved: (u.savedSchemes || []).map(x => String(x.schemeId))
  };
}
// profile object used by the engine (Date + numbers), from a stored user profile
const profileForEngine = (p = {}) => ({ dateOfBirth: p.dateOfBirth, state: p.state, educationLevel: p.educationLevel, occupation: p.occupation, annualFamilyIncome: p.annualFamilyIncome, gender: p.gender });

// ---------------------------------------------------------------- URL slug
const slugify = name => String(name).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);

// ---------------------------------------------------------------- sanitising: strips $-operators and prototype-pollution keys
const BAD = /^\$|\.|^(__proto__|constructor|prototype)$/;
function clean(x, depth = 0) {
  if (depth > 8) return undefined;
  if (Array.isArray(x)) return x.map(i => clean(i, depth + 1));
  if (x && typeof x === 'object') {
    const out = {};
    for (const k of Object.keys(x)) if (!BAD.test(k)) out[k] = clean(x[k], depth + 1);
    return out;
  }
  return x;
}

function siteImagesDTO(doc) {
  const toPlain = m => {
    const out = {};
    if (!m) return out;
    const entries = m instanceof Map ? [...m.entries()] : Object.entries(m);
    for (const [k, val] of entries) if (L.CATEGORIES.includes(k) && typeof val === 'string' && val.trim()) out[k] = val.trim();
    return out;
  };
  return { categories: toPlain(doc && doc.categoryImages), banners: toPlain(doc && doc.bannerImages) };
}

module.exports = { HttpError, asyncHandler, v, parseProfile, compact, schemeDTO, userDTO, profileDTO, profileForEngine, siteImagesDTO, iso, slugify, clean };
