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
import { PERSONA_KERNELS, buildPersonaSystemPrompt, resolvePersonaKernel } from '../shared/personaKernels.js';
import { formatCompactBreakdown, normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';
import { OPERATOR_TAXONOMY } from '../shared/schema.js';
import { CANONICAL_VALUES } from '../shared/worldviews.js';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];
const DEFAULT_PROTOCOL_VERSION = '2025-03-26';

const SERVER_INFO = {
  name: 'dogmaticon',
  version: '1.0.0',
};

const SERVER_INSTRUCTIONS = [
  'Dogmaticon is an open-source belief compiler and worldview analyzer (https://dogmaticon.org).',
  'ZERO-COST AGENT-NATIVE MODE (preferred — uses your own LLM tokens, no rate limit):',
  '1) Use prompt `compile_belief_ir` (or draft Belief IR JSON yourself), then call `dogmaticon_verify_and_score` to deterministically verify exact quote spans and compute the 15-worldview cosine mix.',
  '2) Use `dogmaticon_get_persona_kernel` (or prompt `embody_persona`) to load any of 21 Benchmark-1 intact thinker kernels and run the conversation on your own model.',
  '3) Use `dogmaticon_presets` to list all 15 worldviews, 12 cognitive operators, and 21 personas at zero cost.',
  'HOSTED TOOLS (run on Dogmaticon APIs with daily anonymous limits, or pass X-Dogmaticon-Api-Key for BYOK):',
  '`dogmaticon_analyze`, `dogmaticon_transform`, `dogmaticon_crucible`, `dogmaticon_persona_chat`.',
].join(' ');

export const MCP_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, X-Dogmaticon-Api-Key, X-Dogmaticon-Base-Url, X-Dogmaticon-Model',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
};

const PERSONA_IDS = Object.keys(PERSONA_KERNELS);

export const MCP_TOOLS = [
  {
    name: 'dogmaticon_analyze',
    title: 'Analyze Argument (Belief IR)',
    description:
      'Compile a quote, post, policy, or URL into Dogmaticon Belief IR: stated premises, unstated assumptions, verified cognitive operators, worldview affinities, and a concise verdict.',
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'The quote, argument, policy excerpt, or claim to analyze.',
        },
        url: {
          type: 'string',
          description: 'Optional public URL to fetch and analyze if text is omitted.',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'dogmaticon_transform',
    title: 'Perspective Swap / Transform',
    description:
      'Rewrite a passage through a target worldview framework (e.g. stoicism, pragmatism, utilitarianism, existentialism, virtue-ethics, epicureanism, taoism, confucianism) to reveal which assumptions are load-bearing.',
    annotations: { readOnlyHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'The original passage or claim to transform.',
        },
        targetFramework: {
          type: 'string',
          description:
            'Target worldview or framework to rewrite into (e.g. "Stoicism", "Pragmatism", "Utilitarianism", "Kantian Deontology", "Existentialism").',
        },
        author: {
          type: 'string',
          description: 'Optional author or speaker attribution.',
        },
      },
      required: ['text', 'targetFramework'],
    },
  },
  {
    name: 'dogmaticon_crucible',
    title: 'Decision Crucible (Multi-Lens Collision)',
    description:
      'Collide a real-world moral, political, or strategic dilemma across multiple competing philosophical lenses to expose irreducible trade-offs.',
    annotations: { readOnlyHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        dilemma: {
          type: 'string',
          description: 'The dilemma or decision scenario to examine.',
        },
        lensIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of lens IDs (leave empty to use default contrasting lenses).',
        },
      },
      required: ['dilemma'],
    },
  },
  {
    name: 'dogmaticon_persona_chat',
    title: 'Chat With Thinker / Persona',
    description:
      'Have a direct, candid in-voice conversation with a historical or contemporary thinker powered by an intact character kernel (no textbook biography recitation).',
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        personaId: {
          type: 'string',
          description: `Thinker ID or name. Available IDs: ${PERSONA_IDS.join(', ')}.`,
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
  },
  {
    name: 'dogmaticon_presets',
    title: 'List Dogmaticon Presets & Personas ($0)',
    description:
      'Return the full Dogmaticon taxonomy (15 worldviews, 12 cognitive operators, target frameworks, and 21 persona IDs with suggested prompts) at zero cost and no rate limit.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'dogmaticon_get_persona_kernel',
    title: 'Get Intact Persona Kernel ($0, Agent-Native)',
    description:
      'Return a thinker’s Benchmark-1 intact character kernel and ready-to-use system prompt so YOUR OWN LLM can roleplay the thinker at zero API cost and no rate limit.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        personaId: {
          type: 'string',
          description: `Thinker ID or name (e.g. ${PERSONA_IDS.slice(0, 8).join(', ')}, etc., or any Atlas specimen/worldview ID).`,
        },
        userBrief: {
          type: 'string',
          description: 'Optional situational context about the person conversing with the thinker.',
        },
      },
      required: ['personaId'],
    },
  },
  {
    name: 'dogmaticon_verify_and_score',
    title: 'Verify & Score Agent-Generated Belief IR ($0, Deterministic)',
    description:
      'Deterministically verify exact Unicode quote spans (downgrading hallucinated quotes to reconstructed_assumption) and compute the 15-worldview cosine mix from a draft Belief IR JSON produced by YOUR OWN LLM. Zero API cost, no rate limit.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        sourceText: {
          type: 'string',
          description: 'The exact original passage being analyzed.',
        },
        draftIr: {
          type: 'object',
          description:
            'Draft Belief IR JSON from your LLM: { title, summary, verdict, axioms: [{ id, claim, provenance: "explicit_in_text"|"reconstructed_assumption", quote }], values: [{ key, polarity: "promote"|"subordinate", weight, quote }], operators: [{ op, target, effect, quote }], constraints: [string] }.',
        },
      },
      required: ['sourceText', 'draftIr'],
    },
  },
];

