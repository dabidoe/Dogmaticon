/**
 * Usage Telemetry, Per-User Daily Quota & Admin Overview Store (D1 + Memory).
 *
 * Tracks:
 *  - Signed-in Firebase users (run counts, prompt/completion tokens, estimated cost)
 *  - Per-user daily quota (`USER_DAILY_LIMIT`, default 20) vs anonymous free quota (`ANON_FREE_LIMIT`, default 3)
 *  - Individual usage events (prompt/completion tokens, model, endpoint, BYOK flag, status/error)
 *  - Admin overview aggregations (today / 7d / 30d / all-time, model breakdown, top users, recent events)
 */

// Per-model pricing in US cents per 1M tokens.
// - Meta Muse Ember (`muse-ember-1.0`): $0.10/M input ($0.004/M cached), $0.50/M output (incl. reasoning)
// - TypeSafe System One (`jev-*`): $0.042/M input, $0 output
// - Conservative fallback when model is unknown: $0.25/M input, $1.00/M output
export const MODEL_PRICING_CENTS_PER_1M = {
  'muse-ember-1.0': { input: 10, cachedInput: 0.4, output: 50 },
  'muse-spark-1.0': { input: 100, cachedInput: 10, output: 400 },
  jev: { input: 4.2, cachedInput: 4.2, output: 0 },
  default: { input: 25, cachedInput: 5, output: 100 },
};

export function resolveModelPricing(model = '') {
  const m = String(model || '').trim().toLowerCase();
  if (m.startsWith('jev')) return MODEL_PRICING_CENTS_PER_1M.jev;
  if (m.startsWith('muse-ember')) return MODEL_PRICING_CENTS_PER_1M['muse-ember-1.0'];
  if (m.startsWith('muse-spark')) return MODEL_PRICING_CENTS_PER_1M['muse-spark-1.0'];
  return MODEL_PRICING_CENTS_PER_1M.default;
}

export function extractTokenCounts(usage) {
  if (!usage || typeof usage !== 'object') {
    return { promptTokens: 0, completionTokens: 0, cachedTokens: 0, reasoningTokens: 0, totalTokens: 0 };
  }
  const promptTokens = Number(usage.prompt_tokens ?? usage.input_tokens ?? 0) || 0;
  const completionTokens = Number(usage.completion_tokens ?? usage.output_tokens ?? 0) || 0;
  const cachedTokens = Number(usage.prompt_tokens_details?.cached_tokens ?? usage.cached_tokens ?? 0) || 0;
  const reasoningTokens = Number(usage.completion_tokens_details?.reasoning_tokens ?? usage.reasoning_tokens ?? 0) || 0;
  const totalTokens = Number(usage.total_tokens ?? (promptTokens + completionTokens)) || 0;
  return { promptTokens, completionTokens, cachedTokens, reasoningTokens, totalTokens };
}

export function estimateUsageCents(usage, model = '') {
  if (!usage) return 0.5;
  const { promptTokens, completionTokens, cachedTokens } = extractTokenCounts(usage);
  if (promptTokens === 0 && completionTokens === 0) return 0;
  const rates = resolveModelPricing(model);
  const uncachedPrompt = Math.max(0, promptTokens - cachedTokens);
  const cents = (
    uncachedPrompt * rates.input
    + cachedTokens * rates.cachedInput
    + completionTokens * rates.output
  ) / 1_000_000;
  return Number(Math.max(0.0001, cents).toFixed(5));
}

export function resolveAuthQuotaLimits(env = {}) {
  const anonFreeLimit = Math.max(1, Number(env.ANON_FREE_LIMIT ?? 3) || 3);
  const userDailyLimit = Math.max(1, Number(env.USER_DAILY_LIMIT ?? 10) || 10);
  return { anonFreeLimit, userDailyLimit };
}

function utcDayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** In-memory store for tests and local dev without D1. */
export function createMemoryUsageStore() {
  const users = new Map();
  const userQuotas = new Map();
  const events = [];

  return {
    async upsertUser(user, { isAdmin = false } = {}) {
      if (!user?.uid) return null;
      const now = new Date().toISOString();
      const prev = users.get(user.uid);
      const next = {
        uid: user.uid,
        email: user.email || prev?.email || null,
        display_name: user.name || prev?.display_name || null,
        photo_url: user.picture || prev?.photo_url || null,
        role: isAdmin ? 'admin' : (prev?.role || 'user'),
        run_count: prev?.run_count || 0,
        prompt_tokens: prev?.prompt_tokens || 0,
        completion_tokens: prev?.completion_tokens || 0,
        estimated_cents: prev?.estimated_cents || 0,
        created_at: prev?.created_at || now,
        last_seen_at: now,
      };
      users.set(user.uid, next);
      return next;
    },

    async getUserDailyCount(uid, dayKey = utcDayKey()) {
      return userQuotas.get(`${uid}:${dayKey}`) || 0;
    },

    async incrementUserDailyCount(uid, dayKey = utcDayKey()) {
      const k = `${uid}:${dayKey}`;
      const next = (userQuotas.get(k) || 0) + 1;
      userQuotas.set(k, next);
      return next;
    },

    async recordEvent(ev) {
      const promptTokens = Number(ev.promptTokens || 0);
      const completionTokens = Number(ev.completionTokens || 0);
      const totalTokens = Number(ev.totalTokens || (promptTokens + completionTokens));
      const estimatedCents = Number(ev.estimatedCents || 0);
      const row = {
        id: events.length + 1,
        uid: ev.uid || null,
        email: ev.email || null,
        ip_hash: ev.ipHash || null,
        endpoint: String(ev.endpoint || 'chat'),
        model: ev.model || null,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        estimated_cents: estimatedCents,
        is_byok: ev.isByok ? 1 : 0,
        status: Number(ev.status || 200),
        error_message: ev.errorMessage || null,
        created_at: new Date().toISOString(),
      };
      events.unshift(row);
      if (events.length > 500) events.length = 500;

      if (ev.uid) {
        const prev = users.get(ev.uid) || {
          uid: ev.uid,
          email: ev.email || null,
          display_name: null,
          photo_url: null,
          role: 'user',
          run_count: 0,
          prompt_tokens: 0,
          completion_tokens: 0,
          estimated_cents: 0,
          created_at: row.created_at,
          last_seen_at: row.created_at,
        };
        prev.run_count += 1;
        prev.prompt_tokens += promptTokens;
        prev.completion_tokens += completionTokens;
        prev.estimated_cents = Number((prev.estimated_cents + estimatedCents).toFixed(4));
        prev.last_seen_at = row.created_at;
        users.set(ev.uid, prev);
      }
      return row;
    },

    async getAdminOverview() {
      const now = Date.now();
      const dayAgo = now - 24 * 3600 * 1000;
      const weekAgo = now - 7 * 24 * 3600 * 1000;
      const monthAgo = now - 30 * 24 * 3600 * 1000;

      const summarize = (list) => ({
        requests: list.length,
        errors: list.filter((e) => e.status >= 400).length,
        promptTokens: list.reduce((s, e) => s + e.prompt_tokens, 0),
        completionTokens: list.reduce((s, e) => s + e.completion_tokens, 0),
        totalTokens: list.reduce((s, e) => s + e.total_tokens, 0),
        estimatedCents: Number(list.reduce((s, e) => s + e.estimated_cents, 0).toFixed(2)),
        signedInRequests: list.filter((e) => Boolean(e.uid)).length,
        anonymousRequests: list.filter((e) => !e.uid).length,
        byokRequests: list.filter((e) => Boolean(e.is_byok)).length,
      });

      const byModelMap = new Map();
      for (const e of events) {
        const m = e.model || 'unknown';
        const cur = byModelMap.get(m) || {
          model: m,
          requests: 0,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          estimatedCents: 0,
        };
        cur.requests += 1;
        cur.promptTokens += e.prompt_tokens;
        cur.completionTokens += e.completion_tokens;
        cur.totalTokens += e.total_tokens;
        cur.estimatedCents = Number((cur.estimatedCents + e.estimated_cents).toFixed(4));
        byModelMap.set(m, cur);
      }

      return {
        totals: {
          today: summarize(events.filter((e) => Date.parse(e.created_at) >= dayAgo)),
          last7d: summarize(events.filter((e) => Date.parse(e.created_at) >= weekAgo)),
          last30d: summarize(events.filter((e) => Date.parse(e.created_at) >= monthAgo)),
          allTime: summarize(events),
        },
        userCount: users.size,
        models: [...byModelMap.values()].sort((a, b) => b.totalTokens - a.totalTokens),
        users: [...users.values()].sort((a, b) => (b.last_seen_at || '').localeCompare(a.last_seen_at || '')).slice(0, 50),
        recentEvents: events.slice(0, 40),
      };
    },
  };
}

