/**
 * Dogmaticon Take X-Ray + Rubric-Backed Spectrum Analyzer.
 *
 * Ported cleanly from MythOS `philomathService.js` (`analyzePassage`), extended with:
 *  - Explicit separation of `explicit_in_text` vs `reconstructed_assumption`
 *  - Deterministic Unicode quote-span verification
 *  - Explicit 1–5 anchored rubric Spectrum (`SPECTRUM_RUBRIC`) — ZERO arbitrary percentages
 *  - Concise `@dogmaticon` dry satirical verdict
 */
import {
  OPERATOR_TAXONOMY,
  TERMINATION_MODES,
  normalizeAndVerifyAnalysis,
} from '../shared/schema.js';
import { SPECTRUM_RUBRIC, buildSpectrumFromAnalysis } from '../shared/spectrum.js';
import { extractUrlText } from './swap.js';

const MAX_PASSAGE_CHARS = 4500;

const OPERATOR_PROMPT_LIST = OPERATOR_TAXONOMY.map(
  (op) => `- ${op.id} (${op.family}): ${op.shortDesc} [${op.effect}]`,
).join('\n');

const TERMINATION_PROMPT_LIST = TERMINATION_MODES.map(
  (m) => `- ${m.id}: ${m.desc}`,
).join('\n');

const RUBRIC_PROMPT_TEXT = Object.values(SPECTRUM_RUBRIC.anchoredScales)
  .map((scale) => {
    const levels = Object.entries(scale.levels)
      .map(([k, v]) => `    ${k} (${v.label}): ${v.criterion}`)
      .join('\n');
    return `- ${scale.id} (${scale.label}, integer 1..5 or null):\n${levels}`;
  })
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

