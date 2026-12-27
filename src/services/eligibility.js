// eligibility.js: the decision-making core. Rules decide eligibility; ranking orders schemes; neither uses AI or machine learning.
// Per criterion: MATCHED | NOT_MET | UNKNOWN. Overall precedence: UNABLE, NOT_MET, MORE_INFO, MATCHED.

// ---------------------------------------------------------------- 1. engine: evaluate one scheme against a profile
// Per criterion: MATCHED | NOT_MET | UNKNOWN. Overall precedence: UNABLE, then NOT_MET, then MORE_INFO, then MATCHED.

function ageFromDob(dob, today = new Date()) {
  if (!dob) return undefined;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return undefined;
  let a = today.getUTCFullYear() - b.getUTCFullYear();
  const m = today.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < b.getUTCDate())) a--;
  return a;
}

// A missing value is "not provided", never "no" or "not applicable".
function profileValue(profile, key, today) {
  if (key === 'age') return ageFromDob(profile.dateOfBirth, today);
  const v = profile[key];
  if (v === undefined || v === null || v === '') return undefined;
  return key === 'annualFamilyIncome' ? Number(v) : v;
}

function compare(rule, value) {
  switch (rule.operator) {
    case 'EQ': return value === rule.valueText;
    case 'IN': return (rule.valueList || []).includes(value);
    case 'NOT_IN': return !(rule.valueList || []).includes(value);
    case 'LTE': return value <= rule.valueMax;
    case 'GTE': return value >= rule.valueMin;
    case 'BETWEEN': return value >= rule.valueMin && value <= rule.valueMax;
    default: return false;
  }
}

function evaluateScheme(scheme, profile = {}, today = new Date()) {
  const rules = scheme.eligibilityRules || [];
  if (!scheme.rulesComplete || !rules.length || scheme.verificationStatus === 'needs_verification') {
    return { overall: 'UNABLE', items: [], missing: [] };
  }
  const items = rules.map(rule => {
    const value = rule.operator === 'NOTE' ? undefined : profileValue(profile, rule.criterionKey, today);
    const status = (rule.operator === 'NOTE' || value === undefined) ? 'UNKNOWN' : (compare(rule, value) ? 'MATCHED' : 'NOT_MET');
    return { rule, value, status };
  });
  const mandatory = items.filter(i => i.rule.isMandatory !== false);
  const overall = mandatory.some(i => i.status === 'NOT_MET') ? 'NOT_MET'
    : mandatory.some(i => i.status === 'UNKNOWN') ? 'MORE_INFO' : 'MATCHED';
  const missing = [...new Set(items.filter(i => i.value === undefined && i.rule.operator !== 'NOTE').map(i => i.rule.criterionKey))];
  return { overall, items, missing };
}

// ---------------------------------------------------------------- 2. ranker: score = relevance (0-40) + eligibility (0-40) + completeness (0-20); internal only, never shown as a percentage
// score = relevance (0-40) + eligibility (0-40) + completeness (0-20)

const isOverdue = (s, today = new Date()) => {
  if (!s.lastVerifiedDate) return false;
  const next = new Date(s.lastVerifiedDate); next.setUTCDate(next.getUTCDate() + (s.reviewIntervalDays || 180));
  return next < today;
};

function relevance(intent, s) {
  const base = intent.category ? (intent.category === s.category ? 25 : 0) : 20; // no stated intent: neutral baseline
  const hay = (s.name + ' ' + (s.keywords || []).join(' ')).toLowerCase();
  const hits = (intent.words || []).filter(w => hay.includes(w)).length;
  return base + Math.min(15, hits * 5);
}
function eligibilityPoints(e) {
  if (e.overall === 'MATCHED') return 40;
  if (e.overall === 'MORE_INFO') { const ok = e.items.filter(i => i.status === 'MATCHED').length; return 15 + 15 * ok / (e.items.length || 1); }
  return e.overall === 'UNABLE' ? 10 : 0;
}
function completeness(s, today) {
  const parts = [s.description, s.benefits, s.documentsRequired, s.applicationSteps, s.officialUrl]
    .filter(f => Array.isArray(f) ? f.length : f).length * 2;
  return parts + (s.verificationStatus === 'verified' ? (isOverdue(s, today) ? 4 : 10) : 0);
}
function assignLabel(e, total, s, rel, today) {
  if (e.overall === 'NOT_MET') return 'Criteria not met';
  if (e.overall === 'MATCHED' && s.verificationStatus === 'verified' && !isOverdue(s, today) && total >= 70) return 'Strong potential match'; // never when any criterion is UNKNOWN
  if (rel < 20 || e.overall === 'UNABLE') return 'Lower-priority alternative';
  return 'Potential match requiring additional information';
}

function rankSchemes(profile, intent, schemes, today = new Date()) {
  return schemes.filter(s => s.isPublished !== false).map(scheme => {
    const eligibility = evaluateScheme(scheme, profile, today);
    const rel = relevance(intent, scheme), total = Math.round(rel + eligibilityPoints(eligibility) + completeness(scheme, today));
    return { scheme, eligibility, score: total, label: assignLabel(eligibility, total, scheme, rel, today) };
  }).sort((a, b) => b.score - a.score);
}

// "Criteria not met" schemes are never recommended; they only appear on their own result page.
function recommend(profile, intent, schemes, today) {
  const ranked = rankSchemes(profile, intent, schemes, today).filter(r => r.label !== 'Criteria not met');
  return { main: ranked.filter(r => r.label !== 'Lower-priority alternative'), other: ranked.filter(r => r.label === 'Lower-priority alternative') };
}

// ---------------------------------------------------------------- 3. check: full explained result for one scheme
function checkScheme(scheme, profile, otherSchemes, today = new Date()) {
  const e = evaluateScheme(scheme, profile, today);
  const items = e.items.map(i => ({
    criterionKey: i.rule.criterionKey,
    description: i.rule.description,
    mandatory: i.rule.isMandatory !== false,
    status: i.status,
    userValue: i.rule.operator === 'NOTE' || i.value === undefined ? null : (i.rule.criterionKey === 'age' ? ageFromDob(profile.dateOfBirth, today) : i.value)
  }));
  const alternatives = recommend(profile, { category: scheme.category }, otherSchemes, today).main.slice(0, 3)
    .map(r => ({ id: String(r.scheme._id || r.scheme.id), name: r.scheme.name }));
  return {
    overall: e.overall, items, missing: e.missing,
    source: { url: scheme.officialUrl || '', status: scheme.verificationStatus, lastVerifiedDate: scheme.lastVerifiedDate || null },
    alternatives,
    disclaimer: 'Initial assessment only. It is not an official decision. Check the official source.'
  };
}

module.exports = { evaluateScheme, ageFromDob, profileValue, compare, rankSchemes, recommend, isOverdue, relevance, completeness, checkScheme };
