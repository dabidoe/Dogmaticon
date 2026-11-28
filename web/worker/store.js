/**
 * Dogmaticon Record Store — D1 + R2 with In-Memory Local Fallback.
 *
 * Explicit public/private privacy model:
 *  - Every generated Swap or X-Ray defaults to `visibility = 'private'` unless
 *    explicitly marked `'public'` by the creator.
 *  - A high-entropy `accessToken` is generated per record and returned ONLY to
 *    the creator; the server persists only its SHA-256 hash (`access_token_hash`).
 *  - Private records never appear in `/api/gallery`, `/api/export.jsonl`, or
 *    public `/s/:slug` Open Graph previews.
 */
import { sha256Hex } from './budget.js';

function randomToken(bytes = 18) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function slugifyTitle(title) {
  const base = String(title || 'remix')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'remix';
  const suffix = randomToken(3);
  return `${base}-${suffix}`;
}

export function normalizeVisibility(v) {
  return String(v || '').trim().toLowerCase() === 'public' ? 'public' : 'private';
}

export function createMemoryRecordStore() {
  const records = new Map();
  return {
    async create({ slug, kind, visibility = 'private', title, category = 'community', payload, artKey = null }) {
      const vis = normalizeVisibility(visibility);
      const accessToken = randomToken(20);
      const accessTokenHash = await sha256Hex(accessToken);
      const now = new Date().toISOString();
      const row = {
        slug,
        kind,
        visibility: vis,
        access_token_hash: accessTokenHash,
        title: String(title || 'Untitled').slice(0, 140),
        category: String(category || 'community').slice(0, 40),
        payload_json: JSON.stringify(payload),
        art_key: artKey,
        created_at: now,
        updated_at: now,
      };
      records.set(slug, row);
      return {
        slug,
        kind,
        visibility: vis,
        title: row.title,
        category: row.category,
        createdAt: now,
        accessToken,
        artKey,
        payload,
      };
    },

    async getRaw(slug) {
      return records.get(slug) || null;
    },

    async updateVisibility(slug, visibility) {
      const row = records.get(slug);
      if (!row) return null;
      row.visibility = normalizeVisibility(visibility);
      row.updated_at = new Date().toISOString();
      records.set(slug, row);
      return row;
    },

    async listPublic(limit = 30) {
      return [...records.values()]
        .filter((r) => r.visibility === 'public')
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, limit);
    },
  };
}

export function createD1RecordStore(db) {
  return {
    async create({ slug, kind, visibility = 'private', title, category = 'community', payload, artKey = null }) {
      const vis = normalizeVisibility(visibility);
      const accessToken = randomToken(20);
      const accessTokenHash = await sha256Hex(accessToken);
      const cleanTitle = String(title || 'Untitled').slice(0, 140);
      const cleanCategory = String(category || 'community').slice(0, 40);
      const now = new Date().toISOString();
      await db
        .prepare(`
          INSERT INTO records (slug, kind, visibility, access_token_hash, title, category, payload_json, art_key, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .bind(slug, kind, vis, accessTokenHash, cleanTitle, cleanCategory, JSON.stringify(payload), artKey, now, now)
        .run();

      return {
        slug,
        kind,
        visibility: vis,
        title: cleanTitle,
        category: cleanCategory,
        createdAt: now,
        accessToken,
        artKey,
        payload,
      };
    },

    async getRaw(slug) {
      return db.prepare('SELECT * FROM records WHERE slug = ?').bind(slug).first();
    },

    async updateVisibility(slug, visibility) {
      const vis = normalizeVisibility(visibility);
      const now = new Date().toISOString();
      await db
        .prepare('UPDATE records SET visibility = ?, updated_at = ? WHERE slug = ?')
        .bind(vis, now, slug)
        .run();
      return this.getRaw(slug);
    },

    async listPublic(limit = 30) {
      const res = await db
        .prepare("SELECT * FROM records WHERE visibility = 'public' ORDER BY created_at DESC LIMIT ?")
        .bind(limit)
        .all();
      return res?.results || [];
    },
  };
}

export function hydrateRecordRow(row) {
  if (!row) return null;
  let payload = {};
  try {
    payload = JSON.parse(row.payload_json || '{}');
  } catch {
    payload = {};
  }
  return {
    slug: row.slug,
    kind: row.kind,
    curated: false,
    visibility: row.visibility,
    title: row.title,
    category: row.category,
    artKey: row.art_key || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...payload,
  };
}

export async function verifyRecordAccess(row, accessToken) {
  if (!row) return false;
  if (!accessToken) return false;
  const hash = await sha256Hex(String(accessToken).trim());
  return hash === row.access_token_hash;
}

/** Persist a base64 `data:image/...` payload into R2 when `ART_BUCKET` is bound. */
export async function maybeStoreArtInR2({ bucket, slug, imageDataUrl }) {
  if (!bucket || !imageDataUrl || !String(imageDataUrl).startsWith('data:image/')) {
    return { artKey: null, publicArtUrl: imageDataUrl || null };
  }
  const match = String(imageDataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return { artKey: null, publicArtUrl: imageDataUrl };

  const contentType = match[1];
  const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
  const rawBin = atob(match[2]);
  const bytes = new Uint8Array(rawBin.length);
  for (let i = 0; i < rawBin.length; i += 1) bytes[i] = rawBin.charCodeAt(i);

  const artKey = `${slug}.${ext}`;
  await bucket.put(artKey, bytes, {
    httpMetadata: {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });
  return { artKey, publicArtUrl: `/art/${artKey}` };
}
