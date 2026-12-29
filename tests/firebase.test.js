const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const { isFirebaseEnabled, publicFirebaseConfig, verifyFirebaseToken } = require('../src/services/firebase');
const { userDTO } = require('../src/utils');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const pubPem = publicKey.export({ type: 'spki', format: 'pem' });
const PROJECT = 'my-sarkari-proj';
const NOW = 1700000000;

const b64 = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
function signJwt(payload, header = { alg: 'RS256', kid: 'kid-1', typ: 'JWT' }, key = privateKey) {
  const input = `${b64(header)}.${b64(payload)}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(input), key).toString('base64url');
  return `${input}.${sig}`;
}
const validPayload = (overrides = {}) => ({
  aud: PROJECT,
  iss: `https://securetoken.google.com/${PROJECT}`,
  sub: 'firebase-uid-123',
  email: 'User@Example.COM ',
  email_verified: true,
  name: 'Test Citizen',
  iat: NOW - 60,
  auth_time: NOW - 60,
  exp: NOW + 3600,
  ...overrides
});
const fakeCerts = async () => ({ 'kid-1': pubPem });

test('isFirebaseEnabled and publicFirebaseConfig require all 3 public keys', () => {
  assert.equal(isFirebaseEnabled(null), false);
  assert.equal(publicFirebaseConfig({ firebase: { apiKey: 'a', authDomain: 'b', projectId: '' } }), null);
  assert.deepEqual(
    publicFirebaseConfig({ firebase: { apiKey: 'a', authDomain: 'b.firebaseapp.com', projectId: 'p', extra: 'secret' } }),
    { apiKey: 'a', authDomain: 'b.firebaseapp.com', projectId: 'p' }
  );
});

test('verifyFirebaseToken accepts a valid signed RS256 ID token', async () => {
  const token = signJwt(validPayload({ firebase: { sign_in_provider: 'google.com' }, picture: 'https://lh3.googleusercontent.com/a/photo' }));
  const out = await verifyFirebaseToken(token, PROJECT, { fetchCerts: fakeCerts, nowSec: NOW });
  assert.deepEqual(out, { uid: 'firebase-uid-123', email: 'user@example.com', name: 'Test Citizen', provider: 'google', avatarUrl: 'https://lh3.googleusercontent.com/a/photo' });

  const pwToken = signJwt(validPayload({ firebase: { sign_in_provider: 'password' }, picture: 'javascript:alert(1)' }));
  const pwOut = await verifyFirebaseToken(pwToken, PROJECT, { fetchCerts: fakeCerts, nowSec: NOW });
  assert.equal(pwOut.provider, 'firebase');
  assert.equal(pwOut.avatarUrl, '');
});

test('verifyFirebaseToken rejects tampered, wrong alg, wrong aud/iss, expired and unverified tokens', async () => {
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  await assert.rejects(() => verifyFirebaseToken('bad', PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /Malformed/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload(), { alg: 'none', kid: 'kid-1' }), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /Unsupported/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload(), undefined, other), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /signature/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload({ aud: 'other' })), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /audience/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload({ iss: 'https://evil.com' })), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /issuer/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload({ exp: NOW - 100 })), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /expired/);
  await assert.rejects(() => verifyFirebaseToken(signJwt(validPayload({ email_verified: false })), PROJECT, { fetchCerts: fakeCerts, nowSec: NOW }), /not verified/);
});

test('userDTO exposes authProvider and hasPassword without leaking firebaseUid or passwordHash', () => {
  const g = userDTO({ _id: '1', email: 'g@e.com', fullName: 'G', role: 'user', authProvider: 'google', firebaseUid: 'SECRET_UID', profile: {}, savedSchemes: [] });
  assert.equal(g.authProvider, 'google');
  assert.equal(g.hasPassword, false);
  assert.ok(!JSON.stringify(g).includes('SECRET_UID'));
  assert.ok(!('firebaseUid' in g));
});
