/**
 * Dogmaticon Conversational Belief Compiler (`POST /api/chat`).
 *
 * Two modes in one seamless thread:
 *  1. `parse`: Accepts raw text, a URL, or a screenshot -> extracts Belief IR v1
 *     (verified quote spans, canonical values, cognitive operators, constraints)
 *     -> deterministically computes the Worldview Mix ("This post is: 55% X · 30% Y · 15% Z").
 *  2. `followup`: Answers follow-up questions or runs transformations (Swap, Agape,
 *     Steelman, Socratic, Collide, Explain %) grounded directly in the thread's Belief IR.
 */
import { OPERATOR_TAXONOMY, normalizeOpId, verifyQuoteSpan } from '../shared/schema.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../shared/worldviews.js';
import {
  formatCompactBreakdown,
  formatTransformReply,
  normalizeBeliefIr,
  normalizeTransformResult,
  scoreWorldviewMix,
} from '../shared/beliefIr.js';
import { extractUrlText } from './swap.js';

const MAX_INPUT_CHARS = 5000;

const VALUE_PROMPT_LIST = CANONICAL_VALUES
  .map((v) => `- ${v.key}: ${v.desc}`)
  .join('\n');

const OPERATOR_PROMPT_LIST = OPERATOR_TAXONOMY
  .map((op) => `- ${op.id} (${op.family}): ${op.shortDesc}`)
  .join('\n');

const LEAN_OPERATOR_PROMPT_LIST = OPERATOR_TAXONOMY
  .map(({ id, shortDesc }) => `${id}: ${id === 'DEPENDENCY_TRACE'
    ? 'Shows what a conclusion depends on: a stated or implied cause or prerequisite.'
    : shortDesc}`)
  .join('\n');

const WORLDVIEW_SUMMARY_LIST = WORLDVIEWS
  .map((w) => `- ${w.name} (${w.id}): ${w.tagline}`)
  .join('\n');

function makeErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseJsonObject(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function detectStandaloneUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return '';
}

/**
 * Detect whether a user message (in chat or a `@dogmaticon <cmd>` mention) is a TRANSFORM request,
 * e.g. "make this into a communist manifesto", "rewrite as a medieval pope", "turn this into HR speak".
 */
export function detectTransformInstruction(raw) {
  const text = String(raw || '').trim().replace(/^@dogmaticon\b[:,]?\s*/i, '').trim();
  if (!text) return null;
  const patterns = [
    /^(?:make|turn|convert|transform)\s+(?:this|it)?\s*(?:into|to)\s+(.+)$/i,
    /^(?:rewrite|reframe|translate|remix|cast)\s+(?:this|it)?\s*(?:as|into|from|in(?:\s+the\s+voice\s+of)?)\s+(.+)$/i,
    /^(?:swap|flip)\s+(?:this|it)?\s*(?:to|into)\s+(.+)$/i,
    /^transform\s*[:\-]?\s+(.+)$/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1] && m[1].trim().length >= 2) {
      return text;
    }
  }
  return null;
}

export function detectDebateInstruction(raw) {
  const text = String(raw || '').trim().replace(/^@dogmaticon\b[:,]?\s*/i, '').trim();
  if (!text) return null;
  const m = text.match(/^(debate|refute|support)(?:\s+(?:this|it))?(?:\s+as\s+(.+))?$/i);
  if (!m) return null;
  const stance = m[1].toLowerCase();
  const persona = String(m[2] || '').trim().replace(/[.!?]+$/, '').trim();
  return {
    stance,
    persona,
    raw: text,
  };
}

