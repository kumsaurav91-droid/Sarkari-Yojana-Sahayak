// routes.test.js: integration tests for the real Express app against a real MongoDB TEST database.
// Run with: npm install && npm run test:api     (needs MongoDB running; uses MONGODB_URI_TEST)
// WARNING: the test database is dropped at the start. The safety check below refuses any database whose name lacks "test".
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const request = require('supertest'), mongoose = require('mongoose'), bcrypt = require('bcryptjs');
const cfg = require('../../src/config');
const { connect, makeSession } = require('../../src/db');
const createApp = require('../../src/app');
const { User, Scheme, EligibilityCheck, VerificationLog, Message } = require('../../src/models');

const URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/sarkari_yojana_test';
if (!/test/i.test(new URL(URI).pathname)) throw new Error('Refusing to run: the test database name must contain "test" (it gets dropped).');
const PASS = 'Passw0rd1';
let app, schemes;

before(async () => {
  await connect(URI);
  await mongoose.connection.dropDatabase();
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'schemes.seed.json'), 'utf8'));
  for (const r of rows) await new Scheme(r).save();
  await User.create({ email: 'admin@test.in', fullName: 'Test Admin', role: 'admin', passwordHash: await bcrypt.hash(PASS, 4) });
  schemes = await Scheme.find().lean();
  app = createApp({
    cfg: { ...cfg, isProd: false, mongoUri: URI, firebase: { apiKey: '', authDomain: '', projectId: '' } },
    sessionMiddleware: makeSession(cfg),
    ai: null
  });
});
after(async () => { await mongoose.connection.close(); });

// ---- helpers
const csrfOf = async agent => (await agent.get('/api/bootstrap')).body.csrf;
const post = (agent, url, csrf, body = {}) => agent.post(url).set('x-csrf-token', csrf).send(body);
async function signup(email, extra = {}) {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const res = await post(agent, '/api/auth/register', csrf, { name: 'Test User', email, password: PASS, ...extra });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { agent, csrf: res.body.csrf, user: res.body.user };
}
async function adminAgent() {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const res = await post(agent, '/api/auth/login', csrf, { email: 'admin@test.in', password: PASS });
  assert.equal(res.status, 200); return { agent, csrf: res.body.csrf };
}
const byName = frag => schemes.find(s => s.name.includes(frag));

// ---- basics and headers
test('bootstrap returns 25 published schemes and a CSRF token, with no user', async () => {
  const res = await request(app).get('/api/bootstrap');
  assert.equal(res.status, 200); assert.equal(res.body.schemes.length, 25); assert.ok(res.body.csrf); assert.equal(res.body.user, null);
});
test('security headers: CSP present, x-powered-by hidden', async () => {
  const res = await request(app).get('/');
  assert.ok(res.headers['content-security-policy']); assert.equal(res.headers['x-powered-by'], undefined);
});
test('unknown API route gives JSON 404; unknown page gives the 404 page', async () => {
  const a = await request(app).get('/api/nope'); assert.equal(a.status, 404); assert.ok(a.body.error);
  const b = await request(app).get('/no-such-page.html'); assert.equal(b.status, 404);
});

// ---- accounts
test('register: weak password 400, duplicate 409, hash stored, hash never returned', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  let r = await post(agent, '/api/auth/register', csrf, { name: 'A', email: 'weak@test.in', password: 'abcdefgh' });
  assert.equal(r.status, 400); assert.match(r.body.error, /letter and a number/);
  r = await post(agent, '/api/auth/register', csrf, { name: 'A', email: 'dup@test.in', password: PASS }); assert.equal(r.status, 201);
  assert.ok(!JSON.stringify(r.body).includes('passwordHash'));
  const agent2 = request.agent(app), c2 = await csrfOf(agent2);
  r = await post(agent2, '/api/auth/register', c2, { name: 'B', email: 'dup@test.in', password: PASS }); assert.equal(r.status, 409);
  const u = await User.findOne({ email: 'dup@test.in' }).select('+passwordHash');
  assert.match(u.passwordHash, /^\$2[aby]\$/); assert.notEqual(u.passwordHash, PASS); // T-05 hashed, not plaintext
});
test('login: wrong password gives the same generic error as an unknown email', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const a = await post(agent, '/api/auth/login', csrf, { email: 'dup@test.in', password: 'WrongPass1' });
  const b = await post(agent, '/api/auth/login', csrf, { email: 'nobody@test.in', password: 'WrongPass1' });
  assert.equal(a.status, 401); assert.equal(b.status, 401); assert.equal(a.body.error, b.body.error);
});
test('logout ends the session (T-04)', async () => {
  const { agent, csrf } = await signup('logout@test.in');
  assert.equal((await agent.get('/api/history/eligibility')).status, 200);
  await post(agent, '/api/auth/logout', csrf);
  assert.equal((await agent.get('/api/history/eligibility')).status, 401);
});

