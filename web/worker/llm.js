/**
 * Model-agnostic OpenAI-compatible generative LLM adapter for Dogmaticon.
 *
 * Used for prose generation (axioms, verdicts, Perspective Transforms, follow-up dialogue).
 * Structured classification & calibrated value/operator scoring are handled by TypeSafe System One
 * (`web/worker/jev.js` using `JEV_API_KEY` + `jev-latest`).
 *
 * Defaults to Meta Muse (`https://api.meta.ai/v1` via `META_API_KEY`):
 *  - `MUSE_TEXT_MODEL`: `muse-ember-1.0` (default, fast/cheap) or `muse-spark-1.0` (higher craft)
 *  - Server overrides: `PHILOMATH_LLM_BASE_URL`, `PHILOMATH_LLM_API_KEY`, `PHILOMATH_LLM_MODEL`
 *  - Optional BYOK per-request overrides (passed only in memory for that request,
 *    never logged or persisted server-side).
 */

const DEFAULT_BASE_URL = 'https://api.meta.ai/v1';
const DEFAULT_MUSE_MODEL = 'muse-ember-1.0';
const MUSE_THINKING_ROOM = 1600;
const MUSE_MINIMAL_THINKING_ROOM = 500;

export function extractByokConfig(headers) {
  if (!headers) return null;
  const get = (name) => (typeof headers.get === 'function' ? headers.get(name) : headers[name] || headers[name.toLowerCase()]);
  const apiKey = String(get('x-dogmaticon-api-key') || '').trim();
  if (!apiKey) return null;
  const baseUrl = String(get('x-dogmaticon-base-url') || '').trim();
  const model = String(get('x-dogmaticon-model') || '').trim();
  return { apiKey, baseUrl: baseUrl || null, model: model || null, isByok: true };
}

export function resolveLlmConfig(env = {}, byok = null, tier = 'default') {
  if (byok?.apiKey) {
    const baseUrl = String(byok.baseUrl || env.PHILOMATH_LLM_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
    const model = String(byok.model || env.PHILOMATH_LLM_MODEL || DEFAULT_MUSE_MODEL).trim();
    const isMuse = /api\.meta\.ai/i.test(baseUrl) || /^muse-/i.test(model);
    return { apiKey: byok.apiKey, baseUrl, model, isMuse, isByok: true, tier };
  }

  const explicitKey = String(env.PHILOMATH_LLM_API_KEY || '').trim();
  const metaKey = String(env.META_API_KEY || '').trim();
  const apiKey = explicitKey || metaKey;
  const baseUrl = String(env.PHILOMATH_LLM_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');

  // Optional separate model for creative transforms (`MUSE_CREATIVE_MODEL`, e.g. muse-spark-1.0)
  const museDefault = tier === 'creative'
    ? (env.MUSE_CREATIVE_MODEL || env.MUSE_TEXT_MODEL || env.MUSE_PHILOMATH_MODEL || DEFAULT_MUSE_MODEL)
    : (env.MUSE_TEXT_MODEL || env.MUSE_PHILOMATH_MODEL || DEFAULT_MUSE_MODEL);

  const model = String(env.PHILOMATH_LLM_MODEL || museDefault).trim();
  const isMuse = /api\.meta\.ai/i.test(baseUrl) || /^muse-/i.test(model);
  return { apiKey, baseUrl, model, isMuse, isByok: false, tier };
}

export function createLlmCompleter({ fetch: fetchImpl = globalThis.fetch, env = {}, byok = null } = {}) {
  return async function complete(messages, opts = {}) {
    const cfg = resolveLlmConfig(env, byok, opts.tier || 'default');
    if (!cfg.apiKey) {
      const err = new Error('Dogmaticon LLM is not configured (set META_API_KEY, PHILOMATH_LLM_API_KEY, or supply your own BYOK key in Settings).');
      err.status = 503;
      throw err;
    }

    const baseMax = Number(opts.max_tokens) > 0 ? Number(opts.max_tokens) : 2000;
    const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 45000;

    const requestedEffort = String(opts.reasoning_effort || 'minimal').trim().toLowerCase();
    const resolvedEffort = requestedEffort === 'none' || !requestedEffort ? 'minimal' : requestedEffort;
    const thinkingRoom = resolvedEffort === 'minimal' ? MUSE_MINIMAL_THINKING_ROOM : MUSE_THINKING_ROOM;

    const payload = {
      model: cfg.model,
      messages: (messages || []).map(({ role, content }) => ({ role, content })),
      max_tokens: cfg.isMuse ? baseMax + thinkingRoom : baseMax,
    };

    if (cfg.isMuse) {
      payload.reasoning_effort = resolvedEffort;
    } else {
      if (typeof opts.temperature === 'number') payload.temperature = opts.temperature;
      if (opts.json_mode) payload.response_format = { type: 'json_object' };
    }

    const endpoint = cfg.baseUrl.endsWith('/chat/completions')
      ? cfg.baseUrl
      : `${cfg.baseUrl}/chat/completions`;

    let res;
    try {
      res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const err = new Error(`LLM request failed (${cfg.model}): ${e?.message || 'network error'}`);
      err.status = 502;
      throw err;
    }

    if (!res.ok) {
      const err = new Error(`LLM returned HTTP ${res.status} (${cfg.model}).`);
      err.status = res.status === 429 ? 429 : 502;
      throw err;
    }

    const data = await res.json();
    const content = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!content) {
      const err = new Error(`LLM (${cfg.model}) returned an empty response.`);
      err.status = 502;
      throw err;
    }

    return {
      response: content,
      usage: data?.usage || null,
      model: data?.model || cfg.model,
    };
  };
}