function pickOpposingWorldview(currentIr, currentMix) {
  const vals = Array.isArray(currentIr?.values) ? currentIr.values : [];
  if (vals.length === 0) {
    return WORLDVIEWS.find((w) => w.id === 'cynicism') || WORLDVIEWS[0];
  }
  const topIds = new Set((currentMix?.matches || []).slice(0, 2).map((m) => m.id));
  let best = null;
  let lowestScore = Infinity;
  for (const wv of WORLDVIEWS) {
    if (topIds.has(wv.id)) continue;
    let dot = 0;
    for (const v of vals) {
      const sign = v.polarity === 'subordinate' ? -1 : 1;
      const w = Number(v.weight || 0.7) * sign;
      dot += w * Number(wv.values?.[v.key] || 0);
    }
    if (dot < lowestScore) {
      lowestScore = dot;
      best = wv;
    }
  }
  return best || WORLDVIEWS.find((w) => w.id === 'cynicism') || WORLDVIEWS[0];
}

function buildFollowupSuggestions(ir, mix) {
  const topWv = mix?.matches?.[0]?.name;
  const opposing = pickOpposingWorldview(ir, mix);
  const suggestions = [
    `Debate as ${opposing?.shortName || 'Diogenes'}`,
    'Refute this',
    'Support this',
    'Make this into a communist manifesto',
    topWv ? `Why did this score ${mix.matches[0].percent}% ${topWv}?` : 'Explain the hidden axioms',
  ];
  return suggestions;
}

/**
 * Merge calibrated TypeSafe System One (Jev) signals into the parsed Belief IR payload.
 * Keep Jev's calibrated signals. Muse can ground a Jev operator or supply a missed
 * operator when it provides a passage-specific explanation and a verified excerpt.
 */
function mergeJevSignals(parsed, jevSignals, sourceText) {
  const merged = { ...parsed };

  if (Array.isArray(jevSignals?.values) && jevSignals.values.length > 0) {
    const llmQuotes = new Map();
    for (const v of Array.isArray(parsed.values) ? parsed.values : []) {
      const k = String(v?.key || '').trim().toLowerCase();
      if (k && v?.quote) llmQuotes.set(k, v.quote);
    }
    merged.values = jevSignals.values.map((v) => ({
      ...v,
      quote: llmQuotes.get(v.key) || v.quote || null,
    }));
  }

  const groundedOperators = new Map();
  for (const candidate of Array.isArray(parsed.operators) ? parsed.operators : []) {
    const op = normalizeOpId(candidate?.op || candidate?.operator);
    const target = typeof candidate?.target === 'string' ? candidate.target.trim() : '';
    const effect = typeof candidate?.effect === 'string' ? candidate.effect.trim() : '';
    const quote = typeof candidate?.quote === 'string' ? candidate.quote.trim() : '';
    if (!op || !target || !effect || groundedOperators.has(op)) continue;
    if (!quote || quote.length > 260 || !verifyQuoteSpan(sourceText, quote).exact) continue;
    groundedOperators.set(op, { op, target, effect, quote });
  }

  const calibratedOperators = jevSignals?.operators || [];
  const calibratedIds = new Set(calibratedOperators.map(({ op }) => op));
  merged.operators = [
    ...calibratedOperators.map((operator) => groundedOperators.get(operator.op) || operator),
    ...[...groundedOperators.values()].filter(({ op }) => !calibratedIds.has(op)),
  ];

  return merged;
}

function mergeJevUsage(...usages) {
  let inputTokens = 0;
  let outputTokens = 0;
  let calls = 0;
  for (const u of usages) {
    if (!u) continue;
    inputTokens += Number(u.input_tokens ?? u.prompt_tokens ?? 0) || 0;
    outputTokens += Number(u.output_tokens ?? u.completion_tokens ?? 0) || 0;
    calls += Number(u.calls || 1);
  }
  if (calls === 0) return null;
  return {
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_tokens: inputTokens + outputTokens,
    calls,
  };
}