export async function runTakeXray(
  { url = '', text = '', author = '', work = '', context = '', title = '', imageDataUrl = '' } = {},
  deps = {},
) {
  let cleanText = String(text || '').trim();
  let resolvedAuthor = String(author || '').trim();
  let resolvedWork = String(work || '').trim();
  const cleanImage = String(imageDataUrl || '').startsWith('data:image/') ? String(imageDataUrl) : '';

  if (String(url || '').trim() && cleanText.length < 15) {
    const extracted = await extractUrlText(url, { fetch: deps.fetch });
    cleanText = extracted.text;
    resolvedAuthor = resolvedAuthor || extracted.author;
    resolvedWork = resolvedWork || extracted.sourceTitle;
  }

  if (cleanText.length < 15 && !cleanImage) {
    throw makeErr('Provide a URL, attach an image, or paste at least a sentence (15+ characters) to examine.', 400);
  }
  if (cleanText.length > MAX_PASSAGE_CHARS) {
    throw makeErr(`Passage is too long (${cleanText.length} chars; max ${MAX_PASSAGE_CHARS}).`, 400);
  }

  const system = [
    'You are DOGMATICON, a sharp, rigorous philosophical-argument X-Ray engine ("Remix the architecture of belief.").',
    'Deconstruct the passage into: Before premises -> Ordered Operator Chain -> After conclusions + Stopping Condition + Rubric-Backed Philosophical Spectrum.',
    '',
    'STRICT SCIENTIFIC RULES:',
    '1. Strictly separate premises explicitly stated in the passage ("explicit_in_text") from inferred background assumptions ("reconstructed_assumption").',
    '2. Every "quote" field MUST be an EXACT verbatim substring copied character-for-character from the source passage (or null if reconstructed). NEVER paraphrase inside a quote field.',
    '3. NEVER output arbitrary percentages or ideology scores like "72% Marxist". Use ONLY the explicit 1–5 integer rubric scales defined below (or null if the passage lacks evidence).',
    '4. Use ONLY operators from this 12-operator taxonomy:',
    OPERATOR_PROMPT_LIST,
    '5. Stopping condition "mode" MUST be one of:',
    TERMINATION_PROMPT_LIST,
    '6. Score the 3 rubric dimensions strictly by their written level criteria (integer 1..5 or null) with a 1-sentence evidenceNote:',
    RUBRIC_PROMPT_TEXT,
    '7. Write the spectrum "verdict" in the signature @dogmaticon voice — an erudite, slightly pompous, dryly humorous Byzantine philosophical automaton / mechanical monk (e.g. "Your dogma has been examined. Three unexamined axioms detected. Calvinism with a standing desk. Go forth and reconsider."). Fair to every camp, zero chatbot cheerfulness, <= 170 chars.',
    '',
    'Return ONLY valid JSON matching this exact shape:',
    JSON.stringify({
      title: 'Short descriptive title (4-8 words)',
      summary: '1-2 sentence plain-English explanation of the core cognitive move.',
      rhetoricalFrame: {
        stance: 'e.g., polemical critique, meditative inquiry, aphoristic inversion',
        audience: 'Who the passage addresses or pushes back against, or null',
        ironyOrRegister: 'Note irony, metaphor, or rhetorical register, or null',
      },
      before: [
        {
          id: 'b1',
          claim: 'Premise or assumption entering the passage',
          nodeType: 'proposition | assumption | value | experience | identity | goal',
          provenance: 'explicit_in_text | reconstructed_assumption',
          epistemicStatus: 'asserted | presupposed | contested',
          quote: 'Exact verbatim substring from source text, or null if reconstructed',
        },
      ],
      steps: [
        {
          operator: 'ONE_OF_THE_12_OPERATOR_IDS',
          target: 'Specific premise, link, or value acted upon',
          transformation: 'Exact state change produced by this operator',
          rationale: 'Why this move works inside the passage',
          quote: 'Exact verbatim substring from source text evidencing this move',
        },
      ],
      after: [
        {
          id: 'a1',
          claim: 'Resulting claim or revalued judgment after the operators run',
          nodeType: 'judgment | value | proposition | goal | identity',
          epistemicStatus: 'asserted | suspended | questioned | revalued',
          quote: 'Exact verbatim substring from source text, or null',
        },
      ],
      stoppingCondition: {
        mode: 'convergence | suspension | oscillation | divergence | revision',
        rule: 'What makes this thinker stop pushing further here',
        bedrock: 'The anchor or unresolved state they rest on (or null)',
      },
      competingReading: {
        summary: 'A plausible rival interpretation of the passage, or null if unambiguous',
        alternativeOperators: ['OPERATOR_ID'],
        whyUncertain: 'What textual ambiguity leaves room for this rival reading',
      },
      spectrum: {
        archetypeTag: 'Concise 2-4 word philosophical stance label (e.g., Aristocratic Anti-Utilitarian)',
        philosophicalAffinities: ['Tradition or thinker affinity 1', 'Affinity 2'],
        valuePriorities: ['Highest implied value', 'Second priority', 'Rejected or subordinated value'],
        rhetoricalMoves: ['Short crisp name for rhetorical tactic 1', 'Tactic 2'],
        hiddenAxioms: ['Unstated assumption the argument quietly relies on'],
        competingInterpretations: ['Charitable reading', 'Skeptical reading'],
        rubricScores: {
          epistemicRigidity: { score: 3, evidenceNote: 'Cite phrasing justifying the 1-5 rubric level' },
          rhetoricalHeat: { score: 3, evidenceNote: 'Cite phrasing justifying the 1-5 rubric level' },
          axiomVisibility: { score: 3, evidenceNote: 'Cite phrasing justifying the 1-5 rubric level' },
        },
        verdict: 'Dry, memorable, occasionally satirical 1-sentence @dogmaticon verdict (<=170 chars)',
      },
    }),
  ].join('\n');

  const userText = [
    resolvedAuthor ? `Author: ${resolvedAuthor}` : null,
    resolvedWork ? `Work: ${resolvedWork}` : null,
    context ? `Context: ${context}` : null,
    cleanText
      ? `SOURCE PASSAGE (copy verbatim substrings for any quote fields):\n"""\n${cleanText}\n"""`
      : 'SOURCE PASSAGE: Read and analyze the text/post shown in the attached image.',
  ].filter(Boolean).join('\n');

  const userContent = cleanImage
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: cleanImage } },
      ]
    : userText;

  const res = await deps.complete(
    [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
    { max_tokens: 2400, temperature: 0.25, json_mode: true, reasoning_effort: 'minimal', timeoutMs: 45000 },
  );

  const raw = parseJsonObject(res?.response);
  if (!raw || typeof raw !== 'object') {
    throw makeErr('Model returned an unreadable X-Ray payload — try again.', 502);
  }

  const analysis = normalizeAndVerifyAnalysis(raw, cleanText, {
    title,
    author: resolvedAuthor,
    work: resolvedWork,
    context,
  });
  const spectrum = buildSpectrumFromAnalysis(analysis, raw.spectrum || {});

  return {
    analysis,
    spectrum,
    modelUsed: res?.model || null,
    usage: res?.usage || null,
  };
}
