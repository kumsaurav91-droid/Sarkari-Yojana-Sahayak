const test = require('node:test'), assert = require('node:assert');
const { clean, v, parseProfile, schemeDTO, userDTO } = require('../src/utils');
const { scheme } = require('./helpers');

test('T-09 NoSQL injection payloads lose their operators', () => {
  assert.deepEqual(clean({ email: { $ne: '' }, password: { $gt: '' } }), { email: {}, password: {} });
  assert.deepEqual(clean({ 'a.b': 1, ok: 2, nested: [{ $where: 'x', fine: 1 }] }), { ok: 2, nested: [{ fine: 1 }] });
  assert.deepEqual(clean(JSON.parse('{"__proto__":{"admin":true},"x":1}')), { x: 1 });
});
test('objects are rejected where text is expected', () => {
  assert.throws(() => v.email({ $ne: '' }), /must be text/); assert.throws(() => v.str({ a: 1 }, 'f'), /must be text/);
});
test('email and password rules', () => {
  assert.equal(v.email(' A@B.in '), 'a@b.in'); assert.throws(() => v.email('nope'), /not valid/);
  assert.throws(() => v.password('short1'), /8 to 128/); assert.throws(() => v.password('onlyletters'), /letter and a number/); assert.equal(v.password('Passw0rdOK'), 'Passw0rdOK');
});
test('ids must be ObjectId-shaped', () => { assert.throws(() => v.id('{"$ne":1}'), /Not found/); assert.equal(v.id('64b7f0c2a1b2c3d4e5f60718'), '64b7f0c2a1b2c3d4e5f60718'); });
test('URL must be http or https', () => { assert.throws(() => v.url('javascript:alert(1)'), /http/); assert.equal(v.url(''), ''); assert.equal(v.url('https://x.gov.in'), 'https://x.gov.in'); });
test('profile validation rejects bad enum, future date and negative income; blanks mean not provided', () => {
  assert.throws(() => parseProfile({ state: 'Atlantis' }), /invalid/); assert.throws(() => parseProfile({ dateOfBirth: '2999-01-01' }), /future/); assert.throws(() => parseProfile({ annualFamilyIncome: -5 }), /valid number/);
  const p = parseProfile({ state: '', annualFamilyIncome: '', educationLevel: 'Undergraduate', role: 'admin' });
  assert.equal(p.educationLevel, 'Undergraduate'); assert.equal(p.state, undefined); assert.equal(p.role, undefined);
});
test('DTOs never leak password hashes or internal fields', () => {
  const u = userDTO({ _id: '1', email: 'a@b.in', fullName: 'A', role: 'user', preferredLanguage: 'en', passwordHash: 'SECRET', profile: {}, savedSchemes: [] });
  assert.ok(!JSON.stringify(u).includes('SECRET')); assert.ok(!('passwordHash' in u));
  const s = schemeDTO(scheme()); assert.ok(!('score' in s)); assert.equal(s.cat, 'Education and scholarships'); assert.equal(s.rules.length, 3);
});
