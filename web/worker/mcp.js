/**
 * Dogmaticon Remote MCP Server (Streamable HTTP, stateless JSON-RPC 2.0).
 *
 * Mounts on the existing Cloudflare Worker at:
 *  - POST /mcp        (JSON-RPC 2.0: initialize, ping, tools/list, tools/call, resources/list, resources/read)
 *  - OPTIONS /mcp     (CORS preflight for web-based MCP clients)
 *  - GET /mcp         (405 Method Not Allowed with Allow: POST, OPTIONS per stateless Streamable HTTP)
 *  - DELETE /mcp      (200 OK no-op for stateless session teardown)
 *  - GET /llms.txt    (machine-readable connector & endpoint guide for AI agents)
 *
 * All tool calls delegate internally to the Worker's existing `/api/*` handlers,
 * inheriting rate limits, global spend caps, Firebase Auth, and BYOK headers automatically.
 */
import {
  PERSONA_KERNELS,
  buildPersonaSystemPrompt,
  resolvePersonaKernel,
  suggestPersonaIds,
} from '../shared/personaKernels.js';
import { formatCompactBreakdown, normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';
import { OPERATOR_TAXONOMY, TERMINATION_MODES } from '../shared/schema.js';
import { CANONICAL_VALUES, VALID_VALUE_KEYS, WORLDVIEWS, resolveValueKey } from '../shared/worldviews.js';
import { STARTER_PASSAGES, TARGET_FRAMEWORKS } from '../shared/gallery.js';
import { CRUCIBLE_DILEMMAS, CRUCIBLE_LENSES } from '../shared/cruciblePresets.js';
import { SPECTRUM_RUBRIC } from '../shared/spectrum.js';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const DEFAULT_PROTOCOL_VERSION = '2025-06-18';

const SERVER_INFO = {
  name: 'dogmaticon',
  version: '1.1.0',
};

const PERSONA_IDS = Object.keys(PERSONA_KERNELS);
const LENS_IDS = CRUCIBLE_LENSES.map((l) => l.id);
const FRAMEWORK_IDS = TARGET_FRAMEWORKS.map((f) => f.id);
const OPERATOR_IDS = OPERATOR_TAXONOMY.map((o) => o.id);
const VALUE_KEYS = CANONICAL_VALUES.map((v) => v.key);

export const MCP_COUNTS = {
  worldviews: WORLDVIEWS.length,
  operators: OPERATOR_TAXONOMY.length,
  personas: PERSONA_IDS.length,
  values: CANONICAL_VALUES.length,
  targetFrameworks: TARGET_FRAMEWORKS.length,
  crucibleLenses: CRUCIBLE_LENSES.length,
};

const COUNT_PHRASE = `${MCP_COUNTS.worldviews} worldviews, ${MCP_COUNTS.operators} cognitive operators, and ${MCP_COUNTS.personas} personas`;

const SERVER_INSTRUCTIONS = [
  'Dogmaticon is an open-source belief compiler and worldview analyzer (https://dogmaticon.org).',
  'ZERO-COST AGENT-NATIVE MODE (preferred — uses your own LLM tokens, no rate limit):',
  `1) Use prompt \`compile_belief_ir\` (or draft Belief IR JSON yourself), then call \`dogmaticon_verify_and_score\` to deterministically verify exact quote spans and score the passage against all ${MCP_COUNTS.worldviews} worldviews.`,
  `2) Use \`dogmaticon_get_persona_kernel\` (or prompt \`embody_persona\`) to load any of ${MCP_COUNTS.personas} Benchmark-1 intact thinker kernels and run the conversation on your own model.`,
  `3) Use \`dogmaticon_presets\` to list the ${COUNT_PHRASE} at zero cost. It returns a short index by default; pass \`section\` for full details.`,
  'HOSTED TOOLS (run on Dogmaticon APIs with daily anonymous limits, or pass X-Dogmaticon-Api-Key for BYOK):',
  '`dogmaticon_analyze`, `dogmaticon_transform`, `dogmaticon_crucible`, `dogmaticon_persona_chat`.',
  'Hosted tools store nothing unless you pass `save: true`, return a compact result unless you pass `detail: "full"`, and report the remaining daily quota.',
].join(' ');

export const MCP_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, X-Dogmaticon-Api-Key, X-Dogmaticon-Base-Url, X-Dogmaticon-Model',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
};

/* ------------------------------------------------------------------ */
/* Shared schema fragments                                              */
/* ------------------------------------------------------------------ */

const SAVE_PROP = {
  type: 'boolean',
  default: false,
  description:
    'Store the result as a private record on dogmaticon.org and return its slug, link and creator access token. Default false: nothing is stored.',
};

const DETAIL_PROP = {
  type: 'string',
  enum: ['compact', 'full'],
  default: 'compact',
  description:
    '"compact" (default) returns only the essentials. "full" adds the raw API payload (spans, usage, cost, social copy) under `full`.',
};

const QUOTA_SCHEMA = {
  type: ['object', 'null'],
  description: 'Hosted-run quota after this call. `limit`/`remaining` are null when a BYOK key or admin token is used.',
  properties: {
    mode: { type: 'string' },
    limit: { type: ['integer', 'null'] },
    used: { type: ['integer', 'null'] },
    remaining: { type: ['integer', 'null'] },
    resetsAt: { type: 'string', description: 'When the free daily count resets (midnight UTC).' },
  },
};

const RECORD_SCHEMA = {
  type: ['object', 'null'],
  description: 'Present only when `save: true` stored a record.',
  properties: {
    slug: { type: 'string' },
    visibility: { type: 'string' },
    link: { type: 'string' },
    accessToken: { type: 'string' },
    note: { type: 'string' },
  },
};

const DETAIL_FULL_SCHEMA = {
  type: 'object',
  description: 'Raw API payload, only when `detail: "full"`.',
};

