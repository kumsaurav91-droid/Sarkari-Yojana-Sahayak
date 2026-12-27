const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
// Project-level checks: seed data, page assets, and that the browser's copy of the vocabularies matches the server's.

// ---- seed data
const L = require('../src/lists');
const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'schemes.seed.json'), 'utf8'));
test('seed has 25 unique schemes with valid vocabulary and an official link', () => {
  assert.equal(rows.length, 25); assert.equal(new Set(rows.map(r => r.slug)).size, 25);
  for (const r of rows) {
    assert.ok(L.CATEGORIES.includes(r.category), r.name); assert.ok(L.STATUSES.includes(r.verificationStatus), r.name);
    assert.match(r.officialUrl, /^https:\/\//, r.name); r.targetGroups.forEach(t => assert.ok(L.TARGETS.includes(t), r.name + ' ' + t));
    for (const x of r.eligibilityRules) { assert.ok(L.CRITERION_KEYS.includes(x.criterionKey), r.name + ' ' + x.criterionKey); assert.ok(L.OPERATORS.includes(x.operator)); assert.ok(x.description); }
  }
});
test('no seeded record claims to be verified before a human checks it', () => rows.forEach(r => { assert.notEqual(r.verificationStatus, 'verified', r.name); assert.equal(r.lastVerifiedDate, null); }));
test('helplines and extra official links are well formed', () => rows.forEach(r => { for (const l of r.references || []) { assert.ok(l.label, r.name); assert.match(l.url, /^https:\/\//, r.name + ' ' + l.label); } }));
test('researched schemes carry a verification note and are still not marked verified', () => {
  for (const frag of ['Kisan Samman', 'Ayushman', 'Ujjwala']) { const r = rows.find(x => x.name.includes(frag)); assert.ok(r.helpline !== undefined && r.references.length >= 2, frag); assert.match(r.notes, /Cross-checked/); assert.equal(r.verificationStatus, 'under_review'); }
});
test('every seeded scheme evaluates without error', () => {
  const { evaluateScheme } = require('../src/services/eligibility');
  for (const r of rows) assert.ok(['MATCHED', 'NOT_MET', 'MORE_INFO', 'UNABLE'].includes(evaluateScheme(r, { educationLevel: 'Undergraduate' }).overall));
});

// ---- pages
// Static checks on the pages: every script and stylesheet a page loads exists, and no page uses inline handlers (they would break the CSP).
const pub = path.join(__dirname, '..', 'public');
const pages = fs.readdirSync(pub).filter(f => f.endsWith('.html'));
test('there are 19 pages', () => assert.equal(pages.length, 19));
for (const p of pages) test(p + ': assets exist, no inline handlers', () => {
  const h = fs.readFileSync(path.join(pub, p), 'utf8');
  for (const m of h.matchAll(/(?:src|href)="((?:js|css|img)\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(pub, m[1])), m[1]);
  assert.ok(!/\son[a-z]+="/i.test(h), 'inline event handler found');
  assert.ok(!/<script>[^<]/.test(h), 'inline script found');
});
test('JS files do not use inline handlers either', () => {
  for (const f of fs.readdirSync(path.join(pub, 'js', 'pages'))) assert.ok(!/\son(click|submit|change|input)="/.test(fs.readFileSync(path.join(pub, 'js', 'pages', f), 'utf8')), f);
});

test('every page loads config.js, core.js and ui.js', () => {
  for (const p of pages) { const h = fs.readFileSync(path.join(pub, p), 'utf8'); for (const s of ['config', 'core', 'ui']) assert.ok(h.includes(`js/${s}.js`), p + ' misses ' + s + '.js'); }
});
test('pages that share a script are all registered in it', () => {
  const dispatch = { 'auth.js': ['login', 'register'], 'eligibility.js': ['eligibility', 'recommendations'], 'info.js': ['faq', 'how-it-works'] };
  for (const [file, keys] of Object.entries(dispatch)) { const s = fs.readFileSync(path.join(pub, 'js', 'pages', file), 'utf8'); for (const k of keys) { assert.ok(s.includes(`'${k}'`), file + ' misses ' + k); assert.ok(fs.readFileSync(path.join(pub, k + '.html'), 'utf8').includes(`data-page="${k}"`)); } }
});

// ---- vocabulary sync
// The browser keeps its own copy of the vocabularies (to draw dropdowns). This test makes sure the copy never drifts from the server.
const full = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8');
const src = full.slice(full.indexOf('// @@constants-start'), full.indexOf('// @@constants-end'));
const C = vm.runInNewContext(src + ';({CATS,OPT,RULE_KEYS})');
test('client categories match server', () => assert.deepEqual(C.CATS, L.CATEGORIES));
test('client dropdown lists match server', () => {
  assert.deepEqual(C.OPT.state, L.STATES); assert.deepEqual(C.OPT.educationLevel, L.EDUCATION);
  assert.deepEqual(C.OPT.occupation, L.OCCUPATION); assert.deepEqual(C.OPT.gender, L.GENDER); assert.deepEqual(C.OPT.target, L.TARGETS);
});
test('client rule keys match server criterion keys', () => assert.deepEqual(C.RULE_KEYS, L.CRITERION_KEYS));
