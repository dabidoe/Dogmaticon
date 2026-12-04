/**
 * Dogmaticon Minimal X Bot POC Adapter (X API v2 only — Bluesky dropped).
 *
 * Cost-minimized design:
 *  - ZERO URLs in automated X replies ($0.01 summoned reply vs $0.20 with URL).
 *    Canonical domain (`dogmaticon.org`) belongs in the account profile only.
 *  - Incremental mention polling (`since_id`) with minimal fields (`referenced_tweets,author_id`);
 *    no user profile lookups, no thread walks, no images/attachments.
 *  - Reuses existing `runDogmaticonChat` Belief IR compiler (zero duplicated logic).
 *  - Hard $5.00 initial X API spending budget (`X_API_BUDGET_CENTS`, default 500).
 *    Estimated X API cost per successful invocation: ~$0.016 (1.6 cents).
 *
 * Operating modes (`X_BOT_MODE`, default `dry-run`):
 *  - `dry-run`         : compiles & logs URL-free reply to `bot_queue` (status=`dry_run`); never posts.
 *  - `manual-approval` : compiles & queues reply in `bot_queue` (status=`pending_approval`); never auto-posts.
 *  - `live`            : ONLY active when BOTH `X_BOT_MODE=live` AND `X_BOT_APPROVED=true`
 *                        (hard safety lock until X grants written approval for AI automated replies).
 */
import { formatXBotReply } from '../shared/voice.js';
import { checkAndReserveBudget } from './budget.js';
import { runDogmaticonChat } from './chat.js';
import { createLlmCompleter } from './llm.js';
import { createJevClient } from './jev.js';

const X_API_BASE = 'https://api.x.com/2';

// Conservative X API cost estimates (US cents) for budget tracking (~$0.016 per successful invocation)
export const X_API_COST_CENTS = {
  mentionPollRead: 0.3,
  parentTweetRead: 0.3,
  replyWrite: 1.0,
};

export const DEFAULT_X_API_BUDGET_CENTS = 500; // Hard $5.00 initial cap