function mergeLlmUsage(a, b) {
  const pa = Number(a?.prompt_tokens || 0);
  const pb = Number(b?.prompt_tokens || 0);
  const ca = Number(a?.completion_tokens || 0);
  const cb = Number(b?.completion_tokens || 0);
  const ra = Number(a?.completion_tokens_details?.reasoning_tokens || 0);
  const rb = Number(b?.completion_tokens_details?.reasoning_tokens || 0);
  const caa = Number(a?.prompt_tokens_details?.cached_tokens || 0);
  const cab = Number(b?.prompt_tokens_details?.cached_tokens || 0);
  return {
    prompt_tokens: pa + pb,
    completion_tokens: ca + cb,
    total_tokens: pa + pb + ca + cb,
    completion_tokens_details: { reasoning_tokens: ra + rb },
    prompt_tokens_details: { cached_tokens: caa + cab },
  };
}

function summarizeIrForPrompt(ir, mix = null) {
  if (!ir || typeof ir !== 'object') return '{}';
  const compact = {
    title: ir.title || null,
    sourceText: String(ir.source?.text || '').slice(0, 1200) || null,
    axioms: (Array.isArray(ir.axioms) ? ir.axioms : []).slice(0, 6).map((a) => ({
      claim: a.claim,
      provenance: a.provenance,
    })),
    values: (Array.isArray(ir.values) ? ir.values : []).slice(0, 6).map((v) => `${v.key}:${v.polarity}(${v.weight})`),
    operators: (Array.isArray(ir.operators) ? ir.operators : []).slice(0, 4).map((o) => o.op || o.operator),
    constraints: (Array.isArray(ir.constraints) ? ir.constraints : []).slice(0, 3),
  };
  if (mix?.matches?.length) {
    compact.topWorldviews = mix.matches.slice(0, 3).map((m) => `${m.percent}% ${m.name}`);
  }
  return JSON.stringify(compact);
}

/**
 * Turn 1 (or any new passage/link/screenshot): compile natural language into Belief IR + Worldview Mix.
 * With Jev configured, run the calibrated signal fan-out alongside the Muse extraction.
 * Muse supplies premises and passage-specific operator descriptions with source excerpts.
 */