const MIX_SCHEMA = {
  type: ['object', 'null'],
  properties: {
    summary: { type: ['string', 'null'] },
    fitStrength: { type: ['string', 'null'] },
    matches: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, name: { type: 'string' }, percent: { type: 'number' } },
      },
    },
    opposites: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
    },
  },
};

const VERIFY_EXAMPLE_SOURCE =
  "Hard work always pays off, so anyone who is poor just didn't try hard enough.";

const VERIFY_EXAMPLE_DRAFT = {
  title: 'Effort Determines Wealth',
  summary: 'Treats poverty as proof of low effort.',
  verdict: 'Just-world reasoning.',
  axioms: [
    { id: 'a1', claim: 'Hard work always pays off.', provenance: 'explicit_in_text', quote: 'Hard work always pays off' },
    { id: 'a2', claim: 'Outcomes are fully controlled by effort.', provenance: 'reconstructed_assumption', quote: null },
  ],
  values: [
    { key: 'discipline', polarity: 'promote', weight: 0.9 },
    { key: 'equality', polarity: 'subordinate', weight: 0.6 },
  ],
  operators: [
    { op: 'ABSTRACT', target: 'hard work and payoff', effect: 'turns a tendency into a universal law', quote: 'always pays off' },
  ],
  constraints: [],
};

const frameworkHint = TARGET_FRAMEWORKS.map((f) => f.id).join(', ');
const lensHint = CRUCIBLE_LENSES.map((l) => `${l.id} (${String(l.name).split(' (')[0]})`).join(', ');