function percentEncode(str) {
  return encodeURIComponent(String(str)).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Pure WebCrypto OAuth 1.0a Authorization header builder for X API v2 (`POST /2/tweets`).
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
 * Resolve effective operating mode with hard approval lock.
 * Live automated replies stay disabled unless BOTH `X_BOT_MODE=live` AND `X_BOT_APPROVED=true`.
 */
export function resolveBotMode(env = {}) {
  const requested = String(env.X_BOT_MODE || 'dry-run').trim().toLowerCase();
  const approved = String(env.X_BOT_APPROVED || '').trim().toLowerCase() === 'true';
  if (requested === 'live') {
    return {
      requested,
      effective: approved ? 'live' : 'dry-run',
      approved,
      approvalBlocked: !approved,
    };
  }
  if (requested === 'manual-approval') {
    return { requested, effective: 'manual-approval', approved, approvalBlocked: false };
  }
  return { requested: 'dry-run', effective: 'dry-run', approved, approvalBlocked: false };
}

/**
 * Parse an X mention for explicit invocation or opt-out.
 *
 * Recognizes:
 *  - `@dogmaticon compile` (and `examine` / `analyze`) -> `{ action: 'compile' }`
 *  - `@dogmaticon opt-out` / `optout` / `stop` / `unsubscribe` -> `{ action: 'opt_out' }`
 *  - Any other casual mention without an explicit summon verb -> `{ action: 'ignore' }`
 */
export function parseBotMention(mentionText, botHandle = 'dogmaticon') {
  const escaped = String(botHandle || 'dogmaticon').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const raw = String(mentionText || '');
  const mentionRe = new RegExp(`@${escaped}\\b[:,]?\\s*([a-z-]+)?(.*)$`, 'i');
  const match = raw.match(mentionRe);
  if (!match) return { action: 'ignore', command: '' };

  const cmd = String(match[1] || '').trim().toLowerCase();
  const rest = String(match[2] || '').trim();
  if (/^(opt-out|optout|stop|unsubscribe)$/.test(cmd)) {
    return { action: 'opt_out', command: cmd };
  }
  if (/^(compile|examine|analyze)$/.test(cmd)) {
    return { action: 'compile', command: cmd };
  }
  if (/^(debate|refute|support)$/.test(cmd)) {
    const asMatch = rest.match(/^(?:this|it)?\s*as\s+([^\n.!?]{2,60})/i);
    const persona = asMatch ? asMatch[1].trim() : '';
    const instruction = persona ? `${cmd} as ${persona}` : cmd;
    return { action: 'debate', command: cmd, persona, instruction };
  }
  return { action: 'ignore', command: cmd };
}

/** In-memory bot store for tests and local dev without D1. */
export function createMemoryBotStore() {
  const cursors = new Map();
  const replies = new Set();
  const parentCache = new Map();
  const handleQuotas = new Map();
  const optOuts = new Set();
  const queue = new Map();
  const xSpend = { spentCents: 0, readCount: 0, writeCount: 0 };

  return {
    async getCursor(platform = 'x') {
      return cursors.get(platform) || null;
    },
    async setCursor(platform = 'x', cursor) {
      cursors.set(platform, cursor);
    },
    async hasReplied(platform = 'x', mentionId) {
      return replies.has(`${platform}:${mentionId}`);
    },
    async recordReply({ platform = 'x', mentionId }) {
      replies.add(`${platform}:${mentionId}`);
    },
    async getParentCache(platform = 'x', parentId, modeKey = 'compile') {
      return parentCache.get(`${platform}:${parentId}:${modeKey}`) || null;
    },
    async setParentCache({ platform = 'x', parentId, modeKey = 'compile', compactReply }) {
      parentCache.set(`${platform}:${parentId}:${modeKey}`, { compactReply });
    },
    async getHandleCount(platform = 'x', userId, dayKey = utcDayKey()) {
      return handleQuotas.get(`${platform}:${userId}:${dayKey}`) || 0;
    },
    async incrementHandleCount(platform = 'x', userId, dayKey = utcDayKey()) {
      const k = `${platform}:${userId}:${dayKey}`;
      const next = (handleQuotas.get(k) || 0) + 1;
      handleQuotas.set(k, next);
      return next;
    },
    async isOptedOut(userId) {
      return optOuts.has(String(userId));
    },
    async recordOptOut(userId) {
      optOuts.add(String(userId));
    },
    async getOptOutCount() {
      return optOuts.size;
    },
    async getXSpend() {
      return { ...xSpend };
    },
    async addXSpend({ cents = 0, reads = 0, writes = 0 }) {
      xSpend.spentCents = Number((xSpend.spentCents + cents).toFixed(4));
      xSpend.readCount += reads;
      xSpend.writeCount += writes;
      return { ...xSpend };
    },
    async enqueueReply(entry) {
      const now = new Date().toISOString();
      const row = {
        mention_id: entry.mentionId,
        author_id: entry.authorId,
        parent_tweet_id: entry.parentTweetId || null,
        status: entry.status,
        reply_text: entry.replyText,
        est_x_cents: Number(entry.estXCents || 0),
        posted_reply_id: entry.postedReplyId || null,
        created_at: now,
        updated_at: now,
      };
      queue.set(entry.mentionId, row);
      return row;
    },
    async getQueueItem(mentionId) {
      return queue.get(mentionId) || null;
    },
    async updateQueueStatus(mentionId, status, postedReplyId = null) {
      const prev = queue.get(mentionId);
      if (!prev) return null;
      const next = {
        ...prev,
        status,
        posted_reply_id: postedReplyId ?? prev.posted_reply_id,
        updated_at: new Date().toISOString(),
      };
      queue.set(mentionId, next);
      return next;
    },
    async listQueue(limit = 30) {
      return [...queue.values()]
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
        .slice(0, limit);
    },
  };
}

/** D1-backed bot store. */
export function createD1BotStore(db) {
  return {
    async getCursor(platform = 'x') {
      const row = await db.prepare('SELECT cursor FROM bot_cursors WHERE platform = ?').bind(platform).first();
      return row?.cursor || null;
    },
    async setCursor(platform = 'x', cursor) {
      await db
        .prepare(`
          INSERT INTO bot_cursors (platform, cursor, updated_at)
          VALUES (?, ?, datetime('now'))
          ON CONFLICT(platform) DO UPDATE SET cursor = excluded.cursor, updated_at = datetime('now')
        `)
        .bind(platform, cursor)
        .run();
    },
    async hasReplied(platform = 'x', mentionId) {
      const row = await db
        .prepare('SELECT 1 AS ok FROM bot_replies WHERE platform = ? AND mention_id = ?')
        .bind(platform, mentionId)
        .first();
      return Boolean(row?.ok);
    },
    async recordReply({ platform = 'x', mentionId, parentId = '', authorId = '', mode = 'compile', replyId = null }) {
      await db
        .prepare(`
          INSERT OR IGNORE INTO bot_replies (platform, mention_id, parent_id, author_handle, mode, slug, reply_id, created_at)
          VALUES (?, ?, ?, ?, ?, NULL, ?, datetime('now'))
        `)
        .bind(platform, mentionId, parentId, authorId, mode, replyId)
        .run();
    },
    async getParentCache(platform = 'x', parentId, modeKey = 'compile') {
      const row = await db
        .prepare('SELECT compact_reply FROM bot_parent_cache WHERE platform = ? AND parent_id = ? AND mode_key = ?')
        .bind(platform, parentId, modeKey)
        .first();
      return row ? { compactReply: row.compact_reply } : null;
    },
    async setParentCache({ platform = 'x', parentId, modeKey = 'compile', compactReply }) {
      await db
        .prepare(`
          INSERT OR REPLACE INTO bot_parent_cache (platform, parent_id, mode_key, slug, compact_reply, created_at)
          VALUES (?, ?, ?, 'x-poc', ?, datetime('now'))
        `)
        .bind(platform, parentId, modeKey, compactReply)
        .run();
    },
    async getHandleCount(platform = 'x', userId, dayKey = utcDayKey()) {
      const row = await db
        .prepare('SELECT reply_count FROM bot_handle_quotas WHERE platform = ? AND author_handle = ? AND day_key = ?')
        .bind(platform, userId, dayKey)
        .first();
      return Number(row?.reply_count || 0);
    },
    async incrementHandleCount(platform = 'x', userId, dayKey = utcDayKey()) {
      await db
        .prepare(`
          INSERT INTO bot_handle_quotas (platform, author_handle, day_key, reply_count, updated_at)
          VALUES (?, ?, ?, 1, datetime('now'))
          ON CONFLICT(platform, author_handle, day_key) DO UPDATE SET
            reply_count = reply_count + 1,
            updated_at = datetime('now')
        `)
        .bind(platform, userId, dayKey)
        .run();
      return this.getHandleCount(platform, userId, dayKey);
    },
    async isOptedOut(userId) {
      const row = await db.prepare('SELECT 1 AS ok FROM bot_opt_outs WHERE user_id = ?').bind(String(userId)).first();
      return Boolean(row?.ok);
    },
    async recordOptOut(userId) {
      await db
        .prepare("INSERT OR IGNORE INTO bot_opt_outs (user_id, created_at) VALUES (?, datetime('now'))")
        .bind(String(userId))
        .run();
    },
    async getOptOutCount() {
      const row = await db.prepare('SELECT COUNT(*) AS cnt FROM bot_opt_outs').first();
      return Number(row?.cnt || 0);
    },
    async getXSpend() {
      const row = await db.prepare('SELECT spent_cents, read_count, write_count FROM bot_x_spend WHERE id = 1').first();
      return {
        spentCents: Number(row?.spent_cents || 0),
        readCount: Number(row?.read_count || 0),
        writeCount: Number(row?.write_count || 0),
      };
    },
    async addXSpend({ cents = 0, reads = 0, writes = 0 }) {
      await db
        .prepare(`
          INSERT INTO bot_x_spend (id, spent_cents, read_count, write_count, updated_at)
          VALUES (1, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            spent_cents = ROUND(spent_cents + excluded.spent_cents, 4),
            read_count = read_count + excluded.read_count,
            write_count = write_count + excluded.write_count,
            updated_at = datetime('now')
        `)
        .bind(cents, reads, writes)
        .run();
      return this.getXSpend();
    },
    async enqueueReply(entry) {
      await db
        .prepare(`
          INSERT OR REPLACE INTO bot_queue (
            mention_id, author_id, parent_tweet_id, status, reply_text,
            est_x_cents, posted_reply_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `)
        .bind(
          entry.mentionId,
          entry.authorId,
          entry.parentTweetId || null,
          entry.status,
          entry.replyText,
          Number(entry.estXCents || 0),
          entry.postedReplyId || null,
        )
        .run();
      return this.getQueueItem(entry.mentionId);
    },
    async getQueueItem(mentionId) {
      return db.prepare('SELECT * FROM bot_queue WHERE mention_id = ?').bind(mentionId).first();
    },
    async updateQueueStatus(mentionId, status, postedReplyId = null) {
      await db
        .prepare(`
          UPDATE bot_queue
          SET status = ?, posted_reply_id = COALESCE(?, posted_reply_id), updated_at = datetime('now')
          WHERE mention_id = ?
        `)
        .bind(status, postedReplyId, mentionId)
        .run();
      return this.getQueueItem(mentionId);
    },
    async listQueue(limit = 30) {
      const res = await db
        .prepare('SELECT * FROM bot_queue ORDER BY created_at DESC LIMIT ?')
        .bind(limit)
        .all();
      return res?.results || [];
    },
  };
}

/**
 * Post a single URL-free reply tweet via X API v2 (`POST /2/tweets`).
 */
export async function postXReply({ replyText, inReplyToTweetId, env = {}, fetchImpl = globalThis.fetch }) {
  const url = `${X_API_BASE}/tweets`;
  const headers = { 'Content-Type': 'application/json' };

  if (env.X_API_KEY && env.X_API_SECRET && env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET) {
    headers.Authorization = await buildOAuth1Header({
      method: 'POST',
      url,
      consumerKey: env.X_API_KEY,
      consumerSecret: env.X_API_SECRET,
      accessToken: env.X_ACCESS_TOKEN,
      accessSecret: env.X_ACCESS_SECRET,
    });
  } else if (env.X_BOT_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${env.X_BOT_ACCESS_TOKEN}`;
  } else {
    throw new Error('X write credentials not configured.');
  }

  const res = await fetchImpl(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: replyText,
      reply: { in_reply_to_tweet_id: inReplyToTweetId },
    }),
  });
  if (!res.ok) {
    throw new Error(`X POST /2/tweets failed (HTTP ${res.status}).`);
  }
  const data = await res.json();
  return data?.data?.id || null;
}

/**
 * Process a single X mention through all safety guards, existing Belief IR compiler,
 * URL-free ≤280-char formatter, and mode-aware dispatch (dry-run / manual-approval / live).
 */
export async function handleBotMention(
  {
    mentionId,
    parentId = '',
    parentText = '',
    mentionText = '',
    authorId = '',
  },
  deps,
) {
  const { env = {}, botStore, budgetStore, llmComplete, jevClient = null, postReply } = deps;
  const botUserId = String(env.X_BOT_USER_ID || '').trim();
  const botHandle = String(env.X_BOT_HANDLE || 'dogmaticon').trim();
  const handleDailyLimit = Math.max(1, Number(env.BOT_HANDLE_DAILY_LIMIT ?? 3) || 3);
  const xBudgetCents = Math.max(1, Number(env.X_API_BUDGET_CENTS ?? DEFAULT_X_API_BUDGET_CENTS) || DEFAULT_X_API_BUDGET_CENTS);
  const modeInfo = resolveBotMode(env);

  // 1. Bot-loop prevention: never reply to self
  if (botUserId && String(authorId) === botUserId) {
    return { status: 'skipped', reason: 'self_mention' };
  }

  // 2. Idempotency: never process a mention twice
  if (await botStore.hasReplied('x', mentionId)) {
    return { status: 'skipped', reason: 'already_replied' };
  }

  // 3. Parse explicit invocation or opt-out
  const parsed = parseBotMention(mentionText, botHandle);
  if (parsed.action === 'opt_out') {
    if (authorId) await botStore.recordOptOut(authorId);
    await botStore.recordReply({ platform: 'x', mentionId, parentId, authorId, mode: 'opt_out' });
    return { status: 'opted_out', reason: 'user_opted_out' };
  }
  if (parsed.action !== 'compile' && parsed.action !== 'debate') {
    return { status: 'skipped', reason: 'not_explicit_invocation' };
  }

  // 4. Opt-out enforcement
  if (authorId && (await botStore.isOptedOut(authorId))) {
    return { status: 'skipped', reason: 'opted_out' };
  }

  // 5. Hard $5.00 X API spend cap check
  const spend = await botStore.getXSpend();
  if (spend.spentCents + X_API_COST_CENTS.replyWrite > xBudgetCents) {
    return { status: 'skipped', reason: 'x_api_budget_exhausted', spentCents: spend.spentCents };
  }

  // 6. Per-user daily rate limit
  const dayKey = utcDayKey();
  if (authorId) {
    const used = await botStore.getHandleCount('x', authorId, dayKey);
    if (used >= handleDailyLimit) {
      return { status: 'skipped', reason: 'user_daily_limit' };
    }
  }

  // 7. Determine source argument (prefer parent tweet; fall back to mention text minus command)
  const fallbackText = String(mentionText || '')
    .replace(new RegExp(`@${botHandle}\\b[:,]?\\s*(compile|examine|analyze)?`, 'gi'), '')
    .trim();
  const sourceText = String(parentText || '').trim() || fallbackText;
  if (sourceText.length < 15) {
    return { status: 'skipped', reason: 'source_too_short' };
  }

  // 8. Check parent-post deduplication cache before calling inference
  const cacheKeyId = parentId || mentionId;
  const modeKey = parsed.action === 'debate' ? `debate:${parsed.instruction.toLowerCase()}` : 'compile';
  let replyText = null;
  let cached = false;

  const hit = parentId ? await botStore.getParentCache('x', parentId, modeKey) : null;
  if (hit?.compactReply) {
    replyText = hit.compactReply;
    cached = true;
  } else {
    // Check global inference budget before calling LLM/Jev
    if (budgetStore) {
      const budget = await checkAndReserveBudget({
        store: budgetStore,
        env,
        clientIp: `xbot:${authorId || mentionId}`,
        action: 'xray',
        isByok: false,
      });
      if (!budget.allowed) {
        return { status: 'skipped', reason: 'inference_budget_reached' };
      }
    }

    // Reuse existing Dogmaticon Belief IR compiler (+ debate/refute/support mode) directly
    const compiled = await runDogmaticonChat(
      {
        message: sourceText,
        forceParse: true,
        ...(parsed.action === 'debate' ? { transformInstruction: parsed.instruction } : {}),
      },
      { llmComplete, jevClient },
    );

    replyText = parsed.action === 'debate'
      ? String(compiled.compactReply || compiled.reply || '').slice(0, 280)
      : formatXBotReply(compiled.ir, compiled.worldviewMix, { maxChars: 280 });
    if (parentId) {
      await botStore.setParentCache({
        platform: 'x',
        parentId: cacheKeyId,
        modeKey,
        compactReply: replyText,
      });
    }
  }

  // 9. Mode-aware dispatch (dry-run / manual-approval / approval-locked live)
  if (modeInfo.effective === 'dry-run') {
    await botStore.enqueueReply({
      mentionId,
      authorId,
      parentTweetId: parentId || null,
      status: 'dry_run',
      replyText,
      estXCents: X_API_COST_CENTS.replyWrite,
    });
    await botStore.recordReply({ platform: 'x', mentionId, parentId, authorId, mode: 'dry_run' });
    return {
      status: 'dry_run',
      approvalBlocked: modeInfo.approvalBlocked,
      cached,
      replyText,
    };
  }

  if (modeInfo.effective === 'manual-approval') {
    await botStore.enqueueReply({
      mentionId,
      authorId,
      parentTweetId: parentId || null,
      status: 'pending_approval',
      replyText,
      estXCents: X_API_COST_CENTS.replyWrite,
    });
    await botStore.recordReply({ platform: 'x', mentionId, parentId, authorId, mode: 'pending_approval' });
    return {
      status: 'pending_approval',
      cached,
      replyText,
    };
  }

  // Live mode (only reachable when X_BOT_MODE=live AND X_BOT_APPROVED=true)
  const replyId = typeof postReply === 'function'
    ? await postReply(replyText, mentionId)
    : await postXReply({ replyText, inReplyToTweetId: mentionId, env });

  await botStore.addXSpend({ cents: X_API_COST_CENTS.replyWrite, writes: 1 });
  if (authorId) await botStore.incrementHandleCount('x', authorId, dayKey);
  await botStore.enqueueReply({
    mentionId,
    authorId,
    parentTweetId: parentId || null,
    status: 'posted',
    replyText,
    estXCents: X_API_COST_CENTS.replyWrite,
    postedReplyId: replyId,
  });
  await botStore.recordReply({ platform: 'x', mentionId, parentId, authorId, mode: 'live', replyId });

  return {
    status: 'replied',
    cached,
    replyId,
    replyText,
  };
}

/**
 * Incremental X mentions poller (minimal fields, no user profile or thread lookups).
 * Safe no-op unless `X_BOT_USER_ID` and `X_BOT_BEARER_TOKEN` are configured.
 */
export async function runScheduledBotPoll(env = {}, deps = {}) {
  const userId = String(env.X_BOT_USER_ID || '').trim();
  const bearer = String(env.X_BOT_BEARER_TOKEN || '').trim();
  if (!userId || !bearer) {
    return { ok: true, skipped: true, reason: 'x_bot_not_configured' };
  }

  const fetchImpl = deps.fetch || globalThis.fetch;
  const botStore = deps.botStore || createMemoryBotStore();
  const xBudgetCents = Math.max(1, Number(env.X_API_BUDGET_CENTS ?? DEFAULT_X_API_BUDGET_CENTS) || DEFAULT_X_API_BUDGET_CENTS);

  // Stop polling immediately if hard $5 X API cap is reached
  const spendBefore = await botStore.getXSpend();
  if (spendBefore.spentCents >= xBudgetCents) {
    return { ok: true, skipped: true, reason: 'x_api_budget_exhausted', spentCents: spendBefore.spentCents };
  }

  const sinceId = await botStore.getCursor('x');
  const params = new URLSearchParams({
    max_results: '10',
    'tweet.fields': 'referenced_tweets,author_id',
  });
  if (sinceId) params.set('since_id', sinceId);

  const pollRes = await fetchImpl(`${X_API_BASE}/users/${encodeURIComponent(userId)}/mentions?${params.toString()}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });
  await botStore.addXSpend({ cents: X_API_COST_CENTS.mentionPollRead, reads: 1 });
  if (!pollRes.ok) {
    return { ok: false, error: `X mentions poll failed (HTTP ${pollRes.status}).` };
  }

  const payload = await pollRes.json();
  const mentions = Array.isArray(payload?.data) ? payload.data : [];
  if (payload?.meta?.newest_id) {
    await botStore.setCursor('x', String(payload.meta.newest_id));
  }
  if (!mentions.length) {
    return { ok: true, processed: 0, results: [] };
  }

  const llmComplete = deps.llmComplete || createLlmCompleter({ fetch: fetchImpl, env });
  const jevClient = deps.jevClient || (env.JEV_API_KEY ? createJevClient({ fetch: fetchImpl, env }) : null);
  const botHandle = String(env.X_BOT_HANDLE || 'dogmaticon').trim();

  const results = [];
  for (const m of mentions.reverse()) {
    // Pre-filter before spending a parent-tweet read!
    const parsed = parseBotMention(m.text || '', botHandle);
    if (parsed.action === 'ignore') {
      results.push({ mentionId: m.id, status: 'skipped', reason: 'not_explicit_invocation' });
      continue;
    }

    let parentId = '';
    let parentText = '';
    if (parsed.action === 'compile') {
      const ref = (m.referenced_tweets || []).find((r) => r.type === 'replied_to' || r.type === 'quoted');
      if (ref?.id) {
        parentId = String(ref.id);
        const cachedParent = await botStore.getParentCache('x', parentId, 'compile');
        if (!cachedParent) {
          const pRes = await fetchImpl(
            `${X_API_BASE}/tweets/${encodeURIComponent(parentId)}?tweet.fields=text,author_id`,
            { headers: { Authorization: `Bearer ${bearer}` } },
          );
          await botStore.addXSpend({ cents: X_API_COST_CENTS.parentTweetRead, reads: 1 });
          if (pRes.ok) {
            const pData = await pRes.json();
            parentText = String(pData?.data?.text || '');
          }
        }
      }
    }

    const r = await handleBotMention(
      {
        mentionId: String(m.id),
        parentId,
        parentText,
        mentionText: String(m.text || ''),
        authorId: String(m.author_id || ''),
      },
      {
        env,
        botStore,
        budgetStore: deps.budgetStore,
        llmComplete,
        jevClient,
        postReply: deps.postReply,
      },
    );
    results.push({ mentionId: m.id, ...r });
  }

  return { ok: true, processed: results.length, results };
}