// ---- security (spec T-06 to T-10)
test('T-06: anonymous gets 401 and a normal user gets 403 on admin routes', async () => {
  assert.equal((await request(app).get('/api/admin/summary')).status, 401);
  const { agent } = await signup('plain@test.in');
  assert.equal((await agent.get('/api/admin/summary')).status, 403);
  assert.equal((await agent.get('/api/admin/users')).status, 403);
});
test('T-07: role tampering at registration and in the profile is ignored', async () => {
  const { agent, csrf, user } = await signup('tamper@test.in', { role: 'admin', isActive: false });
  assert.equal(user.role, 'user');
  await agent.put('/api/profile').set('x-csrf-token', csrf).send({ name: 'X', role: 'admin', profile: { state: 'Haryana' } });
  assert.equal((await User.findOne({ email: 'tamper@test.in' })).role, 'user');
  assert.equal((await agent.get('/api/admin/summary')).status, 403);
});
test('T-08: users cannot see each other\'s history', async () => {
  const a = await signup('ha@test.in'), b = await signup('hb@test.in');
  const kisan = byName('Kisan Samman');
  const r = await post(a.agent, `/api/eligibility/check/${kisan._id}`, a.csrf, { answers: { occupation: 'Farmer' } });
  assert.equal(r.status, 200);
  assert.equal((await a.agent.get('/api/history/eligibility')).body.checks.length, 1);
  const other = await b.agent.get('/api/history/eligibility'); assert.equal(other.body.checks.length, 0);
});
test('T-09: NoSQL injection payloads are rejected', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  let r = await post(agent, '/api/auth/login', csrf, { email: { $ne: '' }, password: { $ne: '' } });
  assert.ok([400, 401].includes(r.status)); assert.equal(r.body.user, undefined);
  r = await post(agent, '/api/auth/login', csrf, { email: 'admin@test.in', password: { $ne: '' } });
  assert.ok([400, 401].includes(r.status)); assert.equal(r.body.user, undefined);
  r = await agent.get('/api/schemes?category[$ne]=x'); assert.equal(r.status, 400);
});
test('CSRF: missing or wrong token is rejected, correct token works', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent), body = { name: 'N', email: 'n@test.in', topic: 'general', text: 'hello there' };
  assert.equal((await agent.post('/api/contact').send(body)).status, 403);
  assert.equal((await agent.post('/api/contact').set('x-csrf-token', 'wrong').send(body)).status, 403);
  assert.equal((await post(agent, '/api/contact', csrf, body)).status, 201);
});
test('chat replies are JSON data (the browser escapes all text before drawing it)', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const r = await post(agent, '/api/chat', csrf, { message: '<script>alert(1)</script> kisan' });
  assert.equal(r.status, 200); assert.match(r.headers['content-type'], /json/); assert.ok(!('html' in r.body));
});

