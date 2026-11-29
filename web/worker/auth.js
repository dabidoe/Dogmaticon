/**
 * Firebase ID Token Verifier for Cloudflare Workers (Web Crypto API, zero Node deps).
 *
 * Verifies RS256 Firebase Auth JWTs against Google's public JWKS:
 *   https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com
 *
 * Env vars:
 *  - FIREBASE_PROJECT_ID (e.g. your MythOS Firebase project ID)
 *  - ADMIN_EMAILS (comma-separated list of admin email addresses)
 *  - ADMIN_SECRET (optional local/dev header fallback via X-Dogmaticon-Admin-Secret)
 */

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks = null;
let cachedJwksExpiresAt = 0;

function base64UrlToUint8Array(str) {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (String(str).length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeJwtPart(part) {
  const bytes = base64UrlToUint8Array(part);
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function getFirebaseJwks(fetchImpl = globalThis.fetch) {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExpiresAt) {
    return cachedJwks;
  }
  const res = await fetchImpl(FIREBASE_JWKS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase JWKS (HTTP ${res.status}).`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const data = await res.json();
  cachedJwks = Array.isArray(data?.keys) ? data.keys : [];
  cachedJwksExpiresAt = now + Math.min(Math.max(ttlMs, 60_000), 24 * 3600 * 1000);
  return cachedJwks;
}

export function getAdminEmails(env = {}) {
  return String(env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminUser(user, env = {}, adminSecretHeader = '') {
  const configuredSecret = String(env.ADMIN_SECRET || '').trim();
  if (configuredSecret && adminSecretHeader && adminSecretHeader === configuredSecret) {
    return true;
  }
  if (!user?.email) return false;
  const allowlist = getAdminEmails(env);
  return allowlist.includes(String(user.email).trim().toLowerCase());
}

/**
 * Verify a Firebase ID token string and return `{ uid, email, name, picture, emailVerified }` or `null`.
 */
export async function verifyFirebaseIdToken(token, env = {}, { fetch: fetchImpl = globalThis.fetch } = {}) {
  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId || !token) return null;

  const parts = String(token).trim().split('.');
  if (parts.length !== 3) return null;

  let header;
  let payload;
  try {
    header = decodeJwtPart(parts[0]);
    payload = decodeJwtPart(parts[1]);
  } catch {
    return null;
  }

  if (header?.alg !== 'RS256' || !header?.kid) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== projectId) return null;
  if (payload?.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!payload?.sub || typeof payload.sub !== 'string') return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  let keys;
  try {
    keys = await getFirebaseJwks(fetchImpl);
  } catch {
    return null;
  }
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const sigBytes = base64UrlToUint8Array(parts[2]);
    const signedBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes,
      signedBytes,
    );
    if (!valid) return null;
  } catch {
    return null;
  }

  return {
    uid: payload.sub,
    email: payload.email ? String(payload.email) : null,
    name: payload.name ? String(payload.name) : null,
    picture: payload.picture ? String(payload.picture) : null,
    emailVerified: Boolean(payload.email_verified),
  };
}

/**
 * Extract & verify caller identity from Hono context.
 */
export async function resolveCallerAuth(c, { verifyToken = verifyFirebaseIdToken, fetch: fetchImpl = globalThis.fetch } = {}) {
  const authHeader = c.req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  const adminSecret = c.req.header('x-dogmaticon-admin-secret') || '';

  const user = token ? await verifyToken(token, c.env || {}, { fetch: fetchImpl }) : null;
  const admin = isAdminUser(user, c.env || {}, adminSecret);
  const authEnabled = Boolean(String(c.env?.FIREBASE_PROJECT_ID || '').trim());

  return { user, isAdmin: admin, authEnabled };
}