/** D1-backed usage & admin store. */
export function createD1UsageStore(db) {
  return {
    async upsertUser(user, { isAdmin = false } = {}) {
      if (!user?.uid) return null;
      const role = isAdmin ? 'admin' : 'user';
      await db
        .prepare(`
          INSERT INTO users (uid, email, display_name, photo_url, role, created_at, last_seen_at)
          VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          ON CONFLICT(uid) DO UPDATE SET
            email = COALESCE(excluded.email, users.email),
            display_name = COALESCE(excluded.display_name, users.display_name),
            photo_url = COALESCE(excluded.photo_url, users.photo_url),
            role = CASE WHEN excluded.role = 'admin' THEN 'admin' ELSE users.role END,
            last_seen_at = datetime('now')
        `)
        .bind(user.uid, user.email || null, user.name || null, user.picture || null, role)
        .run();
      return { uid: user.uid, email: user.email, role };
    },

    async getUserDailyCount(uid, dayKey = utcDayKey()) {
      const row = await db
        .prepare('SELECT request_count FROM user_daily_quotas WHERE uid = ? AND day_key = ?')
        .bind(uid, dayKey)
        .first();
      return Number(row?.request_count || 0);
    },

    async incrementUserDailyCount(uid, dayKey = utcDayKey()) {
      await db
        .prepare(`
          INSERT INTO user_daily_quotas (uid, day_key, request_count, updated_at)
          VALUES (?, ?, 1, datetime('now'))
          ON CONFLICT(uid, day_key) DO UPDATE SET
            request_count = request_count + 1,
            updated_at = datetime('now')
        `)
        .bind(uid, dayKey)
        .run();
      return this.getUserDailyCount(uid, dayKey);
    },

    async recordEvent(ev) {
      const promptTokens = Number(ev.promptTokens || 0);
      const completionTokens = Number(ev.completionTokens || 0);
      const totalTokens = Number(ev.totalTokens || (promptTokens + completionTokens));
      const estimatedCents = Number(ev.estimatedCents || 0);

      await db
        .prepare(`
          INSERT INTO usage_events (
            uid, email, ip_hash, endpoint, model,
            prompt_tokens, completion_tokens, total_tokens,
            estimated_cents, is_byok, status, error_message, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `)
        .bind(
          ev.uid || null,
          ev.email || null,
          ev.ipHash || null,
          String(ev.endpoint || 'chat'),
          ev.model || null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCents,
          ev.isByok ? 1 : 0,
          Number(ev.status || 200),
          ev.errorMessage || null,
        )
        .run();

      if (ev.uid) {
        await db
          .prepare(`
            INSERT INTO users (uid, email, run_count, prompt_tokens, completion_tokens, estimated_cents, created_at, last_seen_at)
            VALUES (?, ?, 1, ?, ?, ?, datetime('now'), datetime('now'))
            ON CONFLICT(uid) DO UPDATE SET
              run_count = run_count + 1,
              prompt_tokens = prompt_tokens + excluded.prompt_tokens,
              completion_tokens = completion_tokens + excluded.completion_tokens,
              estimated_cents = ROUND(estimated_cents + excluded.estimated_cents, 4),
              last_seen_at = datetime('now')
          `)
          .bind(ev.uid, ev.email || null, promptTokens, completionTokens, estimatedCents)
          .run();
      }
    },

    async getAdminOverview() {
      const aggQuery = async (sinceClause) => {
        const where = sinceClause ? `WHERE created_at >= ${sinceClause}` : '';
        const row = await db
          .prepare(`
            SELECT
              COUNT(*) AS requests,
              SUM(CASE WHEN status >= 400 THEN 1 ELSE 0 END) AS errors,
              COALESCE(SUM(prompt_tokens), 0) AS promptTokens,
              COALESCE(SUM(completion_tokens), 0) AS completionTokens,
              COALESCE(SUM(total_tokens), 0) AS totalTokens,
              ROUND(COALESCE(SUM(estimated_cents), 0), 2) AS estimatedCents,
              SUM(CASE WHEN uid IS NOT NULL THEN 1 ELSE 0 END) AS signedInRequests,
              SUM(CASE WHEN uid IS NULL THEN 1 ELSE 0 END) AS anonymousRequests,
              SUM(CASE WHEN is_byok = 1 THEN 1 ELSE 0 END) AS byokRequests
            FROM usage_events ${where}
          `)
          .first();
        return {
          requests: Number(row?.requests || 0),
          errors: Number(row?.errors || 0),
          promptTokens: Number(row?.promptTokens || 0),
          completionTokens: Number(row?.completionTokens || 0),
          totalTokens: Number(row?.totalTokens || 0),
          estimatedCents: Number(row?.estimatedCents || 0),
          signedInRequests: Number(row?.signedInRequests || 0),
          anonymousRequests: Number(row?.anonymousRequests || 0),
          byokRequests: Number(row?.byokRequests || 0),
        };
      };

      const [today, last7d, last30d, allTime, userCountRow, modelsRes, usersRes, eventsRes] = await Promise.all([
        aggQuery("datetime('now', '-1 day')"),
        aggQuery("datetime('now', '-7 days')"),
        aggQuery("datetime('now', '-30 days')"),
        aggQuery(''),
        db.prepare('SELECT COUNT(*) AS cnt FROM users').first(),
        db.prepare(`
          SELECT
            COALESCE(model, 'unknown') AS model,
            COUNT(*) AS requests,
            COALESCE(SUM(prompt_tokens), 0) AS promptTokens,
            COALESCE(SUM(completion_tokens), 0) AS completionTokens,
            COALESCE(SUM(total_tokens), 0) AS totalTokens,
            ROUND(COALESCE(SUM(estimated_cents), 0), 4) AS estimatedCents
          FROM usage_events
          GROUP BY COALESCE(model, 'unknown')
          ORDER BY totalTokens DESC
          LIMIT 20
        `).all(),
        db.prepare(`
          SELECT uid, email, display_name, role, run_count, prompt_tokens, completion_tokens, estimated_cents, created_at, last_seen_at
          FROM users
          ORDER BY last_seen_at DESC
          LIMIT 50
        `).all(),
        db.prepare(`
          SELECT id, uid, email, endpoint, model, prompt_tokens, completion_tokens, total_tokens, estimated_cents, is_byok, status, error_message, created_at
          FROM usage_events
          ORDER BY id DESC
          LIMIT 40
        `).all(),
      ]);

      return {
        totals: { today, last7d, last30d, allTime },
        userCount: Number(userCountRow?.cnt || 0),
        models: modelsRes?.results || [],
        users: usersRes?.results || [],
        recentEvents: eventsRes?.results || [],
      };
    },
  };
}