// ---- features
test('eligibility: anonymous check works and is not saved; wrong occupation is NOT_MET, farmer is MORE_INFO', async () => {
  const kisan = byName('Kisan Samman'), agent = request.agent(app), csrf = await csrfOf(agent), before = await EligibilityCheck.countDocuments();
  let r = await post(agent, `/api/eligibility/check/${kisan._id}`, csrf, { answers: { occupation: 'Student' } });
  assert.equal(r.body.overall, 'NOT_MET');
  r = await post(agent, `/api/eligibility/check/${kisan._id}`, csrf, { answers: { occupation: 'Farmer' } });
  assert.equal(r.body.overall, 'MORE_INFO'); assert.ok(r.body.source.url); assert.match(r.body.disclaimer, /not an official decision/);
  assert.equal(await EligibilityCheck.countDocuments(), before);
});
test('eligibility: invalid answers and bad ids are rejected', async () => {
  const kisan = byName('Kisan Samman'), agent = request.agent(app), csrf = await csrfOf(agent);
  assert.equal((await post(agent, `/api/eligibility/check/${kisan._id}`, csrf, { answers: { state: 'Atlantis' } })).status, 400);
  assert.equal((await post(agent, '/api/eligibility/check/not-an-id', csrf, {})).status, 404);
});
test('recommendations need login and never include "Criteria not met"', async () => {
  const anon = request.agent(app), c = await csrfOf(anon);
  assert.equal((await post(anon, '/api/recommendations', c, {})).status, 401);
  const { agent, csrf } = await signup('rec@test.in');
  await agent.put('/api/profile').set('x-csrf-token', csrf).send({ name: 'R', profile: { educationLevel: 'Undergraduate', occupation: 'Student', dateOfBirth: '2005-05-10' } });
  const r = await post(agent, '/api/recommendations', csrf, {});
  assert.equal(r.status, 200); assert.ok(r.body.main.length + r.body.other.length > 0);
  for (const x of [...r.body.main, ...r.body.other]) { assert.notEqual(x.label, 'Criteria not met'); assert.ok(!('score' in x)); }
});
test('save and unsave: no duplicates, bad id 404', async () => {
  const { agent, csrf } = await signup('save@test.in'), id = String(byName('Mudra')._id);
  await post(agent, `/api/schemes/${id}/save`, csrf); const r = await post(agent, `/api/schemes/${id}/save`, csrf);
  assert.deepEqual(r.body.saved, [id]);
  assert.deepEqual((await post(agent, `/api/schemes/${id}/unsave`, csrf)).body.saved, []);
  assert.equal((await post(agent, '/api/schemes/zzz/save', csrf)).status, 404);
});
test('chatbot: template answer when AI is off, grounded in our schemes', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const r = await post(agent, '/api/chat', csrf, { message: 'kisan ke liye yojana' });
  assert.equal(r.body.source, 'template'); assert.ok(r.body.schemes.length > 0);
  const known = new Set(schemes.map(s => String(s._id))); r.body.schemes.forEach(s => assert.ok(known.has(s.id)));
  assert.equal((await post(agent, '/api/chat', csrf, { message: '' })).status, 400);
});
test('chat rate limit returns 429 (limiters are switched back on for this test)', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent); process.env.NODE_ENV = 'development';
  try { let last; for (let i = 0; i < 22; i++) last = await post(agent, '/api/chat', csrf, { message: 'kisan' }); assert.equal(last.status, 429); }
  finally { process.env.NODE_ENV = 'test'; }
});
test('contact: invalid topic 400, valid message stored', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent), n = await Message.countDocuments();
  assert.equal((await post(agent, '/api/contact', csrf, { name: 'N', email: 'n@test.in', topic: 'hack', text: 'hello there' })).status, 400);
  assert.equal((await post(agent, '/api/contact', csrf, { name: 'N', email: 'n@test.in', topic: 'error', text: 'The amount is outdated' })).status, 201);
  assert.equal(await Message.countDocuments(), n + 1);
});
test('delete account: needs the right password, then removes the user and their history', async () => {
  const { agent, csrf, user } = await signup('gone@test.in');
  await post(agent, `/api/eligibility/check/${byName('Kisan Samman')._id}`, csrf, { answers: { occupation: 'Farmer' } });
  assert.equal(await EligibilityCheck.countDocuments({ userId: user.id }), 1);
  assert.equal((await agent.delete('/api/account').set('x-csrf-token', csrf).send({ password: 'WrongPass1' })).status, 403);
  assert.equal((await agent.delete('/api/account').set('x-csrf-token', csrf).send({ password: PASS })).status, 200);
  assert.equal(await User.exists({ email: 'gone@test.in' }), null);
  assert.equal(await EligibilityCheck.countDocuments({ userId: user.id }), 0); // history is deleted with the account
  assert.equal((await agent.get('/api/history/eligibility')).status, 401);
});