export const MCP_TOOLS = [
  {
    name: 'dogmaticon_analyze',
    title: 'Analyze Argument (Belief IR)',
    description:
      'Compile a quote, post, policy, or URL into Dogmaticon Belief IR: stated premises, unstated assumptions, verified cognitive operators, worldview affinities, and a concise verdict. Provide `text`, `url`, or both. Hosted: uses one daily run. Stores nothing unless `save: true`.',
    annotations: {
      title: 'Analyze Argument (Belief IR)',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'The quote, argument, policy excerpt, or claim to analyze. Optional when `url` is given.',
        },
        url: {
          type: 'string',
          description: 'A public URL to fetch and analyze. Optional when `text` is given; used as the source when `text` is short or empty.',
        },
        save: SAVE_PROP,
        detail: DETAIL_PROP,
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        title: { type: ['string', 'null'] },
        summary: { type: ['string', 'null'] },
        verdict: { type: ['string', 'null'] },
        axioms: { type: 'array', items: { type: 'object' } },
        values: { type: 'array', items: { type: 'object' } },
        operators: { type: 'array', items: { type: 'object' } },
        worldviewMix: MIX_SCHEMA,
        card: { type: ['string', 'null'] },
        record: RECORD_SCHEMA,
        quota: QUOTA_SCHEMA,
        full: DETAIL_FULL_SCHEMA,
      },
      required: ['axioms', 'worldviewMix'],
    },
  },
  {
    name: 'dogmaticon_transform',
    title: 'Perspective Swap / Transform',
    description:
      'Rewrite a passage through a target worldview (keeping the speaker\'s cognitive moves and cadence) to reveal which assumptions are load-bearing. Output is labeled satire, not a real quote. Hosted: uses one daily run. Stores nothing unless `save: true`.',
    annotations: {
      title: 'Perspective Swap / Transform',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'The original passage or claim to transform (20+ characters).',
        },
        targetFramework: {
          type: 'string',
          description:
            `Target worldview to rewrite into. Any worldview works as free text (e.g. "Stoicism", "Kantian Deontology"). Preset IDs are expanded to their full names: ${frameworkHint}. Worldview IDs from dogmaticon_presets also work.`,
          examples: ['stoicism', 'marxist', 'Kantian Deontology', 'sv-vc'],
        },
        author: {
          type: 'string',
          description: 'Optional author or speaker attribution.',
        },
        save: SAVE_PROP,
        detail: DETAIL_PROP,
      },
      required: ['text', 'targetFramework'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        swappedTake: { type: 'string' },
        verdict: { type: ['string', 'null'] },
        targetFramework: { type: 'string' },
        disclaimer: { type: 'string' },
        record: RECORD_SCHEMA,
        quota: QUOTA_SCHEMA,
        full: DETAIL_FULL_SCHEMA,
      },
      required: ['swappedTake', 'disclaimer'],
    },
  },
  {
    name: 'dogmaticon_crucible',
    title: 'Decision Crucible (Multi-Lens Collision)',
    description:
      'Collide a real-world moral, political, or strategic dilemma across 2–3 competing philosophical lenses to expose irreducible trade-offs. Hosted: uses one daily run. Stores nothing unless `save: true`.',
    annotations: {
      title: 'Decision Crucible (Multi-Lens Collision)',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        dilemma: {
          type: 'string',
          description: 'The dilemma or decision scenario to examine (15+ characters).',
        },
        lensIds: {
          type: 'array',
          items: { type: 'string', enum: LENS_IDS },
          maxItems: 3,
          description: `Optional 2–3 lens IDs. Leave empty for the default contrast (${LENS_IDS.slice(0, 3).join(', ')}). Lenses: ${lensHint}.`,
        },
        save: SAVE_PROP,
        detail: DETAIL_PROP,
      },
      required: ['dilemma'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        title: { type: ['string', 'null'] },
        contrastSummary: { type: ['string', 'null'] },
        verdict: { type: ['string', 'null'] },
        lenses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              lensId: { type: 'string' },
              lens: { type: 'string' },
              judgment: { type: 'string' },
              action: { type: 'string' },
              blindSpot: { type: 'string' },
            },
          },
        },
        record: RECORD_SCHEMA,
        quota: QUOTA_SCHEMA,
        full: DETAIL_FULL_SCHEMA,
      },
      required: ['lenses'],
    },
  },
  {
    name: 'dogmaticon_persona_chat',
    title: 'Chat With Thinker / Persona',
    description:
      'Have a direct, candid in-voice conversation with a historical or contemporary thinker powered by an intact character kernel (no textbook biography recitation). Hosted: has its own daily turn limit. Stores nothing.',
    annotations: {
      title: 'Chat With Thinker / Persona',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        personaId: {
          type: 'string',
          enum: PERSONA_IDS,
          description: 'Thinker ID. The server also accepts names and close misspellings (e.g. "Karl Marx", "nietzche").',
        },
        message: {
          type: 'string',
          description: 'The question or challenge to pose to the thinker.',
        },
        history: {
          type: 'array',
          description: 'Optional prior conversation turns ({ role: "user" | "assistant", content: string }).',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['user', 'assistant'] },
              content: { type: 'string' },
            },
            required: ['role', 'content'],
          },
        },
        userBrief: {
          type: 'string',
          description: 'Optional brief context about the user or framing tension.',
        },
      },
      required: ['personaId', 'message'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        persona: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
        reply: { type: 'string' },
        matchedFrom: { type: 'string', description: 'The name you sent, when it was matched loosely to a persona ID.' },
        quota: QUOTA_SCHEMA,
      },
      required: ['persona', 'reply'],
    },
  },
  {
    name: 'dogmaticon_presets',
    title: 'List Dogmaticon Presets & Personas ($0)',
    description:
      `List the Dogmaticon taxonomy at zero cost and no rate limit: ${COUNT_PHRASE}, plus target frameworks and Crucible lenses. With no arguments it returns a short index (IDs and names). Pass \`section\` for one section in full, and \`ids\` to narrow it to specific entries. \`section: "all"\` returns everything (large).`,
    annotations: {
      title: 'List Dogmaticon Presets & Personas',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        section: {
          type: 'string',
          enum: ['index', 'worldviews', 'operators', 'frameworks', 'personas', 'lenses', 'dilemmas', 'values', 'starters', 'rubric', 'all'],
          default: 'index',
          description: 'Which part of the taxonomy to return. Default "index" (IDs and names only).',
        },
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional IDs (or value keys) to return from the chosen section, e.g. ["stoicism", "marxism"].',
        },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        section: { type: 'string' },
        counts: { type: 'object' },
      },
      required: ['section'],
    },
  },
  {
    name: 'dogmaticon_get_persona_kernel',
    title: 'Get Intact Persona Kernel ($0, Agent-Native)',
    description:
      'Return a thinker’s Benchmark-1 intact character kernel and ready-to-use system prompt so YOUR OWN LLM can roleplay the thinker at zero API cost and no rate limit.',
    annotations: {
      title: 'Get Intact Persona Kernel',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        personaId: {
          type: 'string',
          description: `Thinker ID or name. Built-in kernels: ${PERSONA_IDS.join(', ')}. Atlas specimen and worldview IDs also work, and close misspellings are matched.`,
          examples: ['karl-marx', 'marcus-aurelius', 'Socrates'],
        },
        userBrief: {
          type: 'string',
          description: 'Optional situational context about the person conversing with the thinker.',
        },
      },
      required: ['personaId'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        role: { type: 'string' },
        era: { type: 'string' },
        opener: { type: 'string' },
        suggestedPrompts: { type: 'array', items: { type: 'string' } },
        kernel: { type: 'object' },
        systemPrompt: { type: 'string' },
      },
      required: ['id', 'name', 'systemPrompt'],
    },
  },
  {
    name: 'dogmaticon_verify_and_score',
    title: 'Verify & Score Agent-Generated Belief IR ($0, Deterministic)',
    description: [
      `Deterministically verify exact Unicode quote spans (downgrading hallucinated quotes to reconstructed_assumption) and score a draft Belief IR produced by YOUR OWN LLM against all ${MCP_COUNTS.worldviews} worldviews. Zero API cost, no rate limit.`,
      `Example: sourceText ${JSON.stringify(VERIFY_EXAMPLE_SOURCE)} with draftIr ${JSON.stringify(VERIFY_EXAMPLE_DRAFT)}`,
      'returns a1 verified at characters 0–25, a2 kept as an assumption, the ABSTRACT quote verified at 10–25, and a mix of roughly 36% Authoritarian Integralism, 33% Honor Culture, 31% Classical Libertarianism.',
      '`notes` lists anything the scorer changed (unknown value keys, aliased keys, unverified quotes).',
    ].join(' '),
    annotations: {
      title: 'Verify & Score Belief IR',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        sourceText: {
          type: 'string',
          description: 'The exact original passage being analyzed.',
        },
        draftIr: {
          type: 'object',
          description: 'Draft Belief IR JSON from your LLM. Quotes must be exact substrings of sourceText.',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            verdict: { type: 'string' },
            axioms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  claim: { type: 'string' },
                  provenance: { type: 'string', enum: ['explicit_in_text', 'reconstructed_assumption'] },
                  quote: { type: ['string', 'null'] },
                },
                required: ['claim'],
              },
            },
            values: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  key: { type: 'string', enum: VALUE_KEYS },
                  polarity: { type: 'string', enum: ['promote', 'subordinate'] },
                  weight: { type: 'number', minimum: 0.1, maximum: 1 },
                  quote: { type: ['string', 'null'] },
                },
                required: ['key'],
              },
            },
            operators: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  op: { type: 'string', enum: OPERATOR_IDS },
                  target: { type: 'string' },
                  effect: { type: 'string' },
                  quote: { type: ['string', 'null'] },
                },
                required: ['op'],
              },
            },
            constraints: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      required: ['sourceText', 'draftIr'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        ir: { type: 'object' },
        worldviewMix: { type: 'object' },
        compactCard: { type: 'string' },
        notes: { type: 'array', items: { type: 'string' } },
      },
      required: ['ir', 'worldviewMix', 'compactCard', 'notes'],
    },
  },
];

