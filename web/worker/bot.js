/**
 * Dogmaticon Automated Social Bot Engine (Bluesky ATProto + X API v2).
 *
 * Design:
 *  - Bare `@dogmaticon` mention -> `ANALYZE` (worldview mix + hidden axiom + dry verdict + /s/:slug)
 *  - `@dogmaticon <instruction>` (e.g. "make this into a communist manifesto") -> `TRANSFORM`
 *
 * Cost & abuse protections:
 *  1. Idempotent mention tracking (`hasReplied` in D1) — never double-replies.
 *  2. Parent-post deduplication cache (`getParentCache` in D1) — if 50 users tag @dogmaticon on
 *     the same viral post, Jev + Muse are only called ONCE.
 *  3. Per-handle daily cap (`BOT_HANDLE_DAILY_LIMIT`, default 3/day) — prevents budget drain.
 *  4. Global daily/monthly spend cap (`checkAndReserveBudget`) + Jev safety/injection guard.
 *  5. Safe no-op when neither Bluesky nor X bot credentials are configured.
 */
import { formatCompactBreakdown, formatTransformReply } from '../shared/beliefIr.js';
import { slugifyTitle } from './store.js';
import { checkAndReserveBudget } from './budget.js';
import { runDogmaticonChat } from './chat.js';
import { createLlmCompleter } from './llm.js';
import { createJevClient } from './jev.js';

const BSKY_PUBLIC_API = 'https://bsky.social/xrpc';
const X_API_BASE = 'https://api.x.com/2';

function percentEncode(str) {
  return encodeURIComponent(String(str)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Pure WebCrypto OAuth 1.0a Authorization header builder for X API v2 (`POST /2/tweets`).
 * Never expires (unlike OAuth 2.0 user tokens) and works natively on Cloudflare Workers.
 */
export async function buildOAuth1Header({
  method,
  url,
  consumerKey,
  consumerSecret,
  accessToken,
  accessSecret,
}) {
  const parsed = new URL(url);
  const baseUrl = `${parsed.origin}${parsed.pathname}`;
  const nonceBytes = new Uint8Array(16);
  crypto.getRandomValues(nonceBytes);
  const nonce = [...nonceBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const timestamp = String(Math.floor(Date.now() / 1000));

  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_token: accessToken,
    oauth_version: '1.0',
  };

  const allParams = [];
  for (const [k, v] of parsed.searchParams.entries()) {
    allParams.push([percentEncode(k), percentEncode(v)]);
  }
  for (const [k, v] of Object.entries(oauthParams)) {
    allParams.push([percentEncode(k), percentEncode(v)]);
  }
  allParams.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const paramStr = allParams.map(([k, v]) => `${k}=${v}`).join('&');

  const sigBase = `${method.toUpperCase()}&${percentEncode(baseUrl)}&${percentEncode(paramStr)}`;
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(accessSecret)}`;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(signingKey),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(sigBase));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));

  const headerParams = { ...oauthParams, oauth_signature: sigB64 };
  const headerStr = Object.entries(headerParams)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${percentEncode(k)}="${percentEncode(v)}"`)
    .join(', ');
  return `OAuth ${headerStr}`;
}

function utcDayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Strip `@dogmaticon` (or custom handle) from a mention to decide ANALYZE vs TRANSFORM.
 */