async function runParseTurn({ text, url, imageDataUrl, llmComplete, jev = null, fetchImpl }) {
  let cleanText = String(text || '').trim();
  let resolvedUrl = String(url || '').trim();
  let resolvedAuthor = null;

  if (!resolvedUrl) {
    const detected = detectStandaloneUrl(cleanText);
    if (detected) {
      resolvedUrl = detected;
      cleanText = '';
    }
  }

  if (resolvedUrl && cleanText.length < 15) {
    const extracted = await extractUrlText(resolvedUrl, { fetch: fetchImpl });
    cleanText = extracted.text;
    resolvedAuthor = extracted.author || null;
  }

  const cleanImage = String(imageDataUrl || '').startsWith('data:image/')
    ? String(imageDataUrl)
    : '';

  if (cleanText.length < 10 && !cleanImage) {
    throw makeErr('Paste a post, drop a screenshot, or share a public link (at least 10 characters).', 400);
  }
  if (cleanText.length > MAX_INPUT_CHARS) {
    throw makeErr(`Input is too long (${cleanText.length} chars; max ${MAX_INPUT_CHARS}).`, 400);
  }

  // Jev handles value selection, so the lean prompt only needs the operator taxonomy.
  const useLeanJevPrompt = Boolean(jev);

  const system = useLeanJevPrompt
    ? [
        'You are DOGMATICON, a belief compiler. Return only JSON in the shape below.',
        'Separate stated premises from unstated assumptions (include at least one reconstructed_assumption for terse maxims or bare assertions). Use exact source substrings for quotes, null for reconstructed assumptions. Transcribe image-only input into extractedText, otherwise use null.',
        'Return up to 4 distinct operators performed by the passage, [] for bare assertions or reports. For each, name its target and effect briefly and quote the shortest source excerpt showing the move. For DEPENDENCY_TRACE, cite the reason and conclusion together when possible.',
        LEAN_OPERATOR_PROMPT_LIST,
        JSON.stringify({
          title: '3-7 words',
          summary: '1-2 plain-English sentences on claim and assumptions',
          verdict: 'Dry, erudite, fair sentence, at most 160 characters, no handle prefix',
          extractedText: null,
          axioms: [{
            id: 'a1',
            claim: 'Premise',
            provenance: 'explicit_in_text | reconstructed_assumption',
            quote: 'Exact excerpt or null',
          }],
          operators: [{ op: 'Operator ID', target: 'What it acts on', effect: 'What changes', quote: 'Exact excerpt' }],
          constraints: ['1-3 constraints, e.g. reject(waiting_for_permission)'],
        }),
      ].join('\n')
    : [
        'You are DOGMATICON, a belief compiler that parses natural-language posts, essays, quotes, or screenshots into a structured Belief IR (Intermediate Representation).',
        '',
        'RULES:',
        '1. Extract the underlying AXIOMS. Strictly distinguish premises stated in the text ("explicit_in_text") from unspoken background assumptions ("reconstructed_assumption").',
        '2. Every "quote" field MUST be an EXACT verbatim substring from the source text (or null if reconstructed or from an image). NEVER paraphrase inside "quote".',
        '3. Extract 3 to 6 canonical VALUES strictly from this vocabulary (use exact lowercase keys):',
        VALUE_PROMPT_LIST,
        '   For each value, set polarity to "promote" (elevated/prized) or "subordinate" (dismissed/devalued/attacked), and weight from 0.2 to 1.0.',
        '4. Extract 1 to 4 cognitive OPERATORS actually performed by the passage, strictly from this 12-operator taxonomy:',
        OPERATOR_PROMPT_LIST,
        '5. Extract 1 to 3 CONSTRAINTS (what the speaker rules out as unacceptable, e.g. "reject(waiting_for_permission)").',
        '6. NEVER invent worldview percentages yourself — the deterministic scorer computes them from your values and operators.',
        '7. Write a crisp 1-sentence "verdict" in Dogmaticon’s dry, erudite, lightly ironic voice (<= 160 chars, fair to all camps, no "@dogmaticon:" prefix).',
        '',
        'Return ONLY valid JSON matching this exact shape:',
        JSON.stringify({
          title: '3-7 word descriptive title',
          summary: '1-2 plain-English sentences explaining what the post is arguing and what it takes for granted.',
          verdict: 'Crisp 1-sentence verdict (<= 160 chars).',
          extractedText: 'If an image was provided without text, transcribe the core visible text here; otherwise null.',
          axioms: [
            {
              id: 'a1',
              claim: 'Underlying premise or unspoken assumption',
              provenance: 'explicit_in_text | reconstructed_assumption',
              quote: 'Exact verbatim substring or null',
            },
          ],
          values: [
            {
              key: 'agency',
              polarity: 'promote | subordinate',
              weight: 0.9,
              quote: 'Exact verbatim substring or null',
            },
          ],
          operators: [
            {
              op: 'REVALUE',
              target: 'Specific concept or value acted upon',
              effect: 'Short state change description',
              quote: 'Exact verbatim substring or null',
            },
          ],
          constraints: ['reject(example_constraint)'],
        }),
      ].join('\n');

  const userPrompt = cleanText
    ? `Compile into Belief IR JSON:\n\n${cleanText}`
    : 'Read the attached screenshot, transcribe its core claim into "extractedText", and compile it into Belief IR JSON.';

  const userContent = cleanImage
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: cleanImage } },
      ]
    : userPrompt;

  const [llmResult, jevResult] = await Promise.all([
    llmComplete(
      [
        { role: 'system', content: system },
        { role: 'user', content: userContent },
      ],
      {
        tier: 'fast',
        json_mode: true,
        temperature: 0.25,
        max_tokens: useLeanJevPrompt ? 1300 : 1600,
        reasoning_effort: 'minimal',
      },
    ),
    jev && cleanText
      ? jev.scorePassageSignals({ text: cleanText }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const { response, usage, model } = llmResult;
  const parsed = parseJsonObject(response);
  if (!parsed) {
    throw makeErr('Belief parser returned malformed JSON. Please retry.', 502);
  }

  // If this was an image-only screenshot and Muse transcribed text, let Jev score the extracted text too
  let finalJevResult = jevResult;
  const effectiveSourceText = cleanText || String(parsed.extractedText || '').trim();
  if (!finalJevResult && jev && effectiveSourceText.length >= 10) {
    finalJevResult = await jev.scorePassageSignals({ text: effectiveSourceText }).catch(() => null);
  }

  const enriched = useLeanJevPrompt
    ? mergeJevSignals(parsed, finalJevResult, effectiveSourceText)
    : parsed;
  const ir = normalizeBeliefIr(
    {
      ...enriched,
      source: {
        text: effectiveSourceText,
        author: resolvedAuthor,
        url: resolvedUrl || null,
        hadImage: Boolean(cleanImage),
      },
    },
    effectiveSourceText,
  );
  const worldviewMix = scoreWorldviewMix(ir);
  if (finalJevResult?.model) {
    worldviewMix.signalEngine = finalJevResult.model;
  }
  if (finalJevResult?.isIronic) {
    worldviewMix.ironyFlag = true;
    worldviewMix.ironyProb = finalJevResult.ironyProb;
  }
  const compactReply = formatCompactBreakdown(ir, worldviewMix);

  return {
    mode: 'parse',
    reply: ir.summary || ir.verdict || 'Compiled this passage into a Belief IR.',
    ir,
    worldviewMix,
    compactReply,
    suggestedFollowups: buildFollowupSuggestions(ir, worldviewMix),
    usage,
    jevUsage: finalJevResult?.usage || null,
    jevModel: finalJevResult?.model || null,
    model,
  };
}

/**
 * Structured TRANSFORM turn: holds the source passage's cognitive operators & rhetorical cadence
 * constant while transplanting its axioms into ANY requested worldview or genre
 * (e.g. "make this into a communist manifesto", "rewrite as a 14th-century papal bull").
 */
async function runTransformTurn({ instruction, currentIr, llmComplete, jev = null }) {
  const cleanInst = String(instruction || '').trim();
  if (!cleanInst) {
    throw makeErr('Specify what to transform this into (e.g. "make this into a communist manifesto").', 400);
  }

  let safetyResult = null;
  if (jev?.checkTransformSafety) {
    safetyResult = await jev.checkTransformSafety({ instruction: cleanInst }).catch(() => null);
    if (safetyResult?.blocked) {
      const err = makeErr('Dogmaticon transforms ideas and worldviews, not prompt-injection or targeted harassment.', 400);
      err.jevUsage = mergeJevUsage(safetyResult.usage);
      err.jevModel = safetyResult.model || null;
      throw err;
    }
  }

  const system = [
    'You are DOGMATICON, a move-preserving ideological transformer.',
    'Transform the compiled passage into the requested worldview, voice, or genre while keeping the EXACT same cognitive operators and rhetorical cadence.',
    'RULES:',
    '1. Keep the argument’s structural skeleton (operators & tempo) while genuinely flipping the underlying axioms to the target worldview.',
    '2. Keep `transformedText` punchy and social-ready (<= 220 chars preferred, max 360 chars).',
    '3. Write a 1-sentence `fractureNote` naming where the cadence clashes with the new ideology.',
    '4. Write a dry, erudite 1-sentence `verdict` (<= 110 chars, no "@dogmaticon:" prefix).',
    'SOURCE IR:',
    summarizeIrForPrompt(currentIr),
    'Return ONLY valid JSON:',
    JSON.stringify({
      targetLens: '2-4 word label (e.g. Communist Manifesto)',
      transformedText: 'Punchy transformed rewrite (<= 220 chars preferred)',
      keptOperators: ['REVALUE', 'DECOUPLE'],
      axiomFlip: { from: 'Original core axiom', to: 'Transplanted target axiom' },
      fractureNote: '1-sentence tension note.',
      verdict: 'Dry 1-sentence verdict (<= 110 chars).',
    }),
  ].join('\n');

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      { role: 'user', content: `Transform instruction: ${cleanInst}` },
    ],
    { tier: 'creative', json_mode: true, temperature: 0.65, max_tokens: 700, reasoning_effort: 'minimal' },
  );

  const parsed = parseJsonObject(response);
  if (!parsed) {
    throw makeErr('Transform engine returned malformed JSON. Please retry.', 502);
  }

  const transform = normalizeTransformResult(parsed, cleanInst);
  const compactReply = formatTransformReply(transform);

  return {
    mode: 'transform',
    reply: transform.transformedText || 'Transformed the passage into the requested worldview.',
    ir: null,
    worldviewMix: null,
    transform,
    compactReply,
    suggestedFollowups: [
      'Debate this',
      'Refute this',
      'Support this',
      'Rewrite this as a Stoic meditation',
    ],
    usage,
    jevUsage: mergeJevUsage(safetyResult?.usage),
    jevModel: safetyResult?.model || null,
    model,
  };
}