export const MCP_PROMPTS = [
  {
    name: 'compile_belief_ir',
    title: 'Compile Belief IR (Agent-Native $0)',
    description:
      `Returns the Dogmaticon Belief IR extraction instructions for your own LLM. Pair with \`dogmaticon_verify_and_score\` for deterministic span verification and scoring against ${MCP_COUNTS.worldviews} worldviews at $0 API cost.`,
    arguments: [
      { name: 'text', description: 'The quote, argument, or policy passage to analyze.', required: true },
      { name: 'author', description: 'Optional speaker or author attribution.', required: false },
    ],
  },
  {
    name: 'embody_persona',
    title: 'Embody Thinker Kernel (Agent-Native $0)',
    description:
      `Returns the Benchmark-1 intact character kernel system prompt for any of Dogmaticon’s ${MCP_COUNTS.personas} thinkers so your own LLM can converse in-voice at $0 API cost.`,
    arguments: [
      { name: 'personaId', description: `Thinker ID or name (e.g. thomas-jefferson, marcus-aurelius, karl-marx, socrates).`, required: true },
      { name: 'userBrief', description: 'Optional context about the user or tension being explored.', required: false },
    ],
  },
];

export const MCP_RESOURCES = [
  {
    uri: 'dogmaticon://presets',
    name: 'Dogmaticon Taxonomy & Personas',
    description: `${COUNT_PHRASE}, target frameworks, and Crucible lenses (full dump).`,
    mimeType: 'application/json',
  },
  {
    uri: 'dogmaticon://gallery',
    name: 'Dogmaticon Curated & Public Gallery',
    description: 'Verified curated and user-published Belief IR specimens.',
    mimeType: 'application/json',
  },
];

function jsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error: err };
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function buildForwardHeaders(reqHeaders) {
  const out = new Headers({ 'Content-Type': 'application/json' });
  const passthrough = [
    'authorization',
    'cf-connecting-ip',
    'x-forwarded-for',
    'x-dogmaticon-api-key',
    'x-dogmaticon-base-url',
    'x-dogmaticon-model',
  ];
  for (const name of passthrough) {
    const val = reqHeaders.get(name);
    if (val) out.set(name, val);
  }
  return out;
}

async function dispatchInternal(app, env, reqHeaders, method, path, body = null) {
  const headers = buildForwardHeaders(reqHeaders);
  const init = { method, headers };
  if (body !== null && method !== 'GET') {
    init.body = JSON.stringify(body);
  }
  const internalReq = new Request(`https://dogmaticon.org${path}`, init);
  const res = await app.fetch(internalReq, env);
  const data = await res.json().catch(() => ({ error: `Unexpected response (HTTP ${res.status}).` }));
  return { ok: res.ok, status: res.status, data };
}

/* ------------------------------------------------------------------ */
/* Result helpers                                                       */
/* ------------------------------------------------------------------ */

function okResult(payload, text) {
  return {
    content: [{ type: 'text', text: text ?? JSON.stringify(payload) }],
    structuredContent: payload,
    isError: false,
  };
}

function errorResult(text) {
  return { content: [{ type: 'text', text }], isError: true };
}

function publicOrigin(env) {
  return String(env?.PUBLIC_BASE_URL || 'https://dogmaticon.org').trim().replace(/\/+$/, '');
}

function nextUtcMidnight(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return d.toISOString();
}

function withReset(quota) {
  if (!quota || typeof quota !== 'object') return null;
  return {
    mode: quota.mode ?? null,
    limit: quota.limit ?? null,
    used: quota.used ?? null,
    remaining: quota.remaining ?? null,
    resetsAt: nextUtcMidnight(),
  };
}

const QUOTA_CODES = new Set([
  'LOGIN_REQUIRED',
  'IP_DAILY_QUOTA_REACHED',
  'USER_DAILY_QUOTA_REACHED',
  'RATE_LIMITED',
]);

/** Turn a failed hosted call into a clear tool error, spelling out quota exhaustion. */
function hostedError(res, label) {
  const data = res.data || {};
  if (QUOTA_CODES.has(data.code) || res.status === 429) {
    const used = data.quota?.used;
    const limit = data.quota?.limit;
    const counts = Number.isFinite(used) && Number.isFinite(limit) ? ` (${used} of ${limit} used)` : '';
    return errorResult(
      [
        `Daily limit reached for hosted Dogmaticon runs${counts}.`,
        `The free count resets at ${nextUtcMidnight()} (midnight UTC).`,
        'To keep going now, sign in at https://dogmaticon.org or send your own model key in the X-Dogmaticon-Api-Key header.',
        'The $0 tools (dogmaticon_presets, dogmaticon_get_persona_kernel, dogmaticon_verify_and_score) have no limit.',
        data.error ? `Server message: ${data.error}` : '',
      ].filter(Boolean).join(' '),
    );
  }
  return errorResult(data.error || `${label} failed (HTTP ${res.status}).`);
}

function recordInfo({ slug, visibility, accessToken }, env) {
  if (!slug) return null;
  const isPublic = visibility === 'public';
  return {
    slug,
    visibility: visibility || 'private',
    link: `${publicOrigin(env)}/s/${slug}`,
    accessToken: accessToken || undefined,
    note: isPublic
      ? 'Public record.'
      : 'Private record: the link opens only for its creator. To share it, PATCH /api/records/{slug}/visibility with this access token and { "visibility": "public" }.',
  };
}

function withFull(compact, raw, detail) {
  if (detail !== 'full') return compact;
  const { accessToken, ...rest } = raw || {};
  return { ...compact, full: rest };
}