export function parseBotMention(mentionText, botHandle = 'dogmaticon') {
  const escaped = String(botHandle || 'dogmaticon').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = String(mentionText || '')
    .replace(new RegExp(`@${escaped}(?:\\.[a-z0-9.-]+)?\\b[:,]?`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped || /^(analyze|xray|examine|check|read|this)$/i.test(stripped)) {
    return { mode: 'analyze', instruction: '' };
  }
  return { mode: 'transform', instruction: stripped };
}

/** In-memory bot state store for unit tests & local dev without D1. */
export function createMemoryBotStore() {
  const cursors = new Map();
  const replies = new Set();
  const parentCache = new Map();
  const handleQuotas = new Map();

  return {
    async getCursor(platform) {
      return cursors.get(platform) || null;
    },
    async setCursor(platform, cursor) {
      cursors.set(platform, cursor);
    },
    async hasReplied(platform, mentionId) {
      return replies.has(`${platform}:${mentionId}`);
    },
    async recordReply({ platform, mentionId }) {
      replies.add(`${platform}:${mentionId}`);
    },
    async getParentCache(platform, parentId, modeKey) {
      return parentCache.get(`${platform}:${parentId}:${modeKey}`) || null;
    },
    async setParentCache({ platform, parentId, modeKey, slug, compactReply }) {
      parentCache.set(`${platform}:${parentId}:${modeKey}`, { slug, compactReply });
    },
    async getHandleDailyCount(platform, handle, dayKey = utcDayKey()) {
      return handleQuotas.get(`${platform}:${handle}:${dayKey}`) || 0;
    },
    async incrementHandleDailyCount(platform, handle, dayKey = utcDayKey()) {
      const k = `${platform}:${handle}:${dayKey}`;
      const next = (handleQuotas.get(k) || 0) + 1;
      handleQuotas.set(k, next);
      return next;
    },
  };
}

/** D1-backed bot state store (table schema in `migrations/0004_bot_state.sql`). */
export function createD1BotStore(db) {
  return {
    async getCursor(platform) {
      const row = await db
        .prepare('SELECT cursor FROM bot_cursors WHERE platform = ?')
        .bind(platform)
        .first();
      return row?.cursor || null;
    },
    async setCursor(platform, cursor) {
      await db
        .prepare(`
          INSERT INTO bot_cursors (platform, cursor, updated_at)
          VALUES (?, ?, datetime('now'))
          ON CONFLICT(platform) DO UPDATE SET cursor = excluded.cursor, updated_at = datetime('now')
        `)
        .bind(platform, String(cursor || ''))
        .run();
    },
    async hasReplied(platform, mentionId) {
      const row = await db
        .prepare('SELECT 1 AS ok FROM bot_replies WHERE platform = ? AND mention_id = ?')
        .bind(platform, mentionId)
        .first();
      return Boolean(row?.ok);
    },
    async recordReply({ platform, mentionId, parentId, authorHandle, mode, slug, replyId }) {
      await db
        .prepare(`
          INSERT OR IGNORE INTO bot_replies
            (platform, mention_id, parent_id, author_handle, mode, slug, reply_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `)
        .bind(platform, mentionId, parentId, authorHandle, mode, slug || null, replyId || null)
        .run();
    },
    async getParentCache(platform, parentId, modeKey) {
      const row = await db
        .prepare('SELECT slug, compact_reply FROM bot_parent_cache WHERE platform = ? AND parent_id = ? AND mode_key = ?')
        .bind(platform, parentId, modeKey)
        .first();
      return row ? { slug: row.slug, compactReply: row.compact_reply } : null;
    },
    async setParentCache({ platform, parentId, modeKey, slug, compactReply }) {
      await db
        .prepare(`
          INSERT OR REPLACE INTO bot_parent_cache
            (platform, parent_id, mode_key, slug, compact_reply, created_at)
          VALUES (?, ?, ?, ?, ?, datetime('now'))
        `)
        .bind(platform, parentId, modeKey, slug, compactReply)
        .run();
    },
    async getHandleDailyCount(platform, handle, dayKey = utcDayKey()) {
      const row = await db
        .prepare('SELECT reply_count FROM bot_handle_quotas WHERE platform = ? AND author_handle = ? AND day_key = ?')
        .bind(platform, handle, dayKey)
        .first();
      return Number(row?.reply_count || 0);
    },
    async incrementHandleDailyCount(platform, handle, dayKey = utcDayKey()) {
      await db
        .prepare(`
          INSERT INTO bot_handle_quotas (platform, author_handle, day_key, reply_count, updated_at)
          VALUES (?, ?, ?, 1, datetime('now'))
          ON CONFLICT(platform, author_handle, day_key) DO UPDATE SET
            reply_count = reply_count + 1,
            updated_at = datetime('now')
        `)
        .bind(platform, handle, dayKey)
        .run();
      return this.getHandleDailyCount(platform, handle, dayKey);
    },
  };
}

/**
 * Core platform-agnostic handler for a single social mention.
 * Reuses the exact same Belief Compiler + Jev + Meta Muse + `/s/:slug` persistence as the web app.
 */
export async function handleBotMention(
  {
    platform,
    mentionId,
    parentId,
    parentText,
    mentionText,
    authorHandle,
    botHandle = 'dogmaticon',
  },
  {
    env = {},
    botStore,
    recordStore,
    budgetStore,
    llmComplete,
    jev = null,
    postReply,
    fetchImpl = globalThis.fetch,
  },
) {
  if (!mentionId || !parentId || !parentText || String(parentText).trim().length < 10) {
    return { status: 'skipped', reason: 'missing_parent_text' };
  }

  // 1. Idempotency check
  if (await botStore.hasReplied(platform, mentionId)) {
    return { status: 'skipped', reason: 'already_replied' };
  }

  // 2. Per-handle daily cooldown
  const handleLimit = Math.max(1, Number(env.BOT_HANDLE_DAILY_LIMIT ?? 3) || 3);
  const normHandle = String(authorHandle || 'unknown').toLowerCase();
  const dayKey = utcDayKey();
  const handleUsed = await botStore.getHandleDailyCount(platform, normHandle, dayKey);
  if (handleUsed >= handleLimit) {
    return { status: 'skipped', reason: 'handle_daily_limit' };
  }

  const parsedCmd = parseBotMention(mentionText, botHandle);
  const modeKey = parsedCmd.mode === 'analyze'
    ? 'analyze'
    : `transform:${parsedCmd.instruction.toLowerCase().slice(0, 80)}`;
  const baseUrl = String(env.PUBLIC_BASE_URL || 'https://dogmaticon.app').replace(/\/+$/, '');

  // 3. Parent-post deduplication cache ($0 on repeat tags on viral threads!)
  const cached = await botStore.getParentCache(platform, parentId, modeKey);
  if (cached?.compactReply) {
    const replyId = await postReply(cached.compactReply);
    await botStore.recordReply({
      platform,
      mentionId,
      parentId,
      authorHandle: normHandle,
      mode: parsedCmd.mode,
      slug: cached.slug,
      replyId,
    });
    await botStore.incrementHandleDailyCount(platform, normHandle, dayKey);
    return { status: 'replied', cached: true, slug: cached.slug, replyText: cached.compactReply, replyId };
  }

  // 4. Global spend cap check
  const budget = await checkAndReserveBudget({
    store: budgetStore,
    env: { ...env, IP_DAILY_LIMIT: 500 },
    clientIp: `bot:${platform}:${normHandle}`,
    action: parsedCmd.mode === 'transform' ? 'swap' : 'xray',
    isByok: false,
  });
  if (!budget.allowed) {
    return { status: 'skipped', reason: budget.code || 'budget_exceeded' };
  }

  // 5. Run Belief Compiler (ANALYZE or 1-shot TRANSFORM)
  const result = await runDogmaticonChat(
    {
      message: String(parentText).trim(),
      transformInstruction: parsedCmd.mode === 'transform' ? parsedCmd.instruction : '',
      forceParse: true,
    },
    { llmComplete, jev, fetch: fetchImpl },
  );

  // 6. Persist public `/s/:slug` receipt
  let slug = null;
  let compactReply = '';
  if (result.mode === 'transform' && result.transform) {
    const title = `${result.ir?.title || 'Post'} → ${result.transform.targetLens}`.slice(0, 110);
    slug = slugifyTitle(title);
    const shareUrl = `${baseUrl}/s/${slug}`;
    compactReply = formatTransformReply(result.transform, { shareUrl });
    await recordStore.create({
      slug,
      kind: 'transform',
      visibility: 'public',
      title,
      category: 'community',
      payload: {
        ir: result.ir,
        worldviewMix: result.worldviewMix,
        transform: result.transform,
        compactReply,
        modelUsed: result.model,
      },
    });
  } else if (result.ir) {
    const title = result.ir.title || 'Belief Analysis';
    slug = slugifyTitle(title);
    const shareUrl = `${baseUrl}/s/${slug}`;
    compactReply = formatCompactBreakdown(result.ir, result.worldviewMix, { shareUrl });
    await recordStore.create({
      slug,
      kind: 'belief',
      visibility: 'public',
      title,
      category: 'community',
      payload: {
        ir: result.ir,
        worldviewMix: result.worldviewMix,
        compactReply,
        modelUsed: result.model,
      },
    });
  } else {
    return { status: 'skipped', reason: 'empty_result' };
  }

  // 7. Cache + post reply + record idempotency
  await botStore.setParentCache({ platform, parentId, modeKey, slug, compactReply });
  const replyId = await postReply(compactReply);
  await botStore.recordReply({
    platform,
    mentionId,
    parentId,
    authorHandle: normHandle,
    mode: parsedCmd.mode,
    slug,
    replyId,
  });
  await botStore.incrementHandleDailyCount(platform, normHandle, dayKey);

  return { status: 'replied', cached: false, slug, replyText: compactReply, replyId };
}

/**
 * Poll Bluesky (`ATProto`, $0 free API) notifications and reply to new `@dogmaticon` mentions.
 */
export async function pollBlueskyMentions(deps) {
  const { env = {}, fetchImpl = globalThis.fetch } = deps;
  const identifier = String(env.BSKY_HANDLE || '').trim();
  const password = String(env.BSKY_APP_PASSWORD || '').trim();
  if (!identifier || !password) return { platform: 'bluesky', active: false, processed: 0 };

  const pds = String(env.BSKY_PDS_URL || BSKY_PUBLIC_API).replace(/\/+$/, '');
  const sessionRes = await fetchImpl(`${pds}/com.atproto.server.createSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  if (!sessionRes.ok) return { platform: 'bluesky', active: true, error: `auth_http_${sessionRes.status}` };
  const session = await sessionRes.json();
  const authHeaders = {
    Authorization: `Bearer ${session.accessJwt}`,
    'Content-Type': 'application/json',
  };

  const notifRes = await fetchImpl(`${pds}/app.bsky.notification.listNotifications?limit=15`, {
    headers: authHeaders,
  });
  if (!notifRes.ok) return { platform: 'bluesky', active: true, error: `notif_http_${notifRes.status}` };
  const { notifications = [] } = await notifRes.json();

  const mentions = notifications.filter(
    (n) => (n.reason === 'mention' || n.reason === 'reply') && !n.isRead && n.record?.reply?.parent?.uri,
  );

  let processed = 0;
  for (const n of mentions.slice(0, 5)) {
    const parentUri = n.record.reply.parent.uri;
    const rootRef = n.record.reply.root || n.record.reply.parent;
    const parentRes = await fetchImpl(
      `${pds}/app.bsky.feed.getPosts?uris=${encodeURIComponent(parentUri)}`,
      { headers: authHeaders },
    );
    if (!parentRes.ok) continue;
    const parentData = await parentRes.json();
    const parentPost = parentData?.posts?.[0];
    const parentText = parentPost?.record?.text || '';
    if (!parentText) continue;

    await handleBotMention(
      {
        platform: 'bluesky',
        mentionId: n.uri,
        parentId: parentUri,
        parentText,
        mentionText: n.record?.text || '',
        authorHandle: n.author?.handle || n.author?.did || 'unknown',
        botHandle: identifier.split('.')[0],
      },
      {
        ...deps,
        postReply: async (text) => {
          const postRes = await fetchImpl(`${pds}/com.atproto.repo.createRecord`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              repo: session.did,
              collection: 'app.bsky.feed.post',
              record: {
                $type: 'app.bsky.feed.post',
                text: text.slice(0, 300),
                createdAt: new Date().toISOString(),
                reply: {
                  root: { uri: rootRef.uri, cid: rootRef.cid },
                  parent: { uri: n.uri, cid: n.cid },
                },
              },
            }),
          });
          if (!postRes.ok) throw new Error(`Bluesky post failed (${postRes.status})`);
          const posted = await postRes.json();
          return posted.uri || null;
        },
      },
    ).catch(() => null);
    processed += 1;
  }

  return { platform: 'bluesky', active: true, processed };
}

/**
 * Poll X/Twitter API v2 mentions (`X_BOT_BEARER_TOKEN` + `X_BOT_USER_ID` + `X_BOT_ACCESS_TOKEN`).
 */
export async function pollXMentions(deps) {
  const { env = {}, botStore, fetchImpl = globalThis.fetch } = deps;
  const userId = String(env.X_BOT_USER_ID || '').trim();
  const bearer = String(env.X_BOT_BEARER_TOKEN || '').trim();
  const writeToken = String(env.X_BOT_ACCESS_TOKEN || bearer).trim();
  if (!userId || !bearer) return { platform: 'x', active: false, processed: 0 };

  const sinceId = await botStore.getCursor('x');
  const params = new URLSearchParams({
    max_results: '10',
    'tweet.fields': 'author_id,referenced_tweets',
    expansions: 'author_id,referenced_tweets.id',
  });
  if (sinceId) params.set('since_id', sinceId);

  const res = await fetchImpl(`${X_API_BASE}/users/${encodeURIComponent(userId)}/mentions?${params}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });
  if (!res.ok) return { platform: 'x', active: true, error: `mentions_http_${res.status}` };
  const payload = await res.json();
  const tweets = payload?.data || [];
  if (!tweets.length) return { platform: 'x', active: true, processed: 0 };

  const includedTweets = new Map((payload?.includes?.tweets || []).map((t) => [t.id, t]));
  const includedUsers = new Map((payload?.includes?.users || []).map((u) => [u.id, u]));

  let newestId = sinceId;
  let processed = 0;
  for (const t of tweets.slice(0, 5)) {
    if (!newestId || BigInt(t.id) > BigInt(newestId)) newestId = t.id;
    const parentRef = (t.referenced_tweets || []).find((r) => r.type === 'replied_to');
    if (!parentRef) continue;
    const parentTweet = includedTweets.get(parentRef.id);
    if (!parentTweet?.text) continue;
    const author = includedUsers.get(t.author_id);

    await handleBotMention(
      {
        platform: 'x',
        mentionId: t.id,
        parentId: parentRef.id,
        parentText: parentTweet.text,
        mentionText: t.text,
        authorHandle: author?.username || t.author_id || 'unknown',
        botHandle: String(env.X_BOT_HANDLE || 'dogmaticon'),
      },
      {
        ...deps,
        postReply: async (text) => {
          const postUrl = `${X_API_BASE}/tweets`;
          const hasOAuth1 = Boolean(
            env.X_API_KEY && env.X_API_SECRET && env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET,
          );
          const authHeader = hasOAuth1
            ? await buildOAuth1Header({
                method: 'POST',
                url: postUrl,
                consumerKey: env.X_API_KEY,
                consumerSecret: env.X_API_SECRET,
                accessToken: env.X_ACCESS_TOKEN,
                accessSecret: env.X_ACCESS_SECRET,
              })
            : `Bearer ${writeToken}`;

          const postRes = await fetchImpl(postUrl, {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: text.slice(0, 280),
              reply: { in_reply_to_tweet_id: t.id },
            }),
          });
          if (!postRes.ok) throw new Error(`X reply failed (${postRes.status})`);
          const posted = await postRes.json();
          return posted?.data?.id || null;
        },
      },
    ).catch(() => null);
    processed += 1;
  }

  if (newestId && newestId !== sinceId) {
    await botStore.setCursor('x', newestId);
  }
  return { platform: 'x', active: true, processed };
}

/**
 * Cloudflare Worker `scheduled()` entrypoint (runs every 2 minutes via `wrangler.jsonc` cron).
 */
export async function runScheduledBotPoll(env, { budgetStore, recordStore, botStore, fetchImpl = globalThis.fetch } = {}) {
  const hasBsky = Boolean(env?.BSKY_HANDLE && env?.BSKY_APP_PASSWORD);
  const hasX = Boolean(env?.X_BOT_USER_ID && env?.X_BOT_BEARER_TOKEN);
  if (!hasBsky && !hasX) {
    return { active: false, results: [] };
  }

  const llmComplete = createLlmCompleter({ env, fetch: fetchImpl });
  const jev = createJevClient({ env, fetch: fetchImpl });
  const deps = { env, budgetStore, recordStore, botStore, llmComplete, jev, fetchImpl };

  const results = await Promise.all([
    hasBsky ? pollBlueskyMentions(deps) : Promise.resolve({ platform: 'bluesky', active: false, processed: 0 }),
    hasX ? pollXMentions(deps) : Promise.resolve({ platform: 'x', active: false, processed: 0 }),
  ]);

  return { active: true, results };
}
