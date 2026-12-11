/**
 * Dogmaticon Cloudflare Worker (Hono) — Lean Production Runtime.
 *
 * Serves:
 *  - GET   /api/health
 *  - GET   /api/presets                  (12 operators, explicit SPECTRUM_RUBRIC, target frameworks, starter passages)
 *  - GET   /api/gallery                  (curated $0 showcase + user-published public records)
 *  - GET   /api/budget                   (read-only global daily/monthly inference spend cap status)
 *  - GET   /api/records/:slug            (public record OR private record with creator token)
 *  - PATCH /api/records/:slug/visibility (private ↔ public toggle with creator token)
 *  - POST  /api/swap                     (Perspective Swap + private-by-default save)
 *  - POST  /api/xray                     (Take X-Ray + deterministic span verify + rubric Spectrum)
 *  - GET   /api/export.jsonl             (verified public X-Ray JSONL for `formal-engine/` offline CLI)
 *  - GET   /s/:slug                      (SPA HTML with dynamic OG tags for public records; 404/noindex if private)
 *
 * Never invokes Python in production — `formal-engine/` consumes `/api/export.jsonl` offline.
 */
import { Hono } from 'hono';
import {
  OPERATOR_TAXONOMY,
  TERMINATION_MODES,
  toPhilomathLabRecord,
} from '../shared/schema.js';
import { SPECTRUM_RUBRIC, formatDogmaticonReply } from '../shared/spectrum.js';
import {
  CURATED_GALLERY,
  STARTER_PASSAGES,
  TARGET_FRAMEWORKS,
  findCuratedBySlug,
} from '../shared/gallery.js';
import { CRUCIBLE_DILEMMAS, CRUCIBLE_LENSES } from '../shared/cruciblePresets.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../shared/worldviews.js';
import { formatCompactBreakdown, formatTransformReply } from '../shared/beliefIr.js';
import {
  PERSONA_KERNELS,
  buildPersonaSystemPrompt,
  resolvePersonaKernel,
  suggestPersonaIds,
} from '../shared/personaKernels.js';
import { createLlmCompleter, extractByokConfig } from './llm.js';
import { createJevClient, scorePassageSignals } from './jev.js';
import {
  DEFAULT_X_API_BUDGET_CENTS,
  X_API_COST_CENTS,
  createD1BotStore,
  createMemoryBotStore,
  postXReply,
  resolveBotMode,
  runScheduledBotPoll,
} from './bot.js';
import { runPerspectiveSwap } from './swap.js';
import { runTakeXray } from './xray.js';
import { runDecisionCrucible } from './crucible.js';
import { runDogmaticonChat } from './chat.js';
import { resolveCallerAuth, verifyFirebaseIdToken } from './auth.js';
import {
  createD1UsageStore,
  createMemoryUsageStore,
  estimateUsageCents,
  resolveAuthQuotaLimits,
} from './usage.js';
import {
  checkAndReserveBudget,
  createD1BudgetStore,
  createMemoryBudgetStore,
  getBudgetStatus,
  sha256Hex,
  verifyTurnstileToken,
} from './budget.js';
import {
  createD1RecordStore,
  createMemoryRecordStore,
  hydrateRecordRow,
  normalizeVisibility,
  slugifyTitle,
  verifyRecordAccess,
} from './store.js';
import { buildOgMetadata, injectOgMetaIntoHtml } from './og.js';
import { registerMcpRoutes } from './mcp.js';

function getClientIp(c) {
  return (
    c.req.header('cf-connecting-ip')
    || c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    || '127.0.0.1'
  );
}