function compactMix(mix) {
  if (!mix || typeof mix !== 'object') return null;
  return {
    summary: mix.composition?.summary || mix.diagnosticNote || mix.note || null,
    fitStrength: mix.fitStrength || null,
    matches: (mix.matches || []).map((m) => ({ id: m.id, name: m.name, percent: m.percent })),
    opposites: (mix.opposites || []).map((o) => ({ id: o.id, name: o.name })),
  };
}

function compactAnalysis(data, env) {
  const ir = data.ir || {};
  return {
    title: ir.title || null,
    summary: ir.summary || data.reply || null,
    verdict: ir.verdict || null,
    axioms: (ir.axioms || []).map((a) => ({ claim: a.claim, provenance: a.provenance, quote: a.quote ?? null })),
    values: (ir.values || []).map((v) => ({ key: v.key, polarity: v.polarity, weight: v.weight })),
    operators: (ir.operators || []).map((o) => ({ op: o.op, target: o.target, effect: o.effect, quote: o.quote ?? null })),
    worldviewMix: compactMix(data.worldviewMix),
    card: data.compactReply || null,
    record: recordInfo({ slug: data.slug, visibility: data.visibility, accessToken: data.accessToken }, env),
    quota: withReset(data.quota),
  };
}

function compactSwap(data, env) {
  const rec = data.record || {};
  const swap = rec.swap || {};
  return {
    swappedTake: swap.swappedTake || '',
    verdict: swap.dogmaticonVerdict || null,
    targetFramework: swap.targetFramework || '',
    disclaimer: swap.parodyDisclaimer || 'DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)',
    record: recordInfo({ slug: rec.slug, visibility: rec.visibility, accessToken: data.accessToken }, env),
    quota: withReset(data.quota),
  };
}

function compactCrucible(data, env) {
  const rec = data.record || {};
  const cr = rec.crucible || {};
  return {
    title: cr.title || null,
    contrastSummary: cr.contrastSummary || null,
    verdict: cr.dogmaticonVerdict || null,
    lenses: (cr.runs || []).map((r) => ({
      lensId: r.lensId,
      lens: String(r.lensName || '').split(' (')[0],
      judgment: r.transformedJudgment || '',
      action: r.concreteAction || '',
      blindSpot: r.blindSpotOnThisCase || '',
    })),
    record: recordInfo({ slug: rec.slug, visibility: rec.visibility, accessToken: data.accessToken }, env),
    quota: withReset(data.quota),
  };
}

/** Expand a preset framework or worldview ID into its full name; leave free text alone. */
export function resolveTargetFramework(input) {
  const raw = String(input || '').trim();
  const key = raw.toLowerCase();
  const preset = TARGET_FRAMEWORKS.find((f) => f.id === key);
  if (preset) return preset.label;
  const wv = WORLDVIEWS.find((w) => w.id === key);
  if (wv) return wv.name;
  return raw;
}

function unknownPersonaResult(personaId) {
  const suggestions = suggestPersonaIds(personaId);
  return errorResult(
    `Unknown persona "${personaId}". Closest matches: ${suggestions.join(', ') || 'none'}. Valid IDs: ${PERSONA_IDS.join(', ')}.`,
  );
}

/** Explain what the deterministic scorer changed in an agent's draft, so nothing is silently rewritten. */
export function describeScoringChanges(draftIr, ir) {
  const notes = [];
  for (const v of Array.isArray(draftIr?.values) ? draftIr.values : []) {
    const key = String(v?.key || '').trim();
    if (!key) continue;
    const resolved = resolveValueKey(key);
    if (!resolved || !VALID_VALUE_KEYS.has(resolved)) {
      notes.push(`Value "${key}" is not a canonical key and was dropped. Valid keys: ${VALUE_KEYS.join(', ')}.`);
    } else if (resolved !== key) {
      notes.push(`Value "${key}" was read as its canonical key "${resolved}".`);
    }
  }
  for (const o of Array.isArray(draftIr?.operators) ? draftIr.operators : []) {
    const op = String(o?.op || o?.operator || '').trim().toUpperCase();
    if (op && !OPERATOR_IDS.includes(op)) {
      notes.push(`Operator "${op}" is not one of the ${OPERATOR_IDS.length} operators and was dropped.`);
    }
  }
  const draftAxioms = Array.isArray(draftIr?.axioms) ? draftIr.axioms : [];
  for (const a of ir.axioms || []) {
    const draft = draftAxioms.find((d) => String(d?.id || '') === a.id);
    if (draft?.provenance === 'explicit_in_text' && a.provenance !== 'explicit_in_text') {
      notes.push(`Axiom ${a.id}'s quote was not found verbatim in sourceText, so it was marked reconstructed_assumption.`);
    }
  }
  return notes;
}

/* ------------------------------------------------------------------ */
/* Presets                                                              */
/* ------------------------------------------------------------------ */

const PERSONA_SUMMARIES = () => Object.values(PERSONA_KERNELS).map((p) => ({
  id: p.id,
  name: p.name,
  role: p.role,
  era: p.era,
  suggestedPrompts: p.suggestedPrompts || [],
}));

function fullPresets() {
  return {
    operators: OPERATOR_TAXONOMY,
    terminationModes: TERMINATION_MODES,
    rubric: SPECTRUM_RUBRIC,
    targetFrameworks: TARGET_FRAMEWORKS,
    starterPassages: STARTER_PASSAGES,
    crucibleLenses: CRUCIBLE_LENSES,
    crucibleDilemmas: CRUCIBLE_DILEMMAS,
    values: CANONICAL_VALUES,
    worldviews: WORLDVIEWS,
    personas: PERSONA_SUMMARIES(),
  };
}

