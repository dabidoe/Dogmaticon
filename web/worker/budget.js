/**
 * Global Inference Spending Limit + Per-IP Daily Quota + Turnstile Guard.
 *
 * Ensures Dogmaticon NEVER blows through hosted inference tokens:
 *  - Hard global daily spend limit (`GLOBAL_DAILY_BUDGET_CENTS`, default 200 = $2.00/day)
 *  - Hard global monthly spend limit (`GLOBAL_MONTHLY_BUDGET_CENTS`, default 1500 = $15.00/mo)
 *  - Per-IP daily request cap (`IP_DAILY_LIMIT`, default 8/day) using SHA-256 hashed IPs
 *  - Automatic bypass when the caller supplies their own BYOK key (`isByok: true`),
 *    keeping hosted spend at $0 while letting power users continue uninterrupted.
 */

export const ESTIMATED_COST_CENTS = {
  xray: 1,
  swap: 1,
  swap_with_art: 3,
  crucible: 1,
};

function utcKeys(now = new Date()) {
  const iso = now.toISOString();
  return {
    dayKey: iso.slice(0, 10),   // YYYY-MM-DD
    monthKey: iso.slice(0, 7),  // YYYY-MM
  };
}

export function resolveBudgetLimits(env = {}) {
  const dailyBudgetCents = Math.max(0, Number(env.GLOBAL_DAILY_BUDGET_CENTS ?? 200) || 200);
  const monthlyBudgetCents = Math.max(0, Number(env.GLOBAL_MONTHLY_BUDGET_CENTS ?? 1500) || 1500);
  const ipDailyLimit = Math.max(1, Number(env.IP_DAILY_LIMIT ?? 8) || 8);
  return { dailyBudgetCents, monthlyBudgetCents, ipDailyLimit };
}