export function createApp({
  memoryBudgetStore = createMemoryBudgetStore(),
  memoryRecordStore = createMemoryRecordStore(),
  memoryUsageStore = createMemoryUsageStore(),
  memoryBotStore = createMemoryBotStore(),
  llmCompleterFactory = createLlmCompleter,
  verifyToken = verifyFirebaseIdToken,
  fetchImpl = null,
} = {}) {
  const app = new Hono();

  const getStores = (env) => ({
    budgetStore: env?.DB ? createD1BudgetStore(env.DB) : memoryBudgetStore,
    recordStore: env?.DB ? createD1RecordStore(env.DB) : memoryRecordStore,
    usageStore: env?.DB ? createD1UsageStore(env.DB) : memoryUsageStore,
    botStore: env?.DB ? createD1BotStore(env.DB) : memoryBotStore,
  });

  const getBaseUrl = (c) => {
    const configured = String(c.env?.PUBLIC_BASE_URL || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    try {
      const u = new URL(c.req.url);
      return `${u.protocol}//${u.host}`;
    } catch {
      return 'https://dogmaticon.org';
    }
  };

  const checkQuota = async ({ env, byok, auth, budgetStore, usageStore, dayKey, ipHash }) => {
    const { anonFreeLimit, userDailyLimit } = resolveAuthQuotaLimits(env);
    if (byok) {
      return { allowed: true, bypassedByok: true, anonFreeLimit, userDailyLimit };
    }
    if (auth.isAdmin) {
      return { allowed: true, bypassedAdmin: true, anonFreeLimit, userDailyLimit };
    }
    if (!auth.user) {
      const anonUsed = await budgetStore.getIpCount(ipHash, dayKey);
      if (anonUsed >= anonFreeLimit) {
        const quotaPayload = {
          mode: 'anonymous',
          limit: anonFreeLimit,
          used: anonUsed,
          remaining: 0,
          anonFreeLimit,
          userDailyLimit,
          requiresLogin: auth.authEnabled,
        };
        if (auth.authEnabled) {
          return {
            allowed: false,
            status: 401,
            code: 'LOGIN_REQUIRED',
            error: `You’ve used your ${anonFreeLimit} free runs. Sign in with Google for ${userDailyLimit} runs/day (or add your own API key in Settings).`,
            quota: quotaPayload,
          };
        }
        return {
          allowed: false,
          status: 429,
          code: 'IP_DAILY_QUOTA_REACHED',
          error: `You’ve used your ${anonFreeLimit} free runs for today. Come back tomorrow or add your own API key in Settings.`,
          quota: quotaPayload,
        };
      }
      return { allowed: true, bypassedByok: false, anonFreeLimit, userDailyLimit };
    }

    const userUsed = await usageStore.getUserDailyCount(auth.user.uid, dayKey);
    if (userUsed >= userDailyLimit) {
      return {
        allowed: false,
        status: 429,
        code: 'USER_DAILY_QUOTA_REACHED',
        error: `You’ve reached today’s ${userDailyLimit}-run limit. Come back tomorrow or add your own API key in Settings.`,
        quota: {
          mode: 'user',
          limit: userDailyLimit,
          used: userUsed,
          remaining: 0,
          anonFreeLimit,
          userDailyLimit,
          requiresLogin: false,
        },
      };
    }
    return { allowed: true, bypassedByok: false, anonFreeLimit, userDailyLimit };
  };

  const consumeQuota = async ({ byok, auth, budgetStore, usageStore, dayKey, ipHash }) => {
    if (byok || auth.isAdmin) return;
    if (!auth.user) {
      await budgetStore.incrementIp(ipHash, dayKey);
    } else {
      await usageStore.incrementUserDailyCount(auth.user.uid, dayKey);
    }
  };

  // Read the caller's quota after a run so API and MCP clients can see what's left today.
  const readQuota = async ({ env, byok, auth, budgetStore, usageStore, dayKey, ipHash }) => {
    const { anonFreeLimit, userDailyLimit } = resolveAuthQuotaLimits(env);
    if (byok || auth.isAdmin) {
      return { mode: byok ? 'byok' : 'admin', limit: null, used: null, remaining: null, requiresLogin: false };
    }
    const used = auth.user
      ? await usageStore.getUserDailyCount(auth.user.uid, dayKey)
      : await budgetStore.getIpCount(ipHash, dayKey);
    const limit = auth.user ? userDailyLimit : anonFreeLimit;
    return {
      mode: auth.user ? 'user' : 'anonymous',
      limit,
      used,
      remaining: Math.max(0, limit - used),
      requiresLogin: !auth.user && auth.authEnabled && used >= anonFreeLimit,
    };
  };

  // `persist: false` runs the analysis without storing a record (used by the MCP server,
  // whose tools only save when the caller asks). Anything else keeps the web app's
  // save-by-default behavior.
  const shouldPersist = (body) => body?.persist !== false;

  app.get('/api/health', (c) => c.json({
    ok: true,
    name: 'dogmaticon',
    tagline: 'Remix the architecture of belief.',
    rubricVersion: SPECTRUM_RUBRIC.version,
  }));

  app.get('/api/presets', (c) => c.json({
    operators: OPERATOR_TAXONOMY,
    terminationModes: TERMINATION_MODES,
    rubric: SPECTRUM_RUBRIC,
    targetFrameworks: TARGET_FRAMEWORKS,
    starterPassages: STARTER_PASSAGES,
    crucibleLenses: CRUCIBLE_LENSES,
    crucibleDilemmas: CRUCIBLE_DILEMMAS,
    values: CANONICAL_VALUES,
    worldviews: WORLDVIEWS,
  }));

  const ALLOWED_TELEMETRY_EVENTS = new Set([
    'quiz_started',
    'quiz_step',
    'quiz_completed',
    'quiz_shared',
    'quiz_battle_opened',
    'atlas_from_quiz',
    'examine_from_quiz',
    'specimen_viewed',
    'specimen_compared',
  ]);

  app.post('/api/telemetry', async (c) => {
    try {
      const body = await c.req.json().catch(() => ({}));
      const event = String(body?.event || '').trim();
      if (!ALLOWED_TELEMETRY_EVENTS.has(event)) {
        return c.json({ ok: false, error: 'Unsupported event' }, 400);
      }
      const { usageStore } = getStores(c.env);
      const dayKey = new Date().toISOString().slice(0, 10);
      const ipHash = await sha256Hex(`${dayKey}:${getClientIp(c)}`);
      await usageStore.logEvent({
        uid: null,
        ipHash,
        endpoint: `/telemetry/${event}`,
        model: String(body?.quizVersion || 'atlas_v1').slice(0, 48),
        inputTokens: Number(body?.step || 0) || 0,
        outputTokens: 0,
        costCents: 0,
        meta: JSON.stringify({
          scoringVersion: body?.scoringVersion || null,
          topDogma: body?.topDogma || null,
          questionId: body?.questionId || null,
          targetId: body?.targetId || null,
        }).slice(0, 400),
      }).catch(() => {});
      return c.json({ ok: true });
    } catch {
      return c.json({ ok: true });
    }
  });

  // Custom quiz write-in scoring via TypeSafe Jev (2 free anonymous per IP/day; expanded when signed in)
  app.post('/api/quiz/score-custom', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const { budgetStore } = getStores(c.env);
    const dayKey = new Date().toISOString().slice(0, 10);
    const writeInBucket = `quiz-writein:${dayKey}`;
    const anonLimit = Math.max(1, Number(c.env?.ANON_QUIZ_WRITEIN_LIMIT || 2));
    const userLimit = Math.max(4, Number(c.env?.USER_QUIZ_WRITEIN_LIMIT || 12));

    const clientIp = getClientIp(c);
    const rateId = auth.user
      ? await sha256Hex(`uid:${auth.user.uid}:${dayKey}`)
      : await sha256Hex(`ip:${clientIp}:${dayKey}`);
    const currentUsed = await budgetStore.getIpCount(rateId, writeInBucket);

    if (!auth.user && !auth.isAdmin && currentUsed >= anonLimit) {
      return c.json({
        error: 'You’ve used your free written responses for today. Sign in to save your profile and score more.',
        code: 'LOGIN_REQUIRED',
        remaining: 0,
      }, 401);
    }
    if (auth.user && !auth.isAdmin && currentUsed >= userLimit) {
      return c.json({
        error: 'Daily custom write-in limit reached—you can still use any of the selectable choices.',
        code: 'RATE_LIMITED',
        remaining: 0,
      }, 429);
    }

    const body = await c.req.json().catch(() => ({}));
    const answer = String(body?.answer || '').trim().slice(0, 400);
    const prompt = String(body?.prompt || '').trim().slice(0, 300);
    if (answer.length < 4) {
      return c.json({ error: 'Please write a short sentence (at least 4 characters).' }, 400);
    }

    const combinedText = prompt
      ? `Question: ${prompt}\nSelected answer: ${answer}`
      : answer;

    let signals = null;
    try {
      signals = await scorePassageSignals({
        text: combinedText,
        env: c.env,
        fetchImpl: fetchImpl || globalThis.fetch,
      });
    } catch {
      signals = null;
    }

    const lower = answer.toLowerCase();
    const style = /\b(neither|don't know|false choice|reject|aren't the same|not the same)\b/.test(lower)
      ? 'skeptical'
      : /\b(if|only|depends|unless|sometimes|except|maybe|probably)\b/.test(lower)
        ? 'conditional'
        : 'unconditional';

    const posCap = style === 'unconditional' ? 0.95 : 0.78;
    const values = {};
    const sorted = [...(signals?.values || [])].sort((a, b) => Number(b.weight || 0) - Number(a.weight || 0));
    for (const v of sorted.slice(0, 6)) {
      if (!v?.key) continue;
      if (v.polarity === 'promote') {
        values[v.key] = Number(Math.min(posCap, Math.max(0.25, Number(v.weight || 0.5))).toFixed(2));
      } else if (v.polarity === 'subordinate') {
        values[v.key] = Number((-Math.min(0.45, Number(v.weight || 0.4) * 0.45)).toFixed(2));
      }
    }

    const updatedCount = await budgetStore.incrementIp(rateId, writeInBucket);
    const limit = auth.user ? userLimit : anonLimit;

    return c.json({
      ok: true,
      values,
      style,
      model: signals?.model || null,
      remaining: Math.max(0, limit - updatedCount),
    });
  });

  // Conversational "Chat With" historical thinkers & Atlas specimens using Benchmark-1 intact kernels
  app.post('/api/persona/chat', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const byok = extractByokConfig(c.req.raw.headers);
    const { budgetStore } = getStores(c.env);
    const dayKey = new Date().toISOString().slice(0, 10);
    const bucket = `persona-chat:${dayKey}`;
    const anonLimit = Math.max(1, Number(c.env?.ANON_PERSONA_CHAT_LIMIT || 5));
    const userLimit = Math.max(5, Number(c.env?.USER_PERSONA_CHAT_LIMIT || 25));

    const clientIp = getClientIp(c);
    const rateId = auth.user
      ? await sha256Hex(`uid:${auth.user.uid}:${dayKey}`)
      : await sha256Hex(`ip:${clientIp}:${dayKey}`);
    const currentUsed = await budgetStore.getIpCount(rateId, bucket);

    if (!byok && !auth.isAdmin) {
      if (!auth.user && currentUsed >= anonLimit) {
        return c.json({
          error: `You’ve used your ${anonLimit} free conversation turns today. Sign in to keep talking.`,
          code: 'LOGIN_REQUIRED',
          remaining: 0,
        }, 401);
      }
      if (auth.user && currentUsed >= userLimit) {
        return c.json({
          error: 'Daily conversation limit reached—come back tomorrow or add your own API key in Settings.',
          code: 'RATE_LIMITED',
          remaining: 0,
        }, 429);
      }
    }

    const body = await c.req.json().catch(() => ({}));
    const requestedPersona = body?.personaId || body?.persona || '';
    const persona = resolvePersonaKernel(requestedPersona);
    if (!persona) {
      const suggestions = suggestPersonaIds(requestedPersona);
      return c.json({
        error: suggestions.length
          ? `Unknown figure or persona. Closest matches: ${suggestions.join(', ')}.`
          : 'Unknown figure or persona.',
        code: 'UNKNOWN_PERSONA',
        suggestions,
        validIds: Object.keys(PERSONA_KERNELS),
      }, 404);
    }

    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages = rawMessages
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 600) }))
      .filter((m) => m.content.length > 0)
      .slice(-8);

    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      return c.json({ error: 'Send a message to start the conversation.' }, 400);
    }

    const system = buildPersonaSystemPrompt(persona, body?.userBrief || '');
    const llmComplete = llmCompleterFactory({
      fetch: fetchImpl || globalThis.fetch,
      env: c.env,
      byok,
    });

    let reply = '';
    try {
      const out = await llmComplete(
        [{ role: 'system', content: system }, ...messages],
        { tier: 'creative', json_mode: false, temperature: 0.72, max_tokens: 260, reasoning_effort: 'minimal' },
      );
      reply = String(out?.response || '').trim();
    } catch (err) {
      return c.json({
        error: err instanceof Error ? err.message : 'Conversation engine temporarily unavailable.',
      }, 502);
    }

    if (!reply) {
      return c.json({ error: 'Received an empty response. Please try again.' }, 502);
    }

    let remaining = auth.user ? userLimit : anonLimit;
    if (!byok && !auth.isAdmin) {
      const updated = await budgetStore.incrementIp(rateId, bucket);
      remaining = Math.max(0, remaining - updated);
    }

    return c.json({
      ok: true,
      reply,
      persona: {
        id: persona.id,
        name: persona.name,
        role: persona.role,
        era: persona.era,
        image: persona.image,
      },
      remaining,
    });
  });

  app.get('/api/me', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const { budgetStore, usageStore } = getStores(c.env);
    const { anonFreeLimit, userDailyLimit } = resolveAuthQuotaLimits(c.env);
    const dayKey = new Date().toISOString().slice(0, 10);

    if (auth.user) {
      await usageStore.upsertUser(auth.user, { isAdmin: auth.isAdmin }).catch(() => {});
      const used = await usageStore.getUserDailyCount(auth.user.uid, dayKey);
      return c.json({
        user: auth.user,
        isAdmin: auth.isAdmin,
        authEnabled: auth.authEnabled,
        quota: {
          mode: 'user',
          limit: userDailyLimit,
          used,
          remaining: Math.max(0, userDailyLimit - used),
          anonFreeLimit,
          userDailyLimit,
          requiresLogin: false,
        },
      });
    }

    const ipHash = await sha256Hex(`${dayKey}:${getClientIp(c)}`);
    const used = await budgetStore.getIpCount(ipHash, dayKey);
    const remaining = Math.max(0, anonFreeLimit - used);
    return c.json({
      user: null,
      isAdmin: auth.isAdmin,
      authEnabled: auth.authEnabled,
      quota: {
        mode: 'anonymous',
        limit: anonFreeLimit,
        used,
        remaining,
        anonFreeLimit,
        userDailyLimit,
        requiresLogin: auth.authEnabled && remaining <= 0,
      },
    });
  });

  app.post('/api/chat', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const byok = extractByokConfig(c.req.raw.headers);
    const clientIp = getClientIp(c);
    const { budgetStore, recordStore, usageStore } = getStores(c.env);
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const { anonFreeLimit, userDailyLimit } = resolveAuthQuotaLimits(c.env);
    const dayKey = new Date().toISOString().slice(0, 10);
    const ipHash = await sha256Hex(`${dayKey}:${clientIp}`);

    if (auth.user) {
      await usageStore.upsertUser(auth.user, { isAdmin: auth.isAdmin }).catch(() => {});
    }

    const quotaCheck = await checkQuota({
      env: c.env,
      byok,
      auth,
      budgetStore,
      usageStore,
      dayKey,
      ipHash,
    });
    if (!quotaCheck.allowed) {
      return c.json(
        { error: quotaCheck.error, code: quotaCheck.code, quota: quotaCheck.quota || null },
        quotaCheck.status || 429,
      );
    }

    try {
      const llmComplete = llmCompleterFactory({
        fetch: fetchImpl || globalThis.fetch,
        env: c.env,
        byok,
      });
      const jev = byok
        ? null
        : createJevClient({ env: c.env, fetch: fetchImpl || globalThis.fetch });
      const result = await runDogmaticonChat(
        {
          message: body?.message || '',
          url: body?.url || '',
          imageDataUrl: body?.imageDataUrl || '',
          history: body?.history || [],
          currentIr: body?.currentIr || null,
          currentMix: body?.currentMix || null,
          forceParse: Boolean(body?.forceParse),
          transformInstruction: body?.transformInstruction || '',
        },
        {
          llmComplete,
          jev,
          fetch: fetchImpl || globalThis.fetch,
        },
      );

      // Persist structured analyses & transforms so every run has a real `/s/:slug` receipt link
      let savedRecord = null;
      let compactReply = result.compactReply;
      const baseUrl = getBaseUrl(c);
      const persist = shouldPersist(body);
      if (!persist) {
        if (result.mode === 'parse' && result.ir) {
          compactReply = formatCompactBreakdown(result.ir, result.worldviewMix, { shareUrl: null });
        } else if (result.mode === 'transform' && result.transform) {
          compactReply = formatTransformReply(result.transform, { shareUrl: null });
        }
      } else if (result.mode === 'parse' && result.ir) {
        const title = result.ir.title || 'Belief Analysis';
        const slug = slugifyTitle(title);
        const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
        const candidateShareUrl = `${baseUrl}/s/${slug}`;
        const tentativeCompact = formatCompactBreakdown(result.ir, result.worldviewMix, { shareUrl: candidateShareUrl });
        savedRecord = await recordStore.create({
          slug,
          kind: 'belief',
          visibility,
          title,
          category: 'community',
          payload: {
            ir: result.ir,
            worldviewMix: result.worldviewMix,
            compactReply: tentativeCompact,
            modelUsed: result.model,
          },
        }).catch(() => null);
        compactReply = savedRecord
          ? tentativeCompact
          : formatCompactBreakdown(result.ir, result.worldviewMix, { shareUrl: null });
      } else if (result.mode === 'transform' && result.transform) {
        const baseTitle = result.ir?.title || body?.currentIr?.title || 'Passage';
        const title = `${baseTitle} → ${result.transform.targetLens}`.slice(0, 110);
        const slug = slugifyTitle(title);
        const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
        const candidateShareUrl = `${baseUrl}/s/${slug}`;
        const tentativeCompact = formatTransformReply(result.transform, { shareUrl: candidateShareUrl });
        savedRecord = await recordStore.create({
          slug,
          kind: 'transform',
          visibility,
          title,
          category: 'community',
          payload: {
            ir: result.ir || body?.currentIr || null,
            worldviewMix: result.worldviewMix || body?.currentMix || null,
            transform: result.transform,
            compactReply: tentativeCompact,
            modelUsed: result.model,
          },
        }).catch(() => null);
        compactReply = savedRecord
          ? tentativeCompact
          : formatTransformReply(result.transform, { shareUrl: null });
      }

      const promptTokens = Number(result.usage?.prompt_tokens || 0);
      const completionTokens = Number(result.usage?.completion_tokens || 0);
      const totalTokens = Number(result.usage?.total_tokens || (promptTokens + completionTokens));
      const museCents = byok ? 0 : estimateUsageCents(result.usage, result.model);

      const jevIn = Number(result.jevUsage?.input_tokens || 0);
      const jevOut = Number(result.jevUsage?.output_tokens || 0);
      const jevTotal = Number(result.jevUsage?.total_tokens || (jevIn + jevOut));
      const jevCents = (!byok && jevTotal > 0)
        ? estimateUsageCents(result.jevUsage, result.jevModel || 'jev-latest')
        : 0;
      const totalCents = Number((museCents + jevCents).toFixed(5));

      const usageWrites = [
        usageStore.recordEvent({
          uid: auth.user?.uid || null,
          email: auth.user?.email || null,
          ipHash,
          endpoint: `chat:${result.mode || 'followup'}`,
          model: result.model || null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCents: museCents,
          isByok: Boolean(byok),
          status: 200,
        }).catch(() => {}),
      ];
      if (jevTotal > 0) {
        usageWrites.push(
          usageStore.recordEvent({
            uid: auth.user?.uid || null,
            email: auth.user?.email || null,
            ipHash,
            endpoint: `jev:${result.mode || 'followup'}`,
            model: result.jevModel || 'jev-latest',
            promptTokens: jevIn,
            completionTokens: jevOut,
            totalTokens: jevTotal,
            estimatedCents: jevCents,
            isByok: false,
            status: 200,
          }).catch(() => {}),
        );
      }
      await Promise.all([
        ...usageWrites,
        consumeQuota({ byok, auth, budgetStore, usageStore, dayKey, ipHash }).catch(() => {}),
      ]);

      const nextUsed = auth.user
        ? await usageStore.getUserDailyCount(auth.user.uid, dayKey)
        : await budgetStore.getIpCount(ipHash, dayKey);
      const limit = auth.user ? userDailyLimit : anonFreeLimit;

      return c.json({
        mode: result.mode,
        reply: result.reply,
        ir: result.ir,
        worldviewMix: result.worldviewMix,
        transform: result.transform || null,
        compactReply,
        slug: savedRecord?.slug || null,
        accessToken: savedRecord?.accessToken || null,
        visibility: savedRecord?.visibility || null,
        shareUrl: savedRecord ? `${baseUrl}/s/${savedRecord.slug}` : null,
        suggestedFollowups: result.suggestedFollowups,
        model: result.model,
        usage: result.usage,
        jevModel: result.jevModel || null,
        jevUsage: result.jevUsage || null,
        cost: {
          museCents,
          jevCents,
          totalCents,
          totalUsd: Number((totalCents / 100).toFixed(6)),
        },
        quota: {
          mode: auth.user ? 'user' : 'anonymous',
          limit,
          used: nextUsed,
          remaining: Math.max(0, limit - nextUsed),
          requiresLogin: !auth.user && auth.authEnabled && nextUsed >= anonFreeLimit,
        },
      });
    } catch (err) {
      const status = Number(err?.status) || 500;
      const errJevIn = Number(err?.jevUsage?.input_tokens || 0);
      const errJevOut = Number(err?.jevUsage?.output_tokens || 0);
      const errJevTotal = Number(err?.jevUsage?.total_tokens || (errJevIn + errJevOut));
      const errJevCents = errJevTotal > 0
        ? estimateUsageCents(err.jevUsage, err?.jevModel || 'jev-latest')
        : 0;
      await usageStore.recordEvent({
        uid: auth.user?.uid || null,
        email: auth.user?.email || null,
        ipHash,
        endpoint: errJevTotal > 0 ? 'jev:blocked' : 'chat',
        model: errJevTotal > 0 ? (err?.jevModel || 'jev-latest') : null,
        promptTokens: errJevIn,
        completionTokens: errJevOut,
        totalTokens: errJevTotal,
        estimatedCents: errJevCents,
        isByok: Boolean(byok),
        status,
        errorMessage: String(err?.message || 'Chat failed').slice(0, 240),
      }).catch(() => {});
      return c.json({ error: err?.message || 'Could not analyze that right now.' }, status);
    }
  });

  app.get('/api/admin/overview', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    if (!auth.isAdmin) {
      return c.json({ error: 'Admin access required.' }, 403);
    }
    const { budgetStore, usageStore } = getStores(c.env);
    const [overview, budget] = await Promise.all([
      usageStore.getAdminOverview(),
      getBudgetStatus({ store: budgetStore, env: c.env }),
    ]);
    return c.json({
      ...overview,
      budget,
      quotas: resolveAuthQuotaLimits(c.env),
      authEnabled: auth.authEnabled,
    });
  });

  app.get('/api/admin/bot', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    if (!auth.isAdmin) {
      return c.json({ error: 'Admin access required.' }, 403);
    }
    const { botStore } = getStores(c.env);
    const [spend, optOutCount, queue] = await Promise.all([
      botStore.getXSpend(),
      botStore.getOptOutCount(),
      botStore.listQueue(40),
    ]);
    const budgetCents = Math.max(
      1,
      Number(c.env?.X_API_BUDGET_CENTS ?? DEFAULT_X_API_BUDGET_CENTS) || DEFAULT_X_API_BUDGET_CENTS,
    );
    return c.json({
      mode: resolveBotMode(c.env),
      budgetCents,
      spend,
      optOutCount,
      queue,
    });
  });

  app.post('/api/admin/bot/queue/:mentionId/:decision', async (c) => {
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    if (!auth.isAdmin) {
      return c.json({ error: 'Admin access required.' }, 403);
    }
    const mentionId = String(c.req.param('mentionId') || '').trim();
    const decision = String(c.req.param('decision') || '').trim().toLowerCase();
    if (!mentionId || (decision !== 'approve' && decision !== 'reject')) {
      return c.json({ error: 'Decision must be approve or reject.' }, 400);
    }

    const { botStore } = getStores(c.env);
    const item = await botStore.getQueueItem(mentionId);
    if (!item) {
      return c.json({ error: 'Queued mention not found.' }, 404);
    }
    if (decision === 'reject') {
      const updated = await botStore.updateQueueStatus(mentionId, 'rejected');
      return c.json({ ok: true, item: updated });
    }

    const modeInfo = resolveBotMode(c.env);
    if (!modeInfo.approved) {
      return c.json({
        error: 'Live posting is locked until X_BOT_APPROVED=true is set after X written approval.',
        code: 'APPROVAL_REQUIRED',
      }, 403);
    }

    const budgetCents = Math.max(
      1,
      Number(c.env?.X_API_BUDGET_CENTS ?? DEFAULT_X_API_BUDGET_CENTS) || DEFAULT_X_API_BUDGET_CENTS,
    );
    const spend = await botStore.getXSpend();
    if (spend.spentCents + X_API_COST_CENTS.replyWrite > budgetCents) {
      return c.json({ error: 'Hard X API spending budget exhausted.', code: 'X_API_BUDGET_EXHAUSTED' }, 429);
    }

    const replyId = await postXReply({
      replyText: item.reply_text,
      inReplyToTweetId: mentionId,
      env: c.env,
      fetchImpl: fetchImpl || globalThis.fetch,
    });
    await botStore.addXSpend({ cents: X_API_COST_CENTS.replyWrite, writes: 1 });
    const updated = await botStore.updateQueueStatus(mentionId, 'posted', replyId);
    return c.json({ ok: true, item: updated, replyId });
  });

  app.get('/api/budget', async (c) => {
    const { budgetStore } = getStores(c.env);
    const status = await getBudgetStatus({ store: budgetStore, env: c.env, clientIp: getClientIp(c) });
    return c.json(status);
  });

  app.get('/api/gallery', async (c) => {
    const category = String(c.req.query('category') || '').trim().toLowerCase();
    const { recordStore } = getStores(c.env);
    const publicRows = await recordStore.listPublic(24);
    const community = publicRows.map((row) => hydrateRecordRow(row));
    let items = [...CURATED_GALLERY, ...community];
    if (category && category !== 'all') {
      items = items.filter((it) => String(it.category || '').toLowerCase() === category);
    }
    return c.json({ items, total: items.length });
  });

  app.get('/api/records/:slug', async (c) => {
    const slug = String(c.req.param('slug') || '').trim();
    const curated = findCuratedBySlug(slug);
    if (curated) {
      return c.json({ record: curated, canManageVisibility: false });
    }

    const { recordStore } = getStores(c.env);
    const row = await recordStore.getRaw(slug);
    if (!row) {
      return c.json({ error: 'Record not found.' }, 404);
    }

    const token = c.req.header('x-dogmaticon-record-token') || c.req.query('token') || '';
    const isOwner = await verifyRecordAccess(row, token);
    if (row.visibility !== 'public' && !isOwner) {
      return c.json({ error: 'This result is private.' }, 403);
    }

    return c.json({
      record: hydrateRecordRow(row),
      canManageVisibility: isOwner,
    });
  });

  app.patch('/api/records/:slug/visibility', async (c) => {
    const slug = String(c.req.param('slug') || '').trim();
    if (findCuratedBySlug(slug)) {
      return c.json({ error: 'Curated gallery records cannot be modified.' }, 403);
    }

    const body = await c.req.json().catch(() => ({}));
    const token = c.req.header('x-dogmaticon-record-token') || body?.accessToken || '';
    const nextVis = normalizeVisibility(body?.visibility);

    const { recordStore } = getStores(c.env);
    const row = await recordStore.getRaw(slug);
    if (!row) {
      return c.json({ error: 'Record not found.' }, 404);
    }
    const isOwner = await verifyRecordAccess(row, token);
    if (!isOwner) {
      return c.json({ error: 'Valid creator access token is required to change visibility.' }, 403);
    }

    const updated = await recordStore.updateVisibility(slug, nextVis);
    return c.json({
      slug: updated.slug,
      visibility: updated.visibility,
      shareUrl: updated.visibility === 'public' ? `${getBaseUrl(c)}/s/${updated.slug}` : null,
    });
  });

  app.post('/api/swap', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const byok = extractByokConfig(c.req.raw.headers);
    const clientIp = getClientIp(c);
    const { budgetStore, recordStore, usageStore } = getStores(c.env);
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const dayKey = new Date().toISOString().slice(0, 10);
    const ipHash = await sha256Hex(`${dayKey}:${clientIp}`);

    if (!byok) {
      const turnstile = await verifyTurnstileToken(body?.turnstileToken, {
        env: c.env,
        clientIp,
        fetch: fetchImpl || globalThis.fetch,
      });
      if (!turnstile.ok) {
        return c.json({ error: turnstile.error, code: 'TURNSTILE_FAILED' }, 403);
      }
    }

    const quotaCheck = await checkQuota({
      env: c.env,
      byok,
      auth,
      budgetStore,
      usageStore,
      dayKey,
      ipHash,
    });
    if (!quotaCheck.allowed) {
      return c.json(
        { error: quotaCheck.error, code: quotaCheck.code, quota: quotaCheck.quota || null },
        quotaCheck.status || 429,
      );
    }

    try {
      const complete = llmCompleterFactory({
        fetch: fetchImpl || globalThis.fetch,
        env: c.env,
        byok,
      });
      const result = await runPerspectiveSwap(
        {
          url: body?.url || '',
          text: body?.text || '',
          author: body?.author || '',
          targetFramework: body?.targetFramework || '',
          imageDataUrl: body?.imageDataUrl || '',
        },
        {
          complete,
          fetch: fetchImpl || globalThis.fetch,
          env: c.env,
          byok,
        },
      );

      const title = `${result.swap.source.author || 'Speaker'} → ${result.swap.targetFramework}`.slice(0, 110);
      const slug = slugifyTitle(result.swap.parodyIdentity?.archetypeTitle || title);

      const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
      const socialReply = formatDogmaticonReply({
        kind: 'swap',
        swap: result.swap,
        slug: shouldPersist(body) ? slug : null,
        baseUrl: getBaseUrl(c),
      });

      const persist = shouldPersist(body);
      const saved = persist ? await recordStore.create({
        slug,
        kind: 'swap',
        visibility,
        title,
        category: 'community',
        payload: { swap: result.swap, socialReply },
      }) : null;

      const promptTokens = Number(result.usage?.prompt_tokens || 0);
      const completionTokens = Number(result.usage?.completion_tokens || 0);
      const totalTokens = Number(result.usage?.total_tokens || (promptTokens + completionTokens));
      const estCents = byok ? 0 : estimateUsageCents(result.usage, result.swap.modelUsed);
      await Promise.all([
        usageStore.recordEvent({
          uid: auth.user?.uid || null,
          email: auth.user?.email || null,
          ipHash,
          endpoint: 'swap',
          model: result.swap.modelUsed || null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCents: estCents,
          isByok: Boolean(byok),
          status: 200,
        }).catch(() => {}),
        consumeQuota({ byok, auth, budgetStore, usageStore, dayKey, ipHash }).catch(() => {}),
      ]);

      const quota = await readQuota({ env: c.env, byok, auth, budgetStore, usageStore, dayKey, ipHash })
        .catch(() => null);

      return c.json({
        record: {
          slug: saved?.slug || null,
          kind: 'swap',
          curated: false,
          saved: Boolean(saved),
          visibility: saved?.visibility || null,
          title: saved?.title || title,
          category: saved?.category || 'community',
          createdAt: saved?.createdAt || new Date().toISOString(),
          swap: result.swap,
          socialReply,
        },
        accessToken: saved?.accessToken || null,
        shareUrl: saved?.visibility === 'public' ? `${getBaseUrl(c)}/s/${saved.slug}` : null,
        usage: result.usage || null,
        budget: {
          bypassedByok: quotaCheck.bypassedByok,
          estimatedCents: estCents,
        },
        quota,
      });
    } catch (err) {
      const status = Number(err?.status) || 500;
      return c.json({ error: err?.message || 'Swap failed.' }, status);
    }
  });

  app.post('/api/xray', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const byok = extractByokConfig(c.req.raw.headers);
    const clientIp = getClientIp(c);
    const { budgetStore, recordStore, usageStore } = getStores(c.env);
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const dayKey = new Date().toISOString().slice(0, 10);
    const ipHash = await sha256Hex(`${dayKey}:${clientIp}`);

    if (!byok) {
      const turnstile = await verifyTurnstileToken(body?.turnstileToken, {
        env: c.env,
        clientIp,
        fetch: fetchImpl || globalThis.fetch,
      });
      if (!turnstile.ok) {
        return c.json({ error: turnstile.error, code: 'TURNSTILE_FAILED' }, 403);
      }
    }

    const quotaCheck = await checkQuota({
      env: c.env,
      byok,
      auth,
      budgetStore,
      usageStore,
      dayKey,
      ipHash,
    });
    if (!quotaCheck.allowed) {
      return c.json(
        { error: quotaCheck.error, code: quotaCheck.code, quota: quotaCheck.quota || null },
        quotaCheck.status || 429,
      );
    }

    try {
      const complete = llmCompleterFactory({
        fetch: fetchImpl || globalThis.fetch,
        env: c.env,
        byok,
      });
      const result = await runTakeXray(
        {
          url: body?.url || '',
          text: body?.text || '',
          author: body?.author || '',
          work: body?.work || '',
          context: body?.context || '',
          title: body?.title || '',
          imageDataUrl: body?.imageDataUrl || '',
        },
        { complete, fetch: fetchImpl || globalThis.fetch },
      );

      const title = result.analysis.title || 'Take X-Ray';
      const slug = slugifyTitle(title);
      const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
      const socialReply = formatDogmaticonReply({
        kind: 'xray',
        spectrum: result.spectrum,
        slug,
        baseUrl: getBaseUrl(c),
      });

      const saved = await recordStore.create({
        slug,
        kind: 'xray',
        visibility,
        title,
        category: 'community',
        payload: {
          analysis: result.analysis,
          spectrum: result.spectrum,
          socialReply,
          modelUsed: result.modelUsed,
        },
      });

      const promptTokens = Number(result.usage?.prompt_tokens || 0);
      const completionTokens = Number(result.usage?.completion_tokens || 0);
      const totalTokens = Number(result.usage?.total_tokens || (promptTokens + completionTokens));
      const estCents = byok ? 0 : estimateUsageCents(result.usage, result.modelUsed);
      await Promise.all([
        usageStore.recordEvent({
          uid: auth.user?.uid || null,
          email: auth.user?.email || null,
          ipHash,
          endpoint: 'xray',
          model: result.modelUsed || null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCents: estCents,
          isByok: Boolean(byok),
          status: 200,
        }).catch(() => {}),
        consumeQuota({ byok, auth, budgetStore, usageStore, dayKey, ipHash }).catch(() => {}),
      ]);

      return c.json({
        record: {
          slug: saved.slug,
          kind: 'xray',
          curated: false,
          visibility: saved.visibility,
          title: saved.title,
          category: saved.category,
          createdAt: saved.createdAt,
          analysis: result.analysis,
          spectrum: result.spectrum,
          socialReply,
          modelUsed: result.modelUsed,
        },
        accessToken: saved.accessToken,
        shareUrl: saved.visibility === 'public' ? `${getBaseUrl(c)}/s/${saved.slug}` : null,
        formalEngineRecord: toPhilomathLabRecord({ slug: saved.slug, analysis: result.analysis }),
        usage: result.usage || null,
        budget: {
          bypassedByok: quotaCheck.bypassedByok,
          estimatedCents: estCents,
        },
      });
    } catch (err) {
      const status = Number(err?.status) || 500;
      return c.json({ error: err?.message || 'X-Ray analysis failed.' }, status);
    }
  });

  app.post('/api/crucible', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const byok = extractByokConfig(c.req.raw.headers);
    const clientIp = getClientIp(c);
    const { budgetStore, recordStore, usageStore } = getStores(c.env);
    const auth = await resolveCallerAuth(c, { verifyToken, fetch: fetchImpl || globalThis.fetch });
    const dayKey = new Date().toISOString().slice(0, 10);
    const ipHash = await sha256Hex(`${dayKey}:${clientIp}`);

    if (!byok) {
      const turnstile = await verifyTurnstileToken(body?.turnstileToken, {
        env: c.env,
        clientIp,
        fetch: fetchImpl || globalThis.fetch,
      });
      if (!turnstile.ok) {
        return c.json({ error: turnstile.error, code: 'TURNSTILE_FAILED' }, 403);
      }
    }

    const quotaCheck = await checkQuota({
      env: c.env,
      byok,
      auth,
      budgetStore,
      usageStore,
      dayKey,
      ipHash,
    });
    if (!quotaCheck.allowed) {
      return c.json(
        { error: quotaCheck.error, code: quotaCheck.code, quota: quotaCheck.quota || null },
        quotaCheck.status || 429,
      );
    }

    try {
      const complete = llmCompleterFactory({
        fetch: fetchImpl || globalThis.fetch,
        env: c.env,
        byok,
      });
      const result = await runDecisionCrucible(
        {
          dilemma: body?.dilemma || '',
          lensIds: body?.lensIds || [],
        },
        { complete },
      );

      const title = result.crucible.title || 'Crucible Collision';
      const slug = slugifyTitle(title);
      const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
      const socialReply = formatDogmaticonReply({
        kind: 'crucible',
        crucible: result.crucible,
        slug: shouldPersist(body) ? slug : null,
        baseUrl: getBaseUrl(c),
      });

      const persist = shouldPersist(body);
      const saved = persist ? await recordStore.create({
        slug,
        kind: 'crucible',
        visibility,
        title,
        category: 'community',
        payload: {
          crucible: result.crucible,
          socialReply,
        },
      }) : null;

      const promptTokens = Number(result.usage?.prompt_tokens || 0);
      const completionTokens = Number(result.usage?.completion_tokens || 0);
      const totalTokens = Number(result.usage?.total_tokens || (promptTokens + completionTokens));
      const estCents = byok ? 0 : estimateUsageCents(result.usage, result.crucible.modelUsed);
      await Promise.all([
        usageStore.recordEvent({
          uid: auth.user?.uid || null,
          email: auth.user?.email || null,
          ipHash,
          endpoint: 'crucible',
          model: result.crucible.modelUsed || null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCents: estCents,
          isByok: Boolean(byok),
          status: 200,
        }).catch(() => {}),
        consumeQuota({ byok, auth, budgetStore, usageStore, dayKey, ipHash }).catch(() => {}),
      ]);

      const quota = await readQuota({ env: c.env, byok, auth, budgetStore, usageStore, dayKey, ipHash })
        .catch(() => null);

      return c.json({
        record: {
          slug: saved?.slug || null,
          kind: 'crucible',
          curated: false,
          saved: Boolean(saved),
          visibility: saved?.visibility || null,
          title: saved?.title || title,
          category: saved?.category || 'community',
          createdAt: saved?.createdAt || new Date().toISOString(),
          crucible: result.crucible,
          socialReply,
        },
        accessToken: saved?.accessToken || null,
        shareUrl: saved?.visibility === 'public' ? `${getBaseUrl(c)}/s/${saved.slug}` : null,
        usage: result.usage || null,
        budget: {
          bypassedByok: quotaCheck.bypassedByok,
          estimatedCents: estCents,
        },
        quota,
      });
    } catch (err) {
      const status = Number(err?.status) || 500;
      return c.json({ error: err?.message || 'Crucible collision failed.' }, status);
    }
  });

  app.get('/api/export.jsonl', async (c) => {
    const { recordStore } = getStores(c.env);
    const curatedXrays = CURATED_GALLERY.filter((item) => item.kind === 'xray');
    const publicRows = (await recordStore.listPublic(100))
      .filter((row) => row.kind === 'xray')
      .map((row) => hydrateRecordRow(row));
    const lines = [...curatedXrays, ...publicRows]
      .filter((rec) => rec?.analysis?.source?.text)
      .map((rec) => JSON.stringify(toPhilomathLabRecord(rec)));

    return new Response(`${lines.join('\n')}${lines.length ? '\n' : ''}`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Content-Disposition': 'attachment; filename="dogmaticon-verified-export.jsonl"',
      },
    });
  });

  const EDITORIAL_OG_CASES = {
    'software-terms': {
      slug: 'software-terms',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Who gets to pull the plug?',
      description: 'Software Terms of Service vs. Communist Manifesto: identical unilateral revocation grammar, flipped premise.',
      ogImage: '/images/og-software-terms.png',
    },
    'slow-tax': {
      slug: 'slow-tax',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'When does rest become a moral debt?',
      description: 'High-agency hustle advice vs. Epicurean Garden: same slow-tax ledger, opposite axioms.',
      ogImage: '/images/plates/plate-hustle-epicurus.png',
    },
    'dichotomy-of-control': {
      slug: 'dichotomy-of-control',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'How close is an emperor to a Sand Hill Road memo?',
      description: 'Marcus Aurelius vs. Founder / VC: same dichotomy of control, priced in equity.',
      ogImage: '/images/plates/plate-stoic-vc.png',
    },
    'nothing-to-hide': {
      slug: 'nothing-to-hide',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'When does privacy become a confession?',
      description: '“If you have nothing to hide, you have nothing to fear”—examined and premise-swapped on Dogmaticon.',
      ogImage: '/images/plates/plate-nothing-to-hide.png',
    },
    'were-a-family': {
      slug: 'were-a-family',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Importing family duty into an at-will contract',
      description: '“We’re like a family here”—same loyalty grammar, flipped premise on Dogmaticon.',
      ogImage: '/images/plates/plate-were-a-family.png',
    },
    'market-has-spoken': {
      slug: 'market-has-spoken',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'When a price signal becomes a moral verdict',
      description: '“The market has spoken”—examined and premise-swapped on Dogmaticon.',
      ogImage: '/images/plates/plate-market-spoken.png',
    },
    'unexamined-life': {
      slug: 'unexamined-life',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Socrates, if he had a newsletter and a seed fund',
      description: 'The unmonetized life is not worth shipping. Same uncompromising daily audit; traded the agora for a podcast mic.',
      ogImage: '/images/plates/plate-founder-socrates.webp',
    },
    'feared-than-loved': {
      slug: 'feared-than-loved',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'How close is Machiavelli to a Corporate HR memo?',
      description: 'Machiavelli’s Prince rewritten as a Corporate HR Business Partner memo on alignment.',
      ogImage: '/images/plates/plate-machiavelli-hr.webp',
    },
    'butcher-brewer-baker': {
      slug: 'butcher-brewer-baker',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Adam Smith’s exact sentence, turned into a Marxist manifesto',
      description: 'Same structural dependency argument, opposite premise on Dogmaticon.',
      ogImage: '/images/plates/plate-smith-marx.webp',
    },
    'power-concedes-nothing': {
      slug: 'power-concedes-nothing',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Does leverage only apply to politics—or to the self?',
      description: 'Frederick Douglass’s leverage principle under a premise swap on Dogmaticon.',
      ogImage: '/images/plates/plate-douglass-leverage.webp',
    },
    'time-is-money': {
      slug: 'time-is-money',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Benjamin Franklin’s thrift sermon, hijacked by a quiet quitter',
      description: 'Same hourly ledger, flipped premise on Dogmaticon.',
      ogImage: '/images/plates/plate-franklin-nap.webp',
    },
    'stand-out-of-my-sun': {
      slug: 'stand-out-of-my-sun',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Diogenes, rebranded as a luxury real-estate founder',
      description: 'Asceticism, rebranded as a liquidity problem, remains predictably unmonetizable.',
      ogImage: '/images/plates/plate-diogenes-realestate.webp',
    },
    'into-the-woods': {
      slug: 'into-the-woods',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Thoreau’s Walden, now with WiFi and an HRV ring',
      description: 'A Walden rebranded as a morning routine, now with better biomarkers and worse humility.',
      ogImage: '/images/plates/plate-walden-biohacker.png',
    },
    'gaze-into-the-abyss': {
      slug: 'gaze-into-the-abyss',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Nietzsche’s abyss, rewritten as a Corporate HR policy',
      description: 'A Nietzsche aphorism, rebranded as a psychological safety KPI.',
      ogImage: '/images/plates/plate-nietzsche-hr.webp',
    },
    'ask-not-equity': {
      slug: 'ask-not-equity',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'JFK’s inaugural address, repurposed as a seed-stage offer letter',
      description: 'Patriotism repurposed as payroll policy; inspiring, if you ignore the rent.',
      ogImage: '/images/plates/plate-ask-not-equity.png',
    },
    'born-free-in-chains': {
      slug: 'born-free-in-chains',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Rousseau’s Social Contract, trapped in a $9.99/mo subscription',
      description: 'Liberty, now with auto-renewal and no refund policy.',
      ogImage: '/images/plates/plate-born-free-saas.png',
    },
    'chestertons-fence': {
      slug: 'chestertons-fence',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Chesterton’s Fence, demolished by a Move-Fast accelerationist',
      description: 'Chesterton built fences to think about; Silicon Valley builds them to sprint through.',
      ogImage: '/images/plates/plate-chesterton-fence.png',
    },
    'in-the-long-run': {
      slug: 'in-the-long-run',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Keynes’s “in the long run,” inverted by a Longtermist EA',
      description: 'Keynes lamented the long run; the longtermist calmly mortgages it.',
      ogImage: '/images/plates/plate-keynes-longtermist.webp',
    },
    'what-doesnt-kill-you': {
      slug: 'what-doesnt-kill-you',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Nietzsche’s school of war, audited by an insurance actuary',
      description: 'Statistically sound, poetically inadmissible.',
      ogImage: '/images/plates/plate-actuary-nietzsche.png',
    },
    'shortness-of-life': {
      slug: 'shortness-of-life',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Seneca on wasting time, hijacked by an Epicurean quiet-quitter',
      description: 'An ancient lecture on time management, recast as permission to log off for lunch.',
      ogImage: '/images/plates/plate-seneca-lunch.webp',
    },
    'work-is-the-curse': {
      slug: 'work-is-the-curse',
      kind: 'editorial_case',
      visibility: 'public',
      title: 'Oscar Wilde’s epigram, pushed through a LinkedIn KPI dashboard',
      description: 'A Wilde quip forced through a KPI dashboard, arriving exhausted and monetized.',
      ogImage: '/images/plates/plate-wilde-kpi.webp',
    },
  };

  app.get('/s/:slug', async (c) => {
    const slug = String(c.req.param('slug') || '').trim();
    const curated = EDITORIAL_OG_CASES[slug] || findCuratedBySlug(slug);
    let record = curated;

    if (!record) {
      const { recordStore } = getStores(c.env);
      const row = await recordStore.getRaw(slug);
      if (row && row.visibility === 'public') {
        record = hydrateRecordRow(row);
      }
    }

    const meta = buildOgMetadata(record, { baseUrl: getBaseUrl(c) });
    let baseHtml = '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Dogmaticon</title></head><body><div id="root"></div></body></html>';

    if (c.env?.ASSETS) {
      try {
        const assetUrl = new URL('/index.html', c.req.url);
        const assetRes = await c.env.ASSETS.fetch(new Request(assetUrl));
        if (assetRes.ok) {
          baseHtml = await assetRes.text();
        }
      } catch {
        // Fallback minimal HTML if ASSETS isn't attached in tests
      }
    }

    const html = injectOgMetaIntoHtml(baseHtml, meta);
    return new Response(html, {
      status: meta.isPublic ? 200 : 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': meta.isPublic ? 'public, max-age=300' : 'no-store',
      },
    });
  });

  registerMcpRoutes(app);

  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.json({ error: 'Not found.' }, 404);
  });

  return app;
}

const app = createApp();
const defaultMemoryBudget = createMemoryBudgetStore();
const defaultMemoryRecords = createMemoryRecordStore();
const defaultMemoryBot = createMemoryBotStore();

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    const work = runScheduledBotPoll(env, {
      budgetStore: env?.DB ? createD1BudgetStore(env.DB) : defaultMemoryBudget,
      recordStore: env?.DB ? createD1RecordStore(env.DB) : defaultMemoryRecords,
      botStore: env?.DB ? createD1BotStore(env.DB) : defaultMemoryBot,
    });
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(work);
    } else {
      await work;
    }
  },
};