function presetsIndex() {
  return {
    worldviews: WORLDVIEWS.map((w) => ({ id: w.id, name: w.name })),
    operators: OPERATOR_TAXONOMY.map((o) => ({ id: o.id, label: o.label })),
    targetFrameworks: TARGET_FRAMEWORKS.map((f) => ({ id: f.id, label: f.label })),
    personas: Object.values(PERSONA_KERNELS).map((p) => ({ id: p.id, name: p.name })),
    crucibleLenses: CRUCIBLE_LENSES.map((l) => ({ id: l.id, name: String(l.name).split(' (')[0] })),
    values: VALUE_KEYS,
    hint: 'Call again with `section` (worldviews, operators, frameworks, personas, lenses, dilemmas, values, starters, rubric) for full entries, and `ids` to pick specific ones.',
  };
}

const PRESET_SECTIONS = {
  worldviews: () => WORLDVIEWS,
  operators: () => OPERATOR_TAXONOMY,
  frameworks: () => TARGET_FRAMEWORKS,
  personas: PERSONA_SUMMARIES,
  lenses: () => CRUCIBLE_LENSES,
  dilemmas: () => CRUCIBLE_DILEMMAS,
  values: () => CANONICAL_VALUES,
  starters: () => STARTER_PASSAGES,
};

export function buildPresetsPayload({ section = 'index', ids = [] } = {}) {
  const sec = String(section || 'index').trim().toLowerCase();
  const base = { section: sec, counts: MCP_COUNTS };
  if (sec === 'index') return { ...base, ...presetsIndex() };
  if (sec === 'all') return { ...base, ...fullPresets() };
  if (sec === 'rubric') return { ...base, rubric: SPECTRUM_RUBRIC };
  const getter = PRESET_SECTIONS[sec];
  if (!getter) return null;
  let items = getter();
  const wanted = (Array.isArray(ids) ? ids : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  if (wanted.length) {
    items = items.filter((it) => wanted.includes(String(it.id ?? it.key ?? '').toLowerCase()));
  }
  const out = { ...base, items };
  if (sec === 'operators') out.terminationModes = TERMINATION_MODES;
  return out;
}

/* ------------------------------------------------------------------ */
/* Tool dispatch                                                        */
/* ------------------------------------------------------------------ */

export async function handleToolCall(app, env, reqHeaders, name, args = {}) {
  const detail = args?.detail === 'full' ? 'full' : 'compact';
  const save = args?.save === true;

  if (name === 'dogmaticon_get_persona_kernel') {
    const personaId = String(args?.personaId || '').trim();
    if (!personaId) {
      return errorResult('`personaId` is required.');
    }
    const persona = resolvePersonaKernel(personaId);
    if (!persona) return unknownPersonaResult(personaId);
    const systemPrompt = buildPersonaSystemPrompt(persona, String(args?.userBrief || '').trim());
    const payload = {
      id: persona.id,
      name: persona.name,
      role: persona.role,
      era: persona.era,
      opener: persona.opener,
      suggestedPrompts: persona.suggestedPrompts || [],
      kernel: {
        coreRule: persona.coreRule,
        nonNegotiable: persona.nonNegotiable,
        tension: persona.tension,
        postureTell: persona.postureTell,
      },
      systemPrompt,
    };
    return okResult(payload, systemPrompt);
  }

  if (name === 'dogmaticon_verify_and_score') {
    const sourceText = String(args?.sourceText || '').trim();
    const draftIr = args?.draftIr;
    if (!sourceText || !draftIr || typeof draftIr !== 'object') {
      return errorResult('Both `sourceText` (string) and `draftIr` (object) are required.');
    }
    const ir = normalizeBeliefIr(draftIr, sourceText);
    const worldviewMix = scoreWorldviewMix(ir);
    const compactCard = formatCompactBreakdown(ir, worldviewMix);
    const notes = describeScoringChanges(draftIr, ir);
    return okResult({ ir, worldviewMix, compactCard, notes });
  }

  if (name === 'dogmaticon_presets') {
    const payload = buildPresetsPayload({ section: args?.section, ids: args?.ids });
    if (!payload) {
      return errorResult(
        `Unknown section "${args?.section}". Use one of: index, ${Object.keys(PRESET_SECTIONS).join(', ')}, rubric, all.`,
      );
    }
    return okResult(payload);
  }

  if (name === 'dogmaticon_analyze') {
    const text = String(args?.text || '').trim();
    const url = String(args?.url || '').trim();
    if (!text && !url) {
      return errorResult('Provide `text`, `url`, or both to analyze.');
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/chat', {
      message: text,
      url,
      forceParse: true,
      persist: save,
      visibility: 'private',
    });
    if (!res.ok) return hostedError(res, 'Analysis');
    return okResult(withFull(compactAnalysis(res.data, env), res.data, detail));
  }

  if (name === 'dogmaticon_transform') {
    const text = String(args?.text || '').trim();
    const requestedFramework = String(args?.targetFramework || '').trim();
    if (!text || !requestedFramework) {
      return errorResult('Both `text` and `targetFramework` are required.');
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/swap', {
      text,
      targetFramework: resolveTargetFramework(requestedFramework),
      author: String(args?.author || '').trim(),
      persist: save,
      visibility: 'private',
    });
    if (!res.ok) return hostedError(res, 'Transform');
    return okResult(withFull(compactSwap(res.data, env), res.data, detail));
  }

  if (name === 'dogmaticon_crucible') {
    const dilemma = String(args?.dilemma || '').trim();
    if (!dilemma) {
      return errorResult('`dilemma` is required.');
    }
    const lensIds = Array.isArray(args?.lensIds) ? args.lensIds.map((x) => String(x).trim()).filter(Boolean) : [];
    const unknownLenses = lensIds.filter((id) => !LENS_IDS.includes(id));
    if (unknownLenses.length) {
      return errorResult(`Unknown lens ID(s): ${unknownLenses.join(', ')}. Valid lens IDs: ${LENS_IDS.join(', ')}.`);
    }
    if (lensIds.length === 1) {
      return errorResult('Pick at least 2 lenses to collide, or leave `lensIds` empty for the default contrast.');
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/crucible', {
      dilemma,
      lensIds,
      persist: save,
      visibility: 'private',
    });
    if (!res.ok) return hostedError(res, 'Crucible');
    return okResult(withFull(compactCrucible(res.data, env), res.data, detail));
  }

  if (name === 'dogmaticon_persona_chat') {
    const personaId = String(args?.personaId || '').trim();
    const message = String(args?.message || '').trim();
    if (!personaId || !message) {
      return errorResult('Both `personaId` and `message` are required.');
    }
    const persona = resolvePersonaKernel(personaId);
    if (!persona) return unknownPersonaResult(personaId);
    const history = Array.isArray(args?.history) ? args.history : [];
    const messages = [...history, { role: 'user', content: message }];
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/persona/chat', {
      personaId: persona.id,
      userBrief: String(args?.userBrief || '').trim(),
      messages,
    });
    if (!res.ok) return hostedError(res, 'Persona chat');
    const personaName = res.data.persona?.name || persona.name;
    const remaining = Number.isFinite(res.data.remaining) ? res.data.remaining : null;
    const payload = {
      persona: { id: res.data.persona?.id || persona.id, name: personaName },
      reply: res.data.reply,
      ...(persona.id !== personaId ? { matchedFrom: personaId } : {}),
      quota: withReset({ mode: 'persona-chat', remaining }),
    };
    const turnsLeft = remaining === null ? '' : ` (${remaining} free persona turns left today)`;
    return okResult(payload, `${personaName}: ${res.data.reply}${turnsLeft}`);
  }

  return null;
}