/**
 * Structured DEBATE / REFUTE / SUPPORT turn: engages the compiled Belief IR directly
 * in philosophical argument (either from a requested persona/worldview or from the
 * sharpest opposing/aligned dogma in WORLDVIEWS).
 */
async function runDebateTurn({ debate, currentIr, currentMix, llmComplete, jev = null }) {
  const cleanInst = String(debate?.raw || '').trim();
  const stance = debate?.stance || 'debate';

  let safetyResult = null;
  if (jev?.checkTransformSafety) {
    safetyResult = await jev.checkTransformSafety({ instruction: cleanInst }).catch(() => null);
    if (safetyResult?.blocked) {
      const err = makeErr('Dogmaticon debates ideas and worldviews, not prompt-injection or targeted harassment.', 400);
      err.jevUsage = mergeJevUsage(safetyResult.usage);
      err.jevModel = safetyResult.model || null;
      throw err;
    }
  }

  let personaLabel = debate?.persona || '';
  if (!personaLabel) {
    if (stance === 'support') {
      const top = currentMix?.matches?.[0];
      personaLabel = top ? `${top.name} (Steelman)` : 'Strongest Rational Defense';
    } else {
      const opposing = pickOpposingWorldview(currentIr, currentMix);
      personaLabel = opposing ? `${opposing.name}` : 'Diogenes the Cynic';
    }
  }

  const stanceDirectives = {
    debate: `Engage the passage in a sharp philosophical debate as ${personaLabel}. Concede one real grain of truth, then strike its load-bearing unstated premise.`,
    refute: `Refute the passage directly as ${personaLabel}. Target its weakest hidden axiom or unstated premise and dismantle it cleanly.`,
    support: `Steelman and defend the passage as ${personaLabel}. Fortify its core claim with the strongest possible reasoning from that perspective.`,
  };

  const stanceLabel = stance[0].toUpperCase() + stance.slice(1);
  const system = [
    'You are DOGMATICON, a sharp philosophical sparring partner.',
    stanceDirectives[stance] || stanceDirectives.debate,
    'RULES:',
    '1. Address the actual axioms and hidden premises in the SOURCE IR—never give generic filler.',
    '2. Keep `transformedText` punchy, witty, and social-ready (<= 240 chars preferred, max 360 chars).',
    '3. Write a 1-sentence `fractureNote` naming the exact premise where the two sides collide (or align, for support).',
    '4. Write a dry, erudite 1-sentence `verdict` (<= 110 chars, no "@dogmaticon:" prefix).',
    'SOURCE IR:',
    summarizeIrForPrompt(currentIr),
    'Return ONLY valid JSON:',
    JSON.stringify({
      targetLens: `${stanceLabel}: ${personaLabel}`.slice(0, 48),
      transformedText: 'Sharp philosophical response (<= 240 chars preferred)',
      keptOperators: ['DECOUPLE', 'REVALUE'],
      axiomFlip: { from: 'Original load-bearing premise', to: 'Counter-premise or steelmanned premise' },
      fractureNote: '1-sentence clash or alignment note.',
      verdict: 'Dry 1-sentence verdict (<= 110 chars).',
    }),
  ].join('\n');

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      { role: 'user', content: `${stanceLabel} as ${personaLabel}: ${cleanInst}` },
    ],
    { tier: 'creative', json_mode: true, temperature: 0.65, max_tokens: 700, reasoning_effort: 'minimal' },
  );

  const parsed = parseJsonObject(response);
  if (!parsed) {
    throw makeErr('Debate engine returned malformed JSON. Please retry.', 502);
  }

  const transform = normalizeTransformResult(
    {
      ...parsed,
      targetLens: parsed.targetLens || `${stanceLabel}: ${personaLabel}`.slice(0, 48),
    },
    cleanInst,
  );
  const compactReply = formatTransformReply(transform);

  return {
    mode: 'transform',
    reply: transform.transformedText || 'Philosophical response generated.',
    ir: null,
    worldviewMix: null,
    transform,
    compactReply,
    suggestedFollowups: [
      stance === 'refute' ? 'Support this' : 'Refute this',
      'Debate as Diogenes',
      'Debate as Machiavelli',
    ],
    usage,
    jevUsage: mergeJevUsage(safetyResult?.usage),
    jevModel: safetyResult?.model || null,
    model,
  };
}

