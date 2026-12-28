const test = require('node:test'), assert = require('node:assert');
const { detectLanguage, detectIntents, keywords, normalize, validateAnswer, respond } = require('../src/services/chatbot');
const { AIProvider, AIAuthError, AITimeoutError, DailyQuota } = require('../src/services/ai');
const { scheme } = require('./helpers');

const farm = scheme({ name: 'Demo Kisan Scheme', category: 'Agriculture and housing', keywords: ['kisan', 'farmer'], officialUrl: 'https://example.gov.in/kisan' });
const edu = scheme({ name: 'Demo Scholarship' });
const base = { loggedIn: false, profile: {}, schemes: [farm, edu] };

test('detects language', () => {
  assert.equal(detectLanguage('I am a student looking for financial assistance'), 'en');
  assert.equal(detectLanguage('Mujhe scholarship wali sarkari yojana chahiye.'), 'hinglish');
  assert.equal(detectLanguage('मुझे नौकरी के लिए प्रशिक्षण योजना बताइए'), 'hi');
});
test('detects intents in English, Hinglish and Devanagari', () => {
  assert.deepEqual(detectIntents('Mujhe scholarship chahiye'), ['Education and scholarships']);
  assert.deepEqual(detectIntents('kisan ke liye yojana'), ['Agriculture and housing']);
  assert.ok(detectIntents('मुझे नौकरी के लिए प्रशिक्षण योजना').includes('Employment and business'));
});
test('detects intents even with common spelling typos', () => {
  assert.deepEqual(detectIntents('im 18 suggest some scolarship'), ['Education and scholarships']);
  assert.deepEqual(detectIntents('kissan ke liye yojana'), ['Agriculture and housing']);
  assert.deepEqual(detectIntents('helth insuranc scheme'), ['Women and health', 'Financial inclusion and security']);
  assert.deepEqual(detectIntents('tell me about the blue moon for martians'), []);
});
test('normalize handles case, punctuation and unicode', () => assert.equal(normalize('  Scholarship!!  for   B.Tech? '), 'scholarship for b tech'));
test('ML-5: ambiguous question gets a clarifying question', async () => {
  const r = await respond({ ...base, message: 'scholarship ya loan?' });
  assert.match(r.text, /scholarship|loan/i); assert.equal(r.schemes.length, 0);
});
test('ML-7: unknown topic says there is no verified information, and invents nothing', async () => {
  const r = await respond({ ...base, message: 'tell me about the blue moon pension for martians' });
  assert.equal(r.schemes.length, 0); assert.match(r.text, /do not have verified information/);
});
test('template answer when AI is off', async () => {
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: null });
  assert.equal(r.source, 'template'); assert.equal(r.schemes[0].name, 'Demo Kisan Scheme'); assert.equal(r.followUp, 'login');
});
const fake = text => ({ generateWithRetry: async () => text });
test('AI answer is used when valid', async () => {
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: fake('This scheme may help farmers.'), quotaOk: true });
  assert.equal(r.source, 'ai');
});
test('AI answer with an unknown link has the link removed', async () => {
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: fake('See https://evil.example.com/pay and https://example.gov.in/kisan'), quotaOk: true });
  assert.ok(!r.text.includes('evil.example.com')); assert.ok(r.text.includes('https://example.gov.in/kisan'));
});
test('AI overclaim is rejected and the template is used', async () => {
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: fake('Good news, you are eligible!'), quotaOk: true });
  assert.equal(r.source, 'template');
});
test('AI failure falls back safely', async () => {
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: { generateWithRetry: async () => { throw new AITimeoutError(); } }, quotaOk: true });
  assert.equal(r.source, 'template'); assert.ok(r.text.length > 0);
});
test('over quota never calls the AI', async () => {
  let called = false;
  const r = await respond({ ...base, message: 'kisan ke liye yojana', provider: { generateWithRetry: async () => { called = true; return 'x'; } }, quotaOk: false });
  assert.equal(called, false); assert.equal(r.source, 'template');
});
test('validator accepts clean text and flags overclaims', () => {
  assert.equal(validateAnswer('Criteria appear to match.', [farm]).ok, true);
  assert.equal(validateAnswer('You will get the money', [farm]).ok, false);
  assert.equal(validateAnswer('आप पात्र हैं', [farm]).ok, false);
});
test('adapter retries once for transient errors but never for bad credentials', async () => {
  let n = 0; class P extends AIProvider { async generate() { n++; if (n === 1) throw new AITimeoutError(); return 'ok'; } }
  assert.equal(await new P().generateWithRetry({}, async () => {}), 'ok'); assert.equal(n, 2);
  let m = 0; class Q extends AIProvider { async generate() { m++; throw new AIAuthError(); } }
  await assert.rejects(new Q().generateWithRetry({}, async () => {}), AIAuthError); assert.equal(m, 1);
});
test('daily quota caps calls per key', () => { const q = new DailyQuota(2); assert.ok(q.take('u1')); assert.ok(q.take('u1')); assert.ok(!q.take('u1')); assert.ok(q.take('u2')); });