async function handleJsonRpcMessage(app, env, reqHeaders, msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return jsonRpcError(msg?.id ?? null, -32600, 'Invalid Request');
  }

  const isNotification = msg.id === undefined;
  const { id, method, params = {} } = msg;

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return null;
  }

  if (method === 'initialize') {
    const requested = String(params?.protocolVersion || '');
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : DEFAULT_PROTOCOL_VERSION;
    return jsonRpcResult(id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
      instructions: SERVER_INSTRUCTIONS,
    });
  }

  if (method === 'ping') {
    return isNotification ? null : jsonRpcResult(id, {});
  }

  if (method === 'tools/list') {
    return jsonRpcResult(id, { tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = String(params?.name || '').trim();
    const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    const toolResult = await handleToolCall(app, env, reqHeaders, toolName, toolArgs);
    if (!toolResult) {
      return jsonRpcError(id, -32602, `Unknown tool: ${toolName}`);
    }
    return jsonRpcResult(id, toolResult);
  }

  if (method === 'prompts/list') {
    return jsonRpcResult(id, { prompts: MCP_PROMPTS });
  }

  if (method === 'prompts/get') {
    const promptName = String(params?.name || '').trim();
    const promptArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

    if (promptName === 'embody_persona') {
      const personaId = String(promptArgs?.personaId || '').trim();
      const persona = resolvePersonaKernel(personaId);
      if (!persona) {
        return jsonRpcError(id, -32602, `Unknown personaId: ${personaId}`);
      }
      const systemPrompt = buildPersonaSystemPrompt(persona, String(promptArgs?.userBrief || '').trim());
      return jsonRpcResult(id, {
        description: `Benchmark-1 intact character kernel for ${persona.name} (${persona.era}).`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `${systemPrompt}\n\nOpening line to start the conversation: "${persona.opener}"`,
            },
          },
        ],
      });
    }

    if (promptName === 'compile_belief_ir') {
      const text = String(promptArgs?.text || '').trim();
      if (!text) {
        return jsonRpcError(id, -32602, 'Argument `text` is required for compile_belief_ir.');
      }
      const author = String(promptArgs?.author || '').trim();
      const valueKeys = CANONICAL_VALUES.map((v) => v.key).join(', ');
      const opIds = OPERATOR_TAXONOMY.map((o) => o.id).join(', ');
      const instructions = [
        `Compile the passage below into Dogmaticon Belief IR JSON using your own reasoning, then call \`dogmaticon_verify_and_score\` with \`{ sourceText, draftIr }\` to deterministically verify exact spans and score it against ${MCP_COUNTS.worldviews} worldviews ($0 API cost).`,
        '',
        'Rules:',
        '- Separate explicit stated axioms (`provenance: "explicit_in_text"`, exact verbatim substring in `quote`) from unstated assumptions (`provenance: "reconstructed_assumption"`, `quote: null`).',
        `- Canonical value keys (polarity "promote" | "subordinate", weight 0.2..1.0): ${valueKeys}`,
        `- Cognitive operator IDs (up to 4 distinct moves, quote shortest verbatim span): ${opIds}`,
        '- JSON shape: { title, summary, verdict, axioms: [{ id: "a1", claim, provenance: "explicit_in_text"|"reconstructed_assumption", quote }], values: [{ key, polarity: "promote"|"subordinate", weight, quote }], operators: [{ op, target, effect, quote }], constraints: [string] }',
        '',
        author ? `Author: ${author}` : null,
        `Passage:\n"""\n${text}\n"""`,
      ]
        .filter((line) => line !== null)
        .join('\n');

      return jsonRpcResult(id, {
        description: 'Dogmaticon Belief IR compiler prompt (agent-native $0 mode).',
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: instructions },
          },
        ],
      });
    }

    return jsonRpcError(id, -32602, `Unknown prompt: ${promptName}`);
  }

  if (method === 'resources/list') {
    return jsonRpcResult(id, { resources: MCP_RESOURCES });
  }

  if (method === 'resources/read') {
    const uri = String(params?.uri || '').trim();
    if (uri === 'dogmaticon://presets') {
      return jsonRpcResult(id, {
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(fullPresets()) }],
      });
    }
    if (uri === 'dogmaticon://gallery') {
      const res = await dispatchInternal(app, env, reqHeaders, 'GET', '/api/gallery');
      return jsonRpcResult(id, {
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(res.data, null, 2) }],
      });
    }
    return jsonRpcError(id, -32602, `Unknown resource URI: ${uri}`);
  }

  if (isNotification) return null;
  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}