export const MCP_PROMPTS = [
  {
    name: 'compile_belief_ir',
    title: 'Compile Belief IR (Agent-Native $0)',
    description:
      'Returns the Dogmaticon Belief IR extraction instructions for your own LLM. Pair with `dogmaticon_verify_and_score` for deterministic span verification and 15-worldview scoring at $0 API cost.',
    arguments: [
      { name: 'text', description: 'The quote, argument, or policy passage to analyze.', required: true },
      { name: 'author', description: 'Optional speaker or author attribution.', required: false },
    ],
  },
  {
    name: 'embody_persona',
    title: 'Embody Thinker Kernel (Agent-Native $0)',
    description:
      'Returns the Benchmark-1 intact character kernel system prompt for any of Dogmaticon’s 21 thinkers so your own LLM can converse in-voice at $0 API cost.',
    arguments: [
      { name: 'personaId', description: `Thinker ID or name (e.g. thomas-jefferson, marcus-aurelius, immanuel-kant, socrates).`, required: true },
      { name: 'userBrief', description: 'Optional context about the user or tension being explored.', required: false },
    ],
  },
];

export const MCP_RESOURCES = [
  {
    uri: 'dogmaticon://presets',
    name: 'Dogmaticon Taxonomy & Personas',
    description: '15 worldviews, 12 cognitive operators, target frameworks, and 21 persona kernels.',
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

async function handleToolCall(app, env, reqHeaders, name, args = {}) {
  if (name === 'dogmaticon_get_persona_kernel') {
    const personaId = String(args?.personaId || '').trim();
    if (!personaId) {
      return { content: [{ type: 'text', text: '`personaId` is required.' }], isError: true };
    }
    const persona = resolvePersonaKernel(personaId);
    if (!persona) {
      return {
        content: [{ type: 'text', text: `Unknown persona "${personaId}". Call dogmaticon_presets to see all valid IDs.` }],
        isError: true,
      };
    }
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
    return {
      content: [{ type: 'text', text: systemPrompt }],
      structuredContent: payload,
      isError: false,
    };
  }

  if (name === 'dogmaticon_verify_and_score') {
    const sourceText = String(args?.sourceText || '').trim();
    const draftIr = args?.draftIr;
    if (!sourceText || !draftIr || typeof draftIr !== 'object') {
      return {
        content: [{ type: 'text', text: 'Both `sourceText` (string) and `draftIr` (object) are required.' }],
        isError: true,
      };
    }
    const ir = normalizeBeliefIr(draftIr, sourceText);
    const worldviewMix = scoreWorldviewMix(ir);
    const compactCard = formatCompactBreakdown(ir, worldviewMix);
    const payload = { ir, worldviewMix, compactCard };
    return {
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
      isError: false,
    };
  }

  if (name === 'dogmaticon_presets') {
    const res = await dispatchInternal(app, env, reqHeaders, 'GET', '/api/presets');
    if (!res.ok) {
      return { content: [{ type: 'text', text: res.data?.error || 'Failed to load presets.' }], isError: true };
    }
    const payload = {
      ...res.data,
      personas: Object.values(PERSONA_KERNELS).map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        era: p.era,
        suggestedPrompts: p.suggestedPrompts || [],
      })),
    };
    return {
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
      isError: false,
    };
  }

  if (name === 'dogmaticon_analyze') {
    const text = String(args?.text || '').trim();
    const url = String(args?.url || '').trim();
    if (!text && !url) {
      return { content: [{ type: 'text', text: 'Provide `text` or `url` to analyze.' }], isError: true };
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/chat', {
      message: text,
      url,
      forceParse: true,
    });
    if (!res.ok) {
      return {
        content: [{ type: 'text', text: res.data?.error || `Analysis failed (HTTP ${res.status}).` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(res.data, null, 2) }],
      structuredContent: res.data,
      isError: false,
    };
  }

  if (name === 'dogmaticon_transform') {
    const text = String(args?.text || '').trim();
    const targetFramework = String(args?.targetFramework || '').trim();
    if (!text || !targetFramework) {
      return {
        content: [{ type: 'text', text: 'Both `text` and `targetFramework` are required.' }],
        isError: true,
      };
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/swap', {
      text,
      targetFramework,
      author: String(args?.author || '').trim(),
      visibility: 'private',
    });
    if (!res.ok) {
      return {
        content: [{ type: 'text', text: res.data?.error || `Transform failed (HTTP ${res.status}).` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(res.data, null, 2) }],
      structuredContent: res.data,
      isError: false,
    };
  }

  if (name === 'dogmaticon_crucible') {
    const dilemma = String(args?.dilemma || '').trim();
    if (!dilemma) {
      return { content: [{ type: 'text', text: '`dilemma` is required.' }], isError: true };
    }
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/crucible', {
      dilemma,
      lensIds: Array.isArray(args?.lensIds) ? args.lensIds : [],
    });
    if (!res.ok) {
      return {
        content: [{ type: 'text', text: res.data?.error || `Crucible failed (HTTP ${res.status}).` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(res.data, null, 2) }],
      structuredContent: res.data,
      isError: false,
    };
  }

  if (name === 'dogmaticon_persona_chat') {
    const personaId = String(args?.personaId || '').trim();
    const message = String(args?.message || '').trim();
    if (!personaId || !message) {
      return {
        content: [{ type: 'text', text: 'Both `personaId` and `message` are required.' }],
        isError: true,
      };
    }
    const history = Array.isArray(args?.history) ? args.history : [];
    const messages = [...history, { role: 'user', content: message }];
    const res = await dispatchInternal(app, env, reqHeaders, 'POST', '/api/persona/chat', {
      personaId,
      userBrief: String(args?.userBrief || '').trim(),
      messages,
    });
    if (!res.ok) {
      return {
        content: [{ type: 'text', text: res.data?.error || `Persona chat failed (HTTP ${res.status}).` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: `${res.data.persona?.name || personaId}: ${res.data.reply}` }],
      structuredContent: res.data,
      isError: false,
    };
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
        'Compile the passage below into Dogmaticon Belief IR JSON using your own reasoning, then call `dogmaticon_verify_and_score` with `{ sourceText, draftIr }` to deterministically verify exact spans and compute the 15-worldview cosine mix ($0 API cost).',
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
      const res = await dispatchInternal(app, env, reqHeaders, 'GET', '/api/presets');
      const payload = {
        ...res.data,
        personas: Object.values(PERSONA_KERNELS).map((p) => ({
          id: p.id,
          name: p.name,
          role: p.role,
          era: p.era,
          suggestedPrompts: p.suggestedPrompts || [],
        })),
      };
      return jsonRpcResult(id, {
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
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
    '> Open-source belief compiler & worldview analyzer: separate stated premises from unstated assumptions, swap perspectives across 15 worldviews, collide dilemmas, and converse with 21 historical and contemporary thinkers.',
    '',
    '## Remote MCP Server (Streamable HTTP)',
    '- Endpoint: `https://dogmaticon.org/mcp`',
    '- Transport: Stateless Streamable HTTP (JSON-RPC 2.0 `POST /mcp`)',
    '- Protocol versions: `2025-03-26`, `2024-11-05`',
    '- Tools ($0 Agent-Native — uses your own LLM tokens, no rate limit):',
    '  - `dogmaticon_get_persona_kernel` — Get Benchmark-1 intact character kernel + system prompt for any of 21 thinkers',
    '  - `dogmaticon_verify_and_score` — Deterministically verify exact quote spans and score 15-worldview cosine mix from agent-generated Belief IR JSON',
    '  - `dogmaticon_presets` — List all 15 worldviews, 12 cognitive operators, and 21 personas',
    '- Prompts ($0 Agent-Native):',
    '  - `compile_belief_ir` — Extraction instructions for your own LLM (pair with `dogmaticon_verify_and_score`)',
    '  - `embody_persona` — Benchmark-1 intact kernel prompt for any thinker',
    '- Tools (Hosted — runs on Dogmaticon APIs with anonymous daily cap or BYOK):',
    '  - `dogmaticon_analyze` — Compile any quote, argument, policy, or URL into Belief IR',
    '  - `dogmaticon_transform` — Perspective-swap a passage through a target worldview',
    '  - `dogmaticon_crucible` — Collide a dilemma across multiple philosophical lenses',
    '  - `dogmaticon_persona_chat` — Hosted chat with any of 21 thinkers',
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
