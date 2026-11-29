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
  normalizeBeliefIr,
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

function buildFollowupSuggestions(ir, mix) {
  const topWv = mix?.matches?.[0]?.name;
  const suggestions = [
    'Apply the Agape lens to this',
    topWv ? `Why did this score ${mix.matches[0].percent}% ${topWv}?` : 'Explain the hidden axioms',
    'Rewrite this from an Epicurean worldview',
    'Give me the strongest counterargument',
  ];
  return suggestions;
}

/**
 * Turn 1 (or any new passage/link/screenshot): compile natural language into Belief IR + Worldview Mix.
 */
async function runParseTurn({ text, url, imageDataUrl, llmComplete, fetchImpl }) {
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

  const { response, usage, model } = await llmComplete(
    [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
    { json_mode: true, temperature: 0.25, max_tokens: 1800, reasoning_effort: 'low' },
  );

  const parsed = parseJsonObject(response);
  if (!parsed) {
    throw makeErr('Belief parser returned malformed JSON. Please retry.', 502);
  }

  const effectiveSourceText = cleanText || String(parsed.extractedText || '').trim();
  const ir = normalizeBeliefIr(
    {
      ...parsed,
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
  const compactReply = formatCompactBreakdown(ir, worldviewMix);

  return {
    mode: 'parse',
    reply: ir.summary || ir.verdict || 'Compiled this passage into a Belief IR.',
    ir,
    worldviewMix,
    compactReply,
    suggestedFollowups: buildFollowupSuggestions(ir, worldviewMix),
    usage,
    model,
  };
}

/**
 * Follow-up turn: answer questions or apply transformations (Swap, Agape, Steelman, Collide, Explain)
 * grounded directly in the active Belief IR.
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
    { temperature: 0.45, max_tokens: 1000, reasoning_effort: 'low' },
  );

  return {
    mode: 'followup',
    reply: response,
    ir: null,
    worldviewMix: null,
    compactReply: null,
    suggestedFollowups: [
      'Rewrite this as a Diogenean Cynic',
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
  } = {},
  deps = {},
) {
  if (typeof deps.llmComplete !== 'function') {
    throw makeErr('LLM completer is not configured.', 503);
  }

  const hasNewSourceMedia = Boolean(String(url || '').trim() || String(imageDataUrl || '').startsWith('data:image/') || detectStandaloneUrl(message));
  const shouldParse = forceParse || !currentIr || hasNewSourceMedia;

  if (shouldParse) {
    return runParseTurn({
      text: message,
      url,
      imageDataUrl,
      llmComplete: deps.llmComplete,
      fetchImpl: deps.fetch,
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