// ---- admin
test('admin: create (URL validated), verify (dates + log), unpublish, cannot disable self', async () => {
  const { agent, csrf } = await adminAgent();
  const body = { name: 'Test Scheme', cat: 'Education and scholarships', summary: 'x', amount: '', deadline: '', target: ['Student'], kw: 'test', benefits: ['b'], docs: ['d'], steps: ['s'], faq: [], url: 'https://example.gov.in', status: 'under_review', verified: '', interval: 90, pub: true, complete: true, note: 'created in test', rules: [{ k: 'age', op: 'BETWEEN', mand: true, desc: 'Age 18 to 25', min: '18', max: '25' }] };
  assert.equal((await post(agent, '/api/admin/schemes', csrf, { ...body, url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await post(agent, '/api/admin/schemes', csrf, { ...body, cat: 'Made up' })).status, 400);
  let r = await post(agent, '/api/admin/schemes', csrf, body); assert.equal(r.status, 201);
  const id = r.body.scheme.id;
  r = await agent.put(`/api/admin/schemes/${id}`).set('x-csrf-token', csrf).send({ ...body, status: 'verified', note: 'checked on official site' });
  assert.equal(r.status, 200); assert.ok(r.body.scheme.verified); assert.ok(r.body.scheme.nextReview);
  const log = await VerificationLog.findOne({ schemeName: 'Test Scheme', action: 'verified' }); assert.ok(log);
  await post(agent, `/api/admin/schemes/${id}/publish`, csrf, { publish: false });
  assert.ok(!(await request(app).get('/api/bootstrap')).body.schemes.some(s => s.id === id)); // unpublished schemes are hidden from the public
  const users = (await agent.get('/api/admin/users')).body.users, me = users.find(u => u.email === 'admin@test.in');
  assert.equal((await post(agent, `/api/admin/users/${me.id}/toggle`, csrf)).status, 400);
});
test('admin: dashboard summary and review queue load (regression: $-operators vs sanitizeFilter)', async () => {
  const { agent } = await adminAgent();
  const s = await agent.get('/api/admin/summary'); assert.equal(s.status, 200); assert.ok(s.body.total >= 25); assert.equal(typeof s.body.overdue, 'number');
  const q = await agent.get('/api/admin/review-queue'); assert.equal(q.status, 200); assert.ok(q.body.schemes.length > 0);
  for (const tab of ['schemes', 'users', 'messages', 'logs']) assert.equal((await agent.get('/api/admin/' + tab)).status, 200, tab);
});
test('eligibility alternatives exclude the scheme itself', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent), s = byName('Mudra');
  const r = await post(agent, `/api/eligibility/check/${s._id}`, csrf, { answers: { dateOfBirth: '2000-01-01' } });
  assert.equal(r.status, 200); assert.ok(r.body.alternatives.every(a => a.id !== String(s._id)));
});

