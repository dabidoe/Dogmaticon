/**
 * Dogmaticon Bot Voice, Context-Sensitive Phrase Library & Structured Card Formatter.
 *
 * Rules:
 *  - Every phrase must correspond to an actual analytical state (never random catchphrases).
 *  - Maintain a clear boundary between computed IR/affinity data and optional commentary.
 *  - All values, operators, and affinities must come from the live Belief IR pipeline.
 */

export const BOT_PHRASE_LIBRARY = {
  compilation: [
    'Your argument has been compiled.',
    'Convictions compiled successfully.',
    'Belief IR generated.',
    'Argument architecture extracted.',
    'Normative dependencies resolved.',
    'Compilation complete. Conclusions remain provisional.',
  ],
  diagnostics: [
    'Load-bearing premise detected.',
    'Implicit axiom identified.',
    'Normative dependency detected.',
    'This conclusion depends on an undeclared value.',
    'Multiple worldview dependencies detected.',
    'Your conclusion is structurally portable.',
    'Same operators. Different axioms.',
  ],
  counterfactual: [
    'Premise substituted. Operators preserved.',
    'Recompiling under alternative assumptions.',
    'The machinery survives. The conclusion does not.',
    'Same architecture. Different dogma.',
    'Counterfactual compilation complete.',
  ],
  humility: [
    'Classification is not adjudication.',
    'Affinity is not identity.',
    'A model of an argument is not a model of its author.',
    'All coordinates remain contestable.',
    'Insufficient signal. Compilation abstained.',
    'The compiler is not exempt from compilation.',
  ],
};

/**
 * Select a single context-sensitive status/diagnostic line strictly from actual IR + mix state.
 */
export function selectDiagnosticPhrase(ir, mix, { isCounterfactual = false } = {}) {
  if (isCounterfactual) {
    return 'Premise substituted. Operators preserved.';
  }
  const matches = Array.isArray(mix?.matches) ? mix.matches : [];
  if (!matches.length) {
    return 'Insufficient signal. Compilation abstained.';
  }
  const hasImplicitAxiom = (ir?.axioms || []).some((a) => a.provenance === 'reconstructed_assumption');
  if (matches.length >= 2 && matches[0].percent - matches[1].percent <= 15) {
    return 'Multiple worldview dependencies detected.';
  }
  if (hasImplicitAxiom) {
    return 'Implicit axiom identified.';
  }
  return 'Compilation complete. Conclusions remain provisional.';
}

/**
 * Format the structured `DOGMATICON / IR v1.0` text card for manual sharing,
 * X posts, screenshots, or clipboard copy.
 *
 * Explicitly separates computed analysis (WORLDVIEW AFFINITY, VALUE COORDINATES,
 * OPERATORS) from optional generated COMMENTARY.
 *
 * @param {any} ir
 * @param {any} mix
 * @param {{ shareUrl?: string | null, includeCommentary?: boolean }} [opts]
 * @returns {string}
 */
export function formatStructuredAnalysisCard(
  ir,
  mix,
  opts = {},
) {
  const { shareUrl = null, includeCommentary = true } = opts;
  const version = ir?.schemaVersion ? `v${ir.schemaVersion.split('.').slice(0, 2).join('.')}` : 'v1.0';
  const lines = [`DOGMATICON / IR ${version}`, ''];

  lines.push(selectDiagnosticPhrase(ir, mix));

  const matches = Array.isArray(mix?.matches) ? mix.matches : [];
  if (matches.length > 0) {
    lines.push('', 'WORLDVIEW AFFINITY');
    for (const m of matches) {
      lines.push(`${m.percent}% ${m.name}`);
    }
  }

  const values = Array.isArray(ir?.values) ? ir.values.slice(0, 4) : [];
  if (values.length > 0) {
    lines.push('', 'VALUE COORDINATES');
    for (const v of values) {
      const sign = v.polarity === 'subordinate' ? '−' : '+';
      lines.push(`${sign}${Number(v.weight || 0).toFixed(2)} ${v.key}`);
    }
  }

  const ops = Array.isArray(ir?.operators) ? ir.operators : [];
  if (ops.length > 0) {
    lines.push('', 'OPERATORS', ops.map((o) => o.op).join(' · '));
  }

  if (includeCommentary && ir?.verdict) {
    lines.push('', 'COMMENTARY', ir.verdict);
  }

  if (shareUrl) {
    lines.push('', 'Inspect IR · Substitute premise · Contest analysis', shareUrl);
  }

  return lines.join('\n');
}

function stripUrls(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\b(?:www\.)?[a-z0-9-]+\.(?:com|org|net|io|dev|app|ai|co)\b(?:\/\S*)?/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function trimBudget(text, max) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  if (max <= 1) return s.slice(0, max);
  return `${s.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Format a single URL-free X bot reply strictly under `maxChars` (default 280).
 *
 * Cost constraint: X charges $0.20 for posts containing URLs vs $0.01 for
 * summoned replies without URLs. This formatter guarantees ZERO URLs.
 *
 * Priority order:
 *  1. Belief IR version (`DOGMATICON / IR v1.0`)
 *  2. Top 3 worldview affinities
 *  3. Highest-magnitude value coordinates
 *  4. Cognitive operators
 *  5. Optional contextually appropriate compiler phrase
 *
 * @param {any} ir
 * @param {any} mix
 * @param {{ maxChars?: number }} [opts]
 * @returns {string}
 */
export function formatXBotReply(ir, mix, opts = {}) {
  const maxChars = Number(opts.maxChars) > 0 ? Number(opts.maxChars) : 280;
  const version = ir?.schemaVersion ? `v${ir.schemaVersion.split('.').slice(0, 2).join('.')}` : 'v1.0';
  const lines = [`DOGMATICON / IR ${version}`];

  const matches = Array.isArray(mix?.matches) ? mix.matches.slice(0, 3) : [];
  if (!matches.length) {
    lines.push('Insufficient signal. Compilation abstained.');
    return trimBudget(stripUrls(lines.join('\n')), maxChars);
  }

  // 2. Top 3 worldview affinities
  const mixLine = matches.map((m) => `${m.percent}% ${m.shortName || m.name}`).join(' · ');
  lines.push(mixLine);

  // 3. Highest-magnitude value coordinates (top 3)
  const values = (Array.isArray(ir?.values) ? ir.values : [])
    .slice()
    .sort((a, b) => Math.abs(Number(b.weight || 0)) - Math.abs(Number(a.weight || 0)))
    .slice(0, 3);
  if (values.length) {
    const valLine = values
      .map((v) => `${v.polarity === 'subordinate' ? '−' : '+'}${Number(v.weight || 0).toFixed(2)} ${v.key}`)
      .join(' · ');
    const candidate = [...lines, valLine].join('\n');
    if (candidate.length <= maxChars) {
      lines.push(valLine);
    }
  }

  // 4. Cognitive operators
  const ops = (Array.isArray(ir?.operators) ? ir.operators : []).slice(0, 3);
  if (ops.length) {
    const opLine = `Ops: ${ops.map((o) => o.op).join(' · ')}`;
    const candidate = [...lines, opLine].join('\n');
    if (candidate.length <= maxChars) {
      lines.push(opLine);
    }
  }

  // 5. Optional context-sensitive compiler phrase (only if it fits cleanly)
  const phrase = selectDiagnosticPhrase(ir, mix);
  if (phrase) {
    const candidate = [...lines, phrase].join('\n');
    if (candidate.length <= maxChars) {
      lines.push(phrase);
    }
  }

  return trimBudget(stripUrls(lines.join('\n')), maxChars);
}