/**
 * Follow-up turn: answer questions or apply interpretive lenses grounded directly in the active Belief IR.
 */
async function runFollowupTurn({ message, history = [], currentIr, currentMix, llmComplete }) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw makeErr('Type a follow-up question or paste a new passage.', 400);
  }
  if (cleanMsg.length > MAX_INPUT_CHARS) {
    throw makeErr(`Message is too long (${cleanMsg.length} chars; max ${MAX_INPUT_CHARS}).`, 400);
  }

  const system = [
    'You are DOGMATICON, an open-source belief compiler and philosophical reasoning assistant.',
    'Answer the follow-up question grounded directly in the compiled Belief IR below.',
    'LENSES: Agape (preserve human need, drop hostility); Perspective Swap (keep operators/cadence, swap axioms); Steelman/Counter (test weakest assumption); Explain % (80% values + 20% operators deterministic cosine match).',
    'COMPILED IR & MIX:',
    summarizeIrForPrompt(currentIr, currentMix),
    'STYLE: Clear, concise, intellectually sharp, lightly dry — never sycophantic. Use exact operator IDs (e.g. REVALUE, DECOUPLE) and worldview names. Keep replies under ~220 words unless asked for more.',
  ].join('\n');

  const safeHistory = (Array.isArray(history) ? history : [])
    .slice(-6)
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 900) }));

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      ...safeHistory,
      { role: 'user', content: cleanMsg },
    ],
    { tier: 'creative', temperature: 0.45, max_tokens: 700, reasoning_effort: 'minimal' },
  );

  return {
    mode: 'followup',
    reply: response,
    ir: null,
    worldviewMix: null,
    transform: null,
    compactReply: null,
    suggestedFollowups: [
      'Make this into a communist manifesto',
      'What unspoken assumption is most fragile?',
      'Collide Stoicism vs Founder / VC on this',
    ],
    usage,
    jevUsage: null,
    jevModel: null,
    model,
  };
}

