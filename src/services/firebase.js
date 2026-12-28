// firebase.js: beginner-friendly Firebase Auth ID token verification (zero extra packages, no service-account JSON needed).
// Uses Node's built-in crypto and fetch to verify RS256 signatures against Google's official public certificates.
const crypto = require('crypto');

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SEC = 30;
let certCache = { certs: null, expiresAt: 0 };

const isFirebaseEnabled = cfg => {
  const f = cfg && cfg.firebase;
  return Boolean(f && f.apiKey && f.authDomain && f.projectId);
};

const publicFirebaseConfig = cfg => {
  if (!isFirebaseEnabled(cfg)) return null;
  const { apiKey, authDomain, projectId } = cfg.firebase;
  return { apiKey, authDomain, projectId };
};

const decodeJson = seg => JSON.parse(Buffer.from(seg, 'base64url').toString('utf8'));

async function getGoogleCerts(fetchImpl = fetch, forceRefresh = false) {
  if (!forceRefresh && certCache.certs && Date.now() < certCache.expiresAt) return certCache.certs;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetchImpl(CERTS_URL, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Certificate fetch failed (HTTP ${res.status})`);
    const certs = await res.json();
    const cc = String(res.headers && res.headers.get ? res.headers.get('cache-control') || '' : '');
    const m = cc.match(/max-age=(\d+)/i);
    const maxAgeMs = (m ? Math.min(Number(m[1]), 86400) : 3600) * 1000;
    certCache = { certs, expiresAt: Date.now() + maxAgeMs };
    return certs;
  } finally {
    clearTimeout(timer);
  }
}

async function verifyFirebaseToken(idToken, projectId, { fetchCerts = getGoogleCerts, nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (!projectId) throw new Error('Firebase project ID is missing');
  if (typeof idToken !== 'string') throw new Error('Invalid token');
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [headerB64, payloadB64, sigB64] = parts;

  let header, payload;
  try { header = decodeJson(headerB64); payload = decodeJson(payloadB64); }
  catch { throw new Error('Invalid token encoding'); }

  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported token header');
  }

  let certs = await fetchCerts();
  let cert = certs[header.kid];
  if (!cert) {
    certs = await fetchCerts(fetch, true); // handle Google key rotation once
    cert = certs[header.kid];
  }
  if (!cert) throw new Error('Unknown signing key');

  const sigValid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    cert,
    Buffer.from(sigB64, 'base64url')
  );
  if (!sigValid) throw new Error('Invalid token signature');

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId) throw new Error('Token audience mismatch');
  if (payload.iss !== expectedIssuer) throw new Error('Token issuer mismatch');
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) throw new Error('Invalid subject');
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - CLOCK_SKEW_SEC) throw new Error('Token expired');
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + CLOCK_SKEW_SEC) throw new Error('Token issued in the future');
  if (payload.auth_time !== undefined && (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + CLOCK_SKEW_SEC)) {
    throw new Error('Invalid auth time');
  }
  if (!payload.email || payload.email_verified !== true) throw new Error('Email is not verified');

  const signInProvider = payload.firebase && payload.firebase.sign_in_provider;
  const rawPic = typeof payload.picture === 'string' ? payload.picture.trim() : '';
  const avatarUrl = /^https:\/\/[^\s]+$/i.test(rawPic) && rawPic.length <= 500 ? rawPic : '';
  return {
    uid: payload.sub,
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || '').trim().slice(0, 100),
    provider: signInProvider === 'password' ? 'firebase' : 'google',
    avatarUrl
  };
}

module.exports = { CERTS_URL, isFirebaseEnabled, publicFirebaseConfig, verifyFirebaseToken, _resetCertCache: () => { certCache = { certs: null, expiresAt: 0 }; } };
