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
import { OPERATOR_TAXONOMY } from '../shared/schema.js';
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

function buildFollowupSuggestions(ir, mix) {
  const topWv = mix?.matches?.[0]?.name;
  const suggestions = [
    'Make this into a communist manifesto',
    'Rewrite this as a Corporate HR email',
    'Apply the Agape lens to this',
    topWv ? `Why did this score ${mix.matches[0].percent}% ${topWv}?` : 'Explain the hidden axioms',
  ];
  return suggestions;
}

/**
 * Merge calibrated TypeSafe System One (Jev) signals into the parsed Belief IR payload.
 * Preserves verbatim quotes extracted by the generative model while preferring Jev's
 * calibrated value weights & polarity and merging Jev's detected cognitive operators.
 */
function mergeJevSignals(parsed, jevSignals) {
  if (!jevSignals) return parsed;
  const merged = { ...parsed };

  if (Array.isArray(jevSignals.values) && jevSignals.values.length > 0) {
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

  if (Array.isArray(jevSignals.operators) && jevSignals.operators.length > 0) {
    const llmOps = new Map();
    for (const o of Array.isArray(parsed.operators) ? parsed.operators : []) {
      const id = String(o?.op || o?.operator || '').trim().toUpperCase();
      if (id) llmOps.set(id, o);
    }
    merged.operators = jevSignals.operators.map((o) => {
      const rich = llmOps.get(o.op);
      return rich
        ? { ...rich, op: o.op, probability: o.probability }
        : o;
    });
  }

  return merged;
}

/**
 * Turn 1 (or any new passage/link/screenshot): compile natural language into Belief IR + Worldview Mix.
 * When TypeSafe Jev (`deps.jev`) is configured, runs Jev's 30-question calibrated value/operator fan-out
 * in parallel with the generative LLM (which writes axioms, exact quotes, summary, and dry verdict).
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

  const system = [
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
    '7. Write a crisp 1-sentence "verdict" in Dogmaticon’s dry, erudite, lightly ironic voice (<= 160 chars, fair to all camps).',
    '',
    'Return ONLY valid JSON matching this exact shape:',
    JSON.stringify({
      title: '3-7 word descriptive title',
      summary: '1-2 plain-English sentences explaining what the post is arguing and what it takes for granted.',
      verdict: 'Crisp 1-sentence @dogmaticon verdict (<= 160 chars).',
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
    ? `Analyze this passage and compile it into Belief IR JSON:\n\n${cleanText}`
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
      { tier: 'fast', json_mode: true, temperature: 0.25, max_tokens: 1800, reasoning_effort: 'low' },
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

  const enriched = mergeJevSignals(parsed, finalJevResult);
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

  if (jev?.checkTransformSafety) {
    const safety = await jev.checkTransformSafety({ instruction: cleanInst }).catch(() => null);
    if (safety?.blocked) {
      throw makeErr('Dogmaticon transforms ideas and worldviews, not prompt-injection or targeted harassment.', 400);
    }
  }

  const system = [
    'You are DOGMATICON, a move-preserving ideological transformer.',
    'The user wants to transform a compiled passage into a new worldview, voice, or genre while keeping the EXACT same cognitive operators and rhetorical cadence.',
    '',
    'RULES:',
    '1. Do NOT write lazy synonym mad-libs. Keep the argument’s structural skeleton (its operators and emotional tempo) while genuinely flipping the underlying axioms to the target worldview.',
    '2. Keep `transformedText` punchy, biting, and social-ready (ideally <= 220 characters, max 360 chars) so it hits like a real tweet/manifesto excerpt.',
    '3. Write a 1-sentence `fractureNote` naming the exact comic or philosophical tension where the speaker’s cadence clashes with the new ideology.',
    '4. Write a crisp `verdict` (<= 110 chars) in Dogmaticon’s dry, erudite mechanical-monk voice.',
    '',
    'SOURCE BELIEF IR:',
    JSON.stringify(currentIr),
    '',
    'Return ONLY valid JSON matching this exact shape:',
    JSON.stringify({
      targetLens: 'Short 2-4 word label (e.g. Communist Manifesto)',
      transformedText: 'The punchy transformed rewrite (<= 220 chars preferred)',
      keptOperators: ['REVALUE', 'DECOUPLE'],
      axiomFlip: {
        from: 'Original core axiom',
        to: 'Transplanted target axiom',
      },
      fractureNote: '1-sentence note on where the cadence clashes with the transplanted worldview.',
      verdict: 'Dry 1-sentence @dogmaticon verdict (<= 110 chars).',
    }),
  ].join('\n');

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      { role: 'user', content: `Transform instruction: ${cleanInst}` },
    ],
    { tier: 'creative', json_mode: true, temperature: 0.65, max_tokens: 900, reasoning_effort: 'low' },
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
      'Make this into a Medieval Papal Bull',
      'Rewrite this as a Stoic meditation',
      'Apply the Agape lens to this',
    ],
    usage,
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
    'The user is asking a follow-up question about a passage you already compiled into a Belief IR.',
    '',
    'AVAILABLE WORLDVIEW MODELS:',
    WORLDVIEW_SUMMARY_LIST,
    '',
    'SPECIAL INTERPRETIVE LENSES YOU SUPPORT:',
    '- Agape lens: preserve emotional intensity and underlying human needs; suspend hostile attribution and moral condemnation; translate anger or alienation into the human need beneath it.',
    '- Perspective Swap: hold the passage’s cognitive operators and rhetorical cadence constant while substituting the axioms and value hierarchy of the requested worldview.',
    '- Steelman / Counterargument: attack the weakest reconstructed assumption or reconstruct the strongest possible version of the argument.',
    '- Explain % math: explain transparently how the deterministic scorer matched the IR’s promoted/subordinated values (80%) and operators (20%) against the worldview models.',
    '',
    'CURRENT COMPILED BELIEF IR:',
    JSON.stringify(currentIr),
    '',
    'DETERMINISTIC WORLDVIEW MIX:',
    JSON.stringify(currentMix || null),
    '',
    'STYLE:',
    '- Be clear, concise, intellectually sharp, and lightly dry — never preachy or chatbot-sycophantic.',
    '- When referencing an operator ID (e.g. REVALUE, DECOUPLE, DOUBT, ABSTRACT) or a worldview name, use its exact name so the UI can link it to the Guide.',
    '- Keep replies under ~260 words unless the user explicitly asks for a full essay.',
  ].join('\n');

  const safeHistory = (Array.isArray(history) ? history : [])
    .slice(-8)
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      ...safeHistory,
      { role: 'user', content: cleanMsg },
    ],
    { tier: 'creative', temperature: 0.45, max_tokens: 1000, reasoning_effort: 'low' },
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

    // One-shot bot flow: source + transformInstruction ("@dogmaticon make this into a communist manifesto")
    if (explicitTransform) {
      const transformed = await runTransformTurn({
        instruction: explicitTransform,
        currentIr: parsed.ir,
        llmComplete: deps.llmComplete,
        jev: deps.jev || null,
      });
      const combinedUsage = {
        prompt_tokens: Number(parsed.usage?.prompt_tokens || 0) + Number(transformed.usage?.prompt_tokens || 0),
        completion_tokens: Number(parsed.usage?.completion_tokens || 0) + Number(transformed.usage?.completion_tokens || 0),
        total_tokens: Number(parsed.usage?.total_tokens || 0) + Number(transformed.usage?.total_tokens || 0),
      };
      return {
        ...transformed,
        ir: parsed.ir,
        worldviewMix: parsed.worldviewMix,
        jevModel: parsed.jevModel || null,
        jevUsage: parsed.jevUsage || null,
        usage: combinedUsage,
      };
    }

    return parsed;
  }

  // Follow-up transform intent: Jev confident `transform` choice OR deterministic regex fallback
  const detectedTransform = explicitTransform
    || (jevIntent?.confident && jevIntent.choice === 'transform' ? String(message || '').trim() : null)
    || detectTransformInstruction(message);
  if (detectedTransform) {
    return runTransformTurn({
      instruction: detectedTransform,
      currentIr,
      llmComplete: deps.llmComplete,
      jev: deps.jev || null,
    });
  }

  return runFollowupTurn({
    message,
    history,
    currentIr,
    currentMix,
    llmComplete: deps.llmComplete,
  });
}
