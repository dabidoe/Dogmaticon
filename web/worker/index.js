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
 *  - POST  /api/swap                     (Perspective Swap + optional Muse art + private-by-default save)
 *  - POST  /api/xray                     (Take X-Ray + deterministic span verify + rubric Spectrum)
 *  - GET   /api/export.jsonl             (verified public X-Ray JSONL for `formal-engine/` offline CLI)
 *  - GET   /art/:key                     (R2 editorial art with immutable cache)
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
import { createLlmCompleter, extractByokConfig } from './llm.js';
import { runPerspectiveSwap } from './swap.js';
import { runTakeXray } from './xray.js';
import { runDecisionCrucible } from './crucible.js';
import {
  checkAndReserveBudget,
  createD1BudgetStore,
  createMemoryBudgetStore,
  getBudgetStatus,
  verifyTurnstileToken,
} from './budget.js';
import {
  createD1RecordStore,
  createMemoryRecordStore,
  hydrateRecordRow,
  maybeStoreArtInR2,
  normalizeVisibility,
  slugifyTitle,
  verifyRecordAccess,
} from './store.js';
import { buildOgMetadata, injectOgMetaIntoHtml } from './og.js';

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
  llmCompleterFactory = createLlmCompleter,
  artGenerator = null,
  fetchImpl = null,
} = {}) {
  const app = new Hono();

  const getStores = (env) => ({
    budgetStore: env?.DB ? createD1BudgetStore(env.DB) : memoryBudgetStore,
    recordStore: env?.DB ? createD1RecordStore(env.DB) : memoryRecordStore,
  });

  const getBaseUrl = (c) => {
    const configured = String(c.env?.PUBLIC_BASE_URL || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    try {
      const u = new URL(c.req.url);
      return `${u.protocol}//${u.host}`;
    } catch {
      return 'https://dogmaticon.app';
    }
  };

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
  }));

  app.get('/api/budget', async (c) => {
    const { budgetStore } = getStores(c.env);
    const status = await getBudgetStatus({ store: budgetStore, env: c.env });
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
    const { budgetStore, recordStore } = getStores(c.env);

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

    const generateArt = Boolean(body?.generateArt);
    const budget = await checkAndReserveBudget({
      store: budgetStore,
      env: c.env,
      clientIp,
      action: generateArt ? 'swap_with_art' : 'swap',
      isByok: Boolean(byok),
    });
    if (!budget.allowed) {
      return c.json({ error: budget.message, code: budget.code }, budget.status || 429);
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
          generateArt,
          imageDataUrl: body?.imageDataUrl || '',
        },
        {
          complete,
          fetch: fetchImpl || globalThis.fetch,
          env: c.env,
          byok,
          generateArt: artGenerator || undefined,
        },
      );

      const title = `${result.swap.source.author || 'Speaker'} → ${result.swap.targetFramework}`.slice(0, 110);
      const slug = slugifyTitle(result.swap.parodyIdentity?.archetypeTitle || title);
      const storedArt = await maybeStoreArtInR2({
        bucket: c.env?.ART_BUCKET,
        slug,
        imageDataUrl: result.swap.art?.imageDataUrl,
      });
      if (storedArt.artKey) {
        result.swap.art = { ...result.swap.art, imageDataUrl: storedArt.publicArtUrl };
      }

      const visibility = normalizeVisibility(body?.visibility); // defaults to 'private'
      const socialReply = formatDogmaticonReply({
        kind: 'swap',
        swap: result.swap,
        slug,
        baseUrl: getBaseUrl(c),
      });

      const saved = await recordStore.create({
        slug,
        kind: 'swap',
        visibility,
        title,
        category: 'community',
        artKey: storedArt.artKey,
        payload: { swap: result.swap, socialReply },
      });

      return c.json({
        record: {
          slug: saved.slug,
          kind: 'swap',
          curated: false,
          visibility: saved.visibility,
          title: saved.title,
          category: saved.category,
          createdAt: saved.createdAt,
          swap: result.swap,
          socialReply,
        },
        accessToken: saved.accessToken,
        shareUrl: saved.visibility === 'public' ? `${getBaseUrl(c)}/s/${saved.slug}` : null,
        budget: {
          bypassedByok: budget.bypassedByok,
          estimatedCents: budget.estimatedCents,
        },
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
    const { budgetStore, recordStore } = getStores(c.env);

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

    const budget = await checkAndReserveBudget({
      store: budgetStore,
      env: c.env,
      clientIp,
      action: 'xray',
      isByok: Boolean(byok),
    });
    if (!budget.allowed) {
      return c.json({ error: budget.message, code: budget.code }, budget.status || 429);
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
        budget: {
          bypassedByok: budget.bypassedByok,
          estimatedCents: budget.estimatedCents,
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
    const { budgetStore, recordStore } = getStores(c.env);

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

    const budget = await checkAndReserveBudget({
      store: budgetStore,
      env: c.env,
      clientIp,
      action: 'crucible',
      isByok: Boolean(byok),
    });
    if (!budget.allowed) {
      return c.json({ error: budget.message, code: budget.code }, budget.status || 429);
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
        slug,
        baseUrl: getBaseUrl(c),
      });

      const saved = await recordStore.create({
        slug,
        kind: 'crucible',
        visibility,
        title,
        category: 'community',
        payload: {
          crucible: result.crucible,
          socialReply,
        },
      });

      return c.json({
        record: {
          slug: saved.slug,
          kind: 'crucible',
          curated: false,
          visibility: saved.visibility,
          title: saved.title,
          category: saved.category,
          createdAt: saved.createdAt,
          crucible: result.crucible,
          socialReply,
        },
        accessToken: saved.accessToken,
        shareUrl: saved.visibility === 'public' ? `${getBaseUrl(c)}/s/${saved.slug}` : null,
        budget: {
          bypassedByok: budget.bypassedByok,
          estimatedCents: budget.estimatedCents,
        },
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

  app.get('/art/:key', async (c) => {
    const key = String(c.req.param('key') || '').replace(/[^a-zA-Z0-9._-]/g, '');
    if (!key || !c.env?.ART_BUCKET) {
      return c.json({ error: 'Art asset not found.' }, 404);
    }
    const obj = await c.env.ART_BUCKET.get(key);
    if (!obj) {
      return c.json({ error: 'Art asset not found.' }, 404);
    }
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    return new Response(obj.body, { status: 200, headers });
  });

  app.get('/s/:slug', async (c) => {
    const slug = String(c.req.param('slug') || '').trim();
    const curated = findCuratedBySlug(slug);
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

  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.json({ error: 'Not found.' }, 404);
  });

  return app;
}

const app = createApp();
export default app;