export function buildLlmsTxt() {
  return [
    '# Dogmaticon',
    '',
    `> Open-source belief compiler & worldview analyzer: separate stated premises from unstated assumptions, swap perspectives across ${MCP_COUNTS.worldviews} worldviews, collide dilemmas, and converse with ${MCP_COUNTS.personas} historical and contemporary thinkers.`,
    '',
    '## Remote MCP Server (Streamable HTTP)',
    '- Endpoint: `https://dogmaticon.org/mcp`',
    '- Transport: Stateless Streamable HTTP (JSON-RPC 2.0 `POST /mcp`)',
    `- Protocol versions: ${SUPPORTED_PROTOCOL_VERSIONS.map((v) => `\`${v}\``).join(', ')}`,
    '- Tools ($0 Agent-Native — uses your own LLM tokens, no rate limit):',
    `  - \`dogmaticon_get_persona_kernel\` — Get Benchmark-1 intact character kernel + system prompt for any of ${MCP_COUNTS.personas} thinkers`,
    `  - \`dogmaticon_verify_and_score\` — Deterministically verify exact quote spans and score agent-generated Belief IR JSON against ${MCP_COUNTS.worldviews} worldviews`,
    `  - \`dogmaticon_presets\` — Short index of the ${COUNT_PHRASE}; pass \`section\` for full entries`,
    '- Prompts ($0 Agent-Native):',
    '  - `compile_belief_ir` — Extraction instructions for your own LLM (pair with `dogmaticon_verify_and_score`)',
    '  - `embody_persona` — Benchmark-1 intact kernel prompt for any thinker',
    '- Tools (Hosted — runs on Dogmaticon APIs with anonymous daily cap or BYOK):',
    '  - `dogmaticon_analyze` — Compile any quote, argument, policy, or URL into Belief IR',
    '  - `dogmaticon_transform` — Perspective-swap a passage through a target worldview',
    '  - `dogmaticon_crucible` — Collide a dilemma across multiple philosophical lenses',
    `  - \`dogmaticon_persona_chat\` — Hosted chat with any of ${MCP_COUNTS.personas} thinkers`,
    '- Hosted tools store nothing unless called with `save: true`, return compact results unless called with `detail: "full"`, and report the remaining daily quota.',
    '- Resources:',
    '  - `dogmaticon://presets`',
    '  - `dogmaticon://gallery`',
    '',
    '## REST API',
    '- `GET  https://dogmaticon.org/api/health`',
    '- `GET  https://dogmaticon.org/api/presets`',
    '- `GET  https://dogmaticon.org/api/gallery`',
    '- `GET  https://dogmaticon.org/api/export.jsonl`',
    '- `POST https://dogmaticon.org/api/chat`',
    '- `POST https://dogmaticon.org/api/swap`',
    '- `POST https://dogmaticon.org/api/xray`',
    '- `POST https://dogmaticon.org/api/crucible`',
    '- `POST https://dogmaticon.org/api/persona/chat`',
    '',
    '## Authentication & BYOK',
    '- Free anonymous tier works out of the box with no API key (daily IP limit).',
    '- For higher volume or agent pipelines, pass `X-Dogmaticon-Api-Key` (plus optional `X-Dogmaticon-Base-Url` and `X-Dogmaticon-Model`) on `/mcp` or `/api/*` requests.',
    '',
  ].join('\n');
}

export function registerMcpRoutes(app) {
  app.options('/mcp', (c) => new Response(null, { status: 204, headers: MCP_CORS_HEADERS }));

  app.get('/mcp', (c) =>
    new Response(
      JSON.stringify({
        name: SERVER_INFO.name,
        version: SERVER_INFO.version,
        transport: 'streamable-http',
        endpoint: 'https://dogmaticon.org/mcp',
        message: 'Send JSON-RPC 2.0 requests via POST /mcp.',
      }),
      {
        status: 405,
        headers: {
          ...MCP_CORS_HEADERS,
          'Content-Type': 'application/json',
          Allow: 'POST, OPTIONS, DELETE',
        },
      },
    ));

  app.delete('/mcp', () =>
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...MCP_CORS_HEADERS, 'Content-Type': 'application/json' },
    }));

  app.post('/mcp', async (c) => {
    let payload;
    try {
      payload = await c.req.json();
    } catch {
      return new Response(
        JSON.stringify(jsonRpcError(null, -32700, 'Parse error: invalid JSON')),
        {
          status: 400,
          headers: { ...MCP_CORS_HEADERS, 'Content-Type': 'application/json' },
        },
      );
    }

    if (Array.isArray(payload)) {
      if (payload.length === 0) {
        return new Response(
          JSON.stringify(jsonRpcError(null, -32600, 'Invalid Request: empty batch')),
          {
            status: 400,
            headers: { ...MCP_CORS_HEADERS, 'Content-Type': 'application/json' },
          },
        );
      }
      const results = [];
      for (const item of payload) {
        const res = await handleJsonRpcMessage(app, c.env, c.req.raw.headers, item);
        if (res !== null) results.push(res);
      }
      if (results.length === 0) {
        return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
      }
      return new Response(JSON.stringify(results), {
        status: 200,
        headers: { ...MCP_CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const response = await handleJsonRpcMessage(app, c.env, c.req.raw.headers, payload);
    if (response === null) {
      return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
    }
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { ...MCP_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  });

  app.get('/llms.txt', () =>
    new Response(buildLlmsTxt(), {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Access-Control-Allow-Origin': '*',
      },
    }));
}