export async function sha256Hex(input) {
  const data = new TextEncoder().encode(String(input || ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** In-memory ledger fallback for local dev/tests when no D1 `DB` binding is attached. */
export function createMemoryBudgetStore() {
  const spend = new Map();
  const ips = new Map();
  return {
    async getSpend(periodType, periodKey) {
      return spend.get(`${periodType}:${periodKey}`) || { estimatedCents: 0, requestCount: 0 };
    },
    async addSpend(periodType, periodKey, cents) {
      const k = `${periodType}:${periodKey}`;
      const cur = spend.get(k) || { estimatedCents: 0, requestCount: 0 };
      const next = { estimatedCents: cur.estimatedCents + cents, requestCount: cur.requestCount + 1 };
      spend.set(k, next);
      return next;
    },
    async getIpCount(ipHash, dayKey) {
      return ips.get(`${ipHash}:${dayKey}`) || 0;
    },
    async incrementIp(ipHash, dayKey) {
      const k = `${ipHash}:${dayKey}`;
      const next = (ips.get(k) || 0) + 1;
      ips.set(k, next);
      return next;
    },
  };
}

export function createD1BudgetStore(db) {
  return {
    async getSpend(periodType, periodKey) {
      const row = await db
        .prepare('SELECT estimated_cents, request_count FROM spend_ledger WHERE period_type = ? AND period_key = ?')
        .bind(periodType, periodKey)
        .first();
      return {
        estimatedCents: Number(row?.estimated_cents || 0),
        requestCount: Number(row?.request_count || 0),
      };
    },
    async addSpend(periodType, periodKey, cents) {
      await db
        .prepare(`
          INSERT INTO spend_ledger (period_type, period_key, estimated_cents, request_count, updated_at)
          VALUES (?, ?, ?, 1, datetime('now'))
          ON CONFLICT(period_type, period_key) DO UPDATE SET
            estimated_cents = estimated_cents + excluded.estimated_cents,
            request_count = request_count + 1,
            updated_at = datetime('now')
        `)
        .bind(periodType, periodKey, cents)
        .run();
      return this.getSpend(periodType, periodKey);
    },
    async getIpCount(ipHash, dayKey) {
      const row = await db
        .prepare('SELECT request_count FROM ip_quotas WHERE ip_hash = ? AND day_key = ?')
        .bind(ipHash, dayKey)
        .first();
      return Number(row?.request_count || 0);
    },
    async incrementIp(ipHash, dayKey) {
      await db
        .prepare(`
          INSERT INTO ip_quotas (ip_hash, day_key, request_count, updated_at)
          VALUES (?, ?, 1, datetime('now'))
          ON CONFLICT(ip_hash, day_key) DO UPDATE SET
            request_count = request_count + 1,
            updated_at = datetime('now')
        `)
        .bind(ipHash, dayKey)
        .run();
      return this.getIpCount(ipHash, dayKey);
    },
  };
}

export async function getBudgetStatus({ store, env = {}, now = new Date() }) {
  const { dailyBudgetCents, monthlyBudgetCents, ipDailyLimit } = resolveBudgetLimits(env);
  const { dayKey, monthKey } = utcKeys(now);
  const [daily, monthly] = await Promise.all([
    store.getSpend('day', dayKey),
    store.getSpend('month', monthKey),
  ]);
  const dailyRemainingCents = Math.max(0, dailyBudgetCents - daily.estimatedCents);
  const monthlyRemainingCents = Math.max(0, monthlyBudgetCents - monthly.estimatedCents);
  return {
    dayKey,
    monthKey,
    dailySpentCents: daily.estimatedCents,
    dailyBudgetCents,
    dailyRemainingCents,
    dailyRequests: daily.requestCount,
    monthlySpentCents: monthly.estimatedCents,
    monthlyBudgetCents,
    monthlyRemainingCents,
    monthlyRequests: monthly.requestCount,
    ipDailyLimit,
    hostedInferenceAvailable: dailyRemainingCents > 0 && monthlyRemainingCents > 0,
  };
}

/**
 * Enforce global daily/monthly inference spending limits and per-IP quota.
 * When `isByok` is true, hosted budget checks are bypassed (0¢ server spend).
 */
export async function checkAndReserveBudget({
  store,
  env = {},
  clientIp = 'unknown',
  action = 'xray',
  isByok = false,
  now = new Date(),
}) {
  if (isByok) {
    return { allowed: true, bypassedByok: true, estimatedCents: 0 };
  }

  const costCents = ESTIMATED_COST_CENTS[action] ?? 1;
  const limits = resolveBudgetLimits(env);
  const { dayKey, monthKey } = utcKeys(now);

  const [daily, monthly] = await Promise.all([
    store.getSpend('day', dayKey),
    store.getSpend('month', monthKey),
  ]);

  if (daily.estimatedCents + costCents > limits.dailyBudgetCents) {
    return {
      allowed: false,
      status: 429,
      code: 'GLOBAL_DAILY_BUDGET_REACHED',
      message: 'Dogmaticon has reached today’s global free inference budget. Browse the curated gallery for free or paste your own API key in Settings (BYOK).',
    };
  }

  if (monthly.estimatedCents + costCents > limits.monthlyBudgetCents) {
    return {
      allowed: false,
      status: 429,
      code: 'GLOBAL_MONTHLY_BUDGET_REACHED',
      message: 'Dogmaticon has reached this month’s global free inference cap. Browse the curated gallery for free or use your own API key in Settings (BYOK).',
    };
  }

  const ipHash = await sha256Hex(`${dayKey}:${clientIp}`);
  const ipCount = await store.getIpCount(ipHash, dayKey);
  if (ipCount >= limits.ipDailyLimit) {
    return {
      allowed: false,
      status: 429,
      code: 'IP_DAILY_QUOTA_REACHED',
      message: `Daily free quota reached (${limits.ipDailyLimit} runs/day). Come back tomorrow or add your own API key in Settings (BYOK).`,
    };
  }

  await Promise.all([
    store.addSpend('day', dayKey, costCents),
    store.addSpend('month', monthKey, costCents),
    store.incrementIp(ipHash, dayKey),
  ]);

  return {
    allowed: true,
    bypassedByok: false,
    estimatedCents: costCents,
    ipRunsToday: ipCount + 1,
    ipDailyLimit: limits.ipDailyLimit,
  };
}

/** Optional Cloudflare Turnstile verification (skipped when `TURNSTILE_SECRET_KEY` is unset). */
export async function verifyTurnstileToken(token, { env = {}, clientIp = '', fetch: fetchImpl = globalThis.fetch } = {}) {
  const secret = String(env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) return { ok: true, skipped: true };
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return { ok: false, error: 'Complete the verification check before running inference.' };

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', cleanToken);
    if (clientIp) form.set('remoteip', clientIp);
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false, error: 'Verification service temporarily unavailable.' };
    const data = await res.json();
    return data?.success ? { ok: true, skipped: false } : { ok: false, error: 'Verification failed — please retry.' };
  } catch {
    return { ok: false, error: 'Verification check timed out — please retry.' };
  }
}