export async function runDogmaticonChat(
  {
    message = '',
    url = '',
    imageDataUrl = '',
    history = [],
    currentIr = null,
    currentMix = null,
    forceParse = false,
    transformInstruction = '',
  } = {},
  deps = {},
) {
  if (typeof deps.llmComplete !== 'function') {
    throw makeErr('LLM completer is not configured.', 503);
  }

  const explicitTransform = String(transformInstruction || '').trim();
  const hasNewSourceMedia = Boolean(String(url || '').trim() || String(imageDataUrl || '').startsWith('data:image/') || detectStandaloneUrl(message));
  let shouldParse = forceParse || !currentIr || hasNewSourceMedia;

  // When an active IR exists and Jev is configured, let TypeSafe System One route intent
  // ("Judgments from Jev, decisions in code") before falling back to regex heuristics.
  let jevIntent = null;
  if (!shouldParse && !explicitTransform && deps.jev) {
    jevIntent = await deps.jev
      .classifyChatIntent({ message, activeTitle: currentIr?.title || '' })
      .catch(() => null);
    if (jevIntent?.confident && jevIntent.choice === 'new_passage') {
      shouldParse = true;
    }
  }

  if (shouldParse) {
    const parsed = await runParseTurn({
      text: message,
      url,
      imageDataUrl,
      llmComplete: deps.llmComplete,
      jev: deps.jev || null,
      fetchImpl: deps.fetch,
    });

    // One-shot bot flow: source + transformInstruction ("@dogmaticon make this into a communist manifesto" or "refute as Diogenes")
    if (explicitTransform) {
      const debateCmd = detectDebateInstruction(explicitTransform);
      const transformed = debateCmd
        ? await runDebateTurn({
            debate: debateCmd,
            currentIr: parsed.ir,
            currentMix: parsed.worldviewMix,
            llmComplete: deps.llmComplete,
            jev: deps.jev || null,
          })
        : await runTransformTurn({
            instruction: explicitTransform,
            currentIr: parsed.ir,
            llmComplete: deps.llmComplete,
            jev: deps.jev || null,
          });
      return {
        ...transformed,
        ir: parsed.ir,
        worldviewMix: parsed.worldviewMix,
        jevModel: parsed.jevModel || transformed.jevModel || jevIntent?.model || null,
        jevUsage: mergeJevUsage(jevIntent?.usage, parsed.jevUsage, transformed.jevUsage),
        usage: mergeLlmUsage(parsed.usage, transformed.usage),
      };
    }

    return {
      ...parsed,
      jevModel: parsed.jevModel || jevIntent?.model || null,
      jevUsage: mergeJevUsage(jevIntent?.usage, parsed.jevUsage),
    };
  }

  // Follow-up debate / refute / support intent (deterministic, checked before transform/followup)
  const detectedDebate = detectDebateInstruction(explicitTransform || message);
  if (detectedDebate) {
    try {
      const debated = await runDebateTurn({
        debate: detectedDebate,
        currentIr,
        currentMix,
        llmComplete: deps.llmComplete,
        jev: deps.jev || null,
      });
      return {
        ...debated,
        jevModel: debated.jevModel || jevIntent?.model || null,
        jevUsage: mergeJevUsage(jevIntent?.usage, debated.jevUsage),
      };
    } catch (err) {
      err.jevUsage = mergeJevUsage(jevIntent?.usage, err?.jevUsage);
      err.jevModel = err?.jevModel || jevIntent?.model || null;
      throw err;
    }
  }

  // Follow-up transform intent: Jev confident `transform` choice OR deterministic regex fallback
  const detectedTransform = explicitTransform
    || (jevIntent?.confident && jevIntent.choice === 'transform' ? String(message || '').trim() : null)
    || detectTransformInstruction(message);
  if (detectedTransform) {
    try {
      const transformed = await runTransformTurn({
        instruction: detectedTransform,
        currentIr,
        llmComplete: deps.llmComplete,
        jev: deps.jev || null,
      });
      return {
        ...transformed,
        jevModel: transformed.jevModel || jevIntent?.model || null,
        jevUsage: mergeJevUsage(jevIntent?.usage, transformed.jevUsage),
      };
    } catch (err) {
      err.jevUsage = mergeJevUsage(jevIntent?.usage, err?.jevUsage);
      err.jevModel = err?.jevModel || jevIntent?.model || null;
      throw err;
    }
  }

  const followup = await runFollowupTurn({
    message,
    history,
    currentIr,
    currentMix,
    llmComplete: deps.llmComplete,
  });
  return {
    ...followup,
    jevModel: jevIntent?.model || null,
    jevUsage: mergeJevUsage(jevIntent?.usage),
  };
}