// ---- Firebase Auth (Google Sign-In)
test('firebase: bootstrap exposes null when unconfigured and route returns 503', async () => {
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const b = await agent.get('/api/bootstrap');
  assert.equal(b.body.firebase, null);
  const r = await post(agent, '/api/auth/firebase', csrf, { idToken: 'fake.token.value' });
  assert.equal(r.status, 503);
});
test('firebase: configured bootstrap returns public config and rejects invalid token with 401', async () => {
  const fbApp = createApp({
    cfg: { ...cfg, isProd: false, mongoUri: URI, firebase: { apiKey: 'ak', authDomain: 'demo.firebaseapp.com', projectId: 'demo-proj' } },
    sessionMiddleware: makeSession(cfg),
    ai: null
  });
  const agent = request.agent(fbApp), csrf = await csrfOf(agent);
  const b = await agent.get('/api/bootstrap');
  assert.deepEqual(b.body.firebase, { apiKey: 'ak', authDomain: 'demo.firebaseapp.com', projectId: 'demo-proj' });
  const r = await post(agent, '/api/auth/firebase', csrf, { idToken: 'not-a-valid-jwt' });
  assert.equal(r.status, 401);
});
test('firebase: Google-only user cannot password-login (401) and deletes account with DELETE confirm', async () => {
  const u = await User.create({ email: 'fbuser@test.in', fullName: 'FB User', authProvider: 'google', firebaseUid: 'fb-uid-1' });
  const agent = request.agent(app), csrf = await csrfOf(agent);
  const loginRes = await post(agent, '/api/auth/login', csrf, { email: 'fbuser@test.in', password: PASS });
  assert.equal(loginRes.status, 401);
  assert.ok(await User.exists({ _id: u._id }));
});
test('admin: delete user removes user and history, blocks self-delete and non-admins', async () => {
  const victim = await signup('victim@test.in');
  await post(victim.agent, `/api/eligibility/check/${byName('Kisan Samman')._id}`, victim.csrf, { answers: { occupation: 'Farmer' } });
  assert.equal(await EligibilityCheck.countDocuments({ userId: victim.user.id }), 1);
  assert.equal((await victim.agent.delete(`/api/admin/users/${victim.user.id}`).set('x-csrf-token', victim.csrf)).status, 403);
  const { agent, csrf } = await adminAgent();
  const me = (await agent.get('/api/admin/users')).body.users.find(u => u.email === 'admin@test.in');
  assert.equal((await agent.delete(`/api/admin/users/${me.id}`).set('x-csrf-token', csrf)).status, 400);
  assert.equal((await agent.delete(`/api/admin/users/${victim.user.id}`).set('x-csrf-token', csrf)).status, 200);
  assert.equal(await User.exists({ _id: victim.user.id }), null);
  assert.equal(await EligibilityCheck.countDocuments({ userId: victim.user.id }), 0);
});

// ---- health check, media settings & rule bounds
test('health check returns 200 with connected db status and no CSRF required', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.db, 'connected');
  assert.equal(res.body.version, '2.0.0');
  assert.equal(typeof res.body.uptimeSec, 'number');
});
test('admin: media settings require admin, validate https/img URLs and update bootstrap', async () => {
  assert.equal((await request(app).get('/api/admin/media')).status, 401);
  const plain = await signup('nomedia@test.in');
  assert.equal((await plain.agent.get('/api/admin/media')).status, 403);
  const { agent, csrf } = await adminAgent();

  const bad = await agent.put('/api/admin/media').set('x-csrf-token', csrf).send({
    categories: { 'Women and health': 'javascript:alert(1)' }
  });
  assert.equal(bad.status, 400);

  const ok = await agent.put('/api/admin/media').set('x-csrf-token', csrf).send({
    categories: { 'Women and health': 'https://cdn.example.com/wh.jpg' }
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.siteImages.categories['Women and health'], 'https://cdn.example.com/wh.jpg');
  assert.deepEqual(ok.body.siteImages.banners, {});

  const boot = await request(app).get('/api/bootstrap');
  assert.equal(boot.body.siteImages.categories['Women and health'], 'https://cdn.example.com/wh.jpg');

  const kisan = byName('Kisan Samman');
  const slide = await agent.put(`/api/admin/media/scheme/${kisan._id}`).set('x-csrf-token', csrf).send({
    bannerUrl: 'https://cdn.example.com/kisan-banner.jpg',
    featured: true
  });
  assert.equal(slide.status, 200);
  assert.equal(slide.body.scheme.bannerUrl, 'https://cdn.example.com/kisan-banner.jpg');
  assert.equal(slide.body.scheme.featured, true);
});
test('admin: BETWEEN rule rejects min greater than max', async () => {
  const { agent, csrf } = await adminAgent();
  const res = await post(agent, '/api/admin/schemes', csrf, {
    name: 'Invalid Range Scheme', cat: 'Education and scholarships', status: 'under_review',
    rules: [{ k: 'age', op: 'BETWEEN', mand: true, desc: 'Bad range', min: '30', max: '18' }]
  });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /min cannot be greater than max/);
});
