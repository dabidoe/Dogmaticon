/**
 * Dogmaticon Shared Core — Ported directly from MythOS PHILOMATH (`schema.js`).
 *
 * 12-Operator Taxonomy, Deterministic Unicode Quote-Span Verifier,
 * Structural Diff, and `formal-engine/` (`philomath-lab`) JSONL Exporter.
 *
 * Scientific & architectural invariants:
 *  - Unknown is null, never an invented midpoint or arbitrary percentage.
 *  - Separate explicit source claims (`explicit_in_text`) from reconstructed premises
 *    (`reconstructed_assumption`).
 *  - Deterministically verify every claimed quote span against the source text;
 *    any unverified quote is automatically downgraded from explicit evidence.
 */

export const DOGMATICON_SCHEMA_VERSION = '0.3.0';

export const OPERATOR_TAXONOMY = [
  {
    id: 'DOUBT',
    family: 'epistemic',
    label: 'Doubt',
    shortDesc: 'Suspends certainty on an asserted claim without asserting its negation.',
    effect: 'asserted → questioned',
    color: '#d97706',
  },
  {
    id: 'SUSPEND',
    family: 'epistemic',
    label: 'Suspend',
    shortDesc: 'Withholds judgment entirely (epoché) when opposing arguments balance.',
    effect: 'asserted/questioned → suspended',
    color: '#6366f1',
  },
  {
    id: 'NEGATE',
    family: 'logical',
    label: 'Negate',
    shortDesc: 'Flips the truth polarity of a proposition directly.',
    effect: 'P → ¬P',
    color: '#dc2626',
  },
  {
    id: 'DECOMPOSE',
    family: 'structural',
    label: 'Decompose',
    shortDesc: 'Splits a conflated concept or claim into distinct constituent parts.',
    effect: 'X → {X₁, X₂, …}',
    color: '#0891b2',
  },
  {
    id: 'DEPENDENCY_TRACE',
    family: 'structural',
    label: 'Dependency Trace',
    shortDesc: 'Exposes hidden preconditions or causal chains an assertion silently relies on.',
    effect: 'X → X depends_on Y',
    color: '#0d9488',
  },
  {
    id: 'DECOUPLE',
    family: 'relational',
    label: 'Decouple',
    shortDesc: 'Challenges a taken-for-granted implication, marking the link contested without claiming full logical falsity.',
    effect: '(A → B) → contested + qualified alternative',
    color: '#7c3aed',
  },
  {
    id: 'CONTEXTUALIZE',
    family: 'relational',
    label: 'Contextualize',
    shortDesc: 'Restricts a universal claim to its historical, social, or situational domain.',
    effect: '∀x P(x) → P(x) within context C',
    color: '#2563eb',
  },
  {
    id: 'REVALUE',
    family: 'evaluative',
    label: 'Revalue',
    shortDesc: 'Inverts or transforms the evaluative polarity of a value, experience, or virtue.',
    effect: 'val(X) → val′(X)',
    color: '#be123c',
  },
  {
    id: 'PERSPECTIVE_SHIFT',
    family: 'perspectival',
    label: 'Perspective Shift',
    shortDesc: 'Reframes a claim from another observer, scale, or ontological vantage point.',
    effect: 'view(self) → view(other/cosmos)',
    color: '#059669',
  },
  {
    id: 'ABSTRACT',
    family: 'structural',
    label: 'Abstract',
    shortDesc: 'Elevates a concrete instance into a general principle, form, or universal law.',
    effect: 'instance x → universal principle P',
    color: '#4f46e5',
  },
  {
    id: 'RECURSE',
    family: 'epistemic',
    label: 'Recurse',
    shortDesc: 'Applies a critique or method back onto itself (self-referential test or infinite regress check).',
    effect: 'Op(X) → Op(Op(X))',
    color: '#9333ea',
  },
  {
    id: 'RECONCILE',
    family: 'synthetic',
    label: 'Reconcile',
    shortDesc: 'Resolves a tension between two claims by explicit conditional scoping rather than erasing conflict.',
    effect: 'A ⊥ B → (if C₁: A; if C₂: B)',
    color: '#b45309',
  },
];

export const OPERATOR_MAP = Object.fromEntries(OPERATOR_TAXONOMY.map((op) => [op.id, op]));
export const VALID_OPERATOR_IDS = new Set(OPERATOR_TAXONOMY.map((op) => op.id));

export const TERMINATION_MODES = [
  { id: 'convergence', label: 'Convergence', desc: 'Halts at a settled bedrock principle, axiom, or decision.' },
  { id: 'suspension', label: 'Suspension (Epoché)', desc: 'Halts by withholding judgment while holding tension open.' },
  { id: 'oscillation', label: 'Oscillation', desc: 'Alternates between competing poles without final resolution.' },
  { id: 'divergence', label: 'Divergence', desc: 'Keeps opening further questions or destabilizing premises.' },
  { id: 'revision', label: 'Revision', desc: 'Rewrites the original frame and invites continuous empirical/lived testing.' },
];

export const VALID_TERMINATION_MODES = new Set(TERMINATION_MODES.map((m) => m.id));

export const VALID_NODE_TYPES = new Set([
  'entity', 'event', 'proposition', 'assumption', 'value', 'goal', 'experience', 'judgment', 'identity',
]);

export const VALID_PROVENANCE = new Set(['explicit_in_text', 'reconstructed_assumption']);

function normalizeLoose(str) {
  return String(str || '')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic quote-span verifier.
 * Returns exact half-open Unicode codepoint offsets [start, end) into `sourceText`
 * when verified, or `{ verified: false, start: null, end: null }` when unverified.
 */
export function verifyQuoteSpan(sourceText, quote) {
  const src = String(sourceText || '');
  const q = String(quote || '').trim();
  if (!src || !q) {
    return { quote: q, verified: false, exact: false, start: null, end: null, matchedText: null };
  }

  // 1. Exact substring match
  const exactIdx = src.indexOf(q);
  if (exactIdx !== -1) {
    const start = [...src.slice(0, exactIdx)].length;
    const end = start + [...q].length;
    return { quote: q, verified: true, exact: true, start, end, matchedText: q };
  }

  // 2. Case-insensitive exact match
  const lowerIdx = src.toLowerCase().indexOf(q.toLowerCase());
  if (lowerIdx !== -1) {
    const matched = src.slice(lowerIdx, lowerIdx + q.length);
    const start = [...src.slice(0, lowerIdx)].length;
    const end = start + [...matched].length;
    return { quote: q, verified: true, exact: false, start, end, matchedText: matched };
  }

  // 3. Smart-quote & whitespace-normalized match mapped back to real source offsets
  const normQ = normalizeLoose(q).toLowerCase();
  if (normQ.length >= 4) {
    const chars = [];
    const rawIdx = [];
    let prevSpace = true;
    for (let i = 0; i < src.length; i += 1) {
      let ch = src[i];
      if (/[\u2018\u2019\u201A\u201B]/.test(ch)) ch = "'";
      else if (/[\u201C\u201D\u201E\u201F]/.test(ch)) ch = '"';
      else if (/[\u2013\u2014]/.test(ch)) ch = '-';
      if (/\s/.test(ch)) {
        if (!prevSpace) {
          chars.push(' ');
          rawIdx.push(i);
          prevSpace = true;
        }
      } else {
        chars.push(ch.toLowerCase());
        rawIdx.push(i);
        prevSpace = false;
      }
    }
    const normSrc = chars.join('').trimEnd();
    const pos = normSrc.indexOf(normQ);
    if (pos !== -1) {
      const rawStart = rawIdx[pos];
      const lastPos = pos + normQ.length - 1;
      const rawEnd = (rawIdx[lastPos] ?? rawStart) + 1;
      const matched = src.slice(rawStart, rawEnd);
      const start = [...src.slice(0, rawStart)].length;
      const end = start + [...matched].length;
      return { quote: q, verified: true, exact: false, start, end, matchedText: matched };
    }
  }

  return { quote: q, verified: false, exact: false, start: null, end: null, matchedText: null };
}

function cleanStr(v, max = 500) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

export function normalizeOpId(raw) {
  const id = String(raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  return VALID_OPERATOR_IDS.has(id) ? id : null;
}

/**
 * Validates and normalizes an LLM-produced passage analysis against the raw source text.
 * Every quote span is deterministically verified; unverified quotes are automatically
 * downgraded from `explicit_in_text` to `reconstructed_assumption` and flagged.
 */
export function normalizeAndVerifyAnalysis(raw, sourceText, meta = {}) {
  const src = String(sourceText || '');
  const obj = raw && typeof raw === 'object' ? raw : {};

  let totalSpans = 0;
  let verifiedSpans = 0;
  const unverifiedQuotes = [];

  const checkSpan = (q) => {
    const trimmed = String(q || '').trim();
    if (!trimmed) return null;
    totalSpans += 1;
    const res = verifyQuoteSpan(src, trimmed);
    if (res.verified) verifiedSpans += 1;
    else unverifiedQuotes.push(trimmed);
    return res;
  };

  const before = (Array.isArray(obj.before) ? obj.before : []).slice(0, 8).map((item, idx) => {
    const requestedProv = VALID_PROVENANCE.has(item?.provenance)
      ? item.provenance
      : (item?.quote ? 'explicit_in_text' : 'reconstructed_assumption');
    const nodeType = VALID_NODE_TYPES.has(item?.nodeType) ? item.nodeType : 'proposition';
    const span = checkSpan(item?.quote);
    // Strict separation: a claim can only stay `explicit_in_text` if its quote verifies.
    const provenance = requestedProv === 'explicit_in_text' && span?.verified
      ? 'explicit_in_text'
      : 'reconstructed_assumption';
    return {
      id: cleanStr(item?.id, 40) || `b${idx + 1}`,
      claim: cleanStr(item?.claim, 320) || 'Unspecified premise',
      nodeType,
      provenance,
      epistemicStatus: cleanStr(item?.epistemicStatus, 40) || 'asserted',
      span,
    };
  });

  const steps = (Array.isArray(obj.steps) ? obj.steps : []).slice(0, 10).map((step, idx) => {
    const op = normalizeOpId(step?.operator) || 'DOUBT';
    const span = checkSpan(step?.quote);
    return {
      order: idx + 1,
      operator: op,
      target: cleanStr(step?.target, 220) || 'Target premise',
      transformation: cleanStr(step?.transformation, 360) || '',
      rationale: cleanStr(step?.rationale, 320),
      span,
    };
  });

  const after = (Array.isArray(obj.after) ? obj.after : []).slice(0, 8).map((item, idx) => {
    const nodeType = VALID_NODE_TYPES.has(item?.nodeType) ? item.nodeType : 'judgment';
    const span = checkSpan(item?.quote);
    return {
      id: cleanStr(item?.id, 40) || `a${idx + 1}`,
      claim: cleanStr(item?.claim, 320) || '',
      nodeType,
      provenance: span?.verified ? 'explicit_in_text' : 'reconstructed_assumption',
      epistemicStatus: cleanStr(item?.epistemicStatus, 40) || 'inferred',
      span,
    };
  }).filter((a) => a.claim);

  const rawStop = obj.stoppingCondition && typeof obj.stoppingCondition === 'object'
    ? obj.stoppingCondition
    : {};
  const mode = VALID_TERMINATION_MODES.has(rawStop.mode) ? rawStop.mode : null;
  const stoppingCondition = {
    mode,
    rule: cleanStr(rawStop.rule, 320),
    bedrock: cleanStr(rawStop.bedrock, 240),
  };

  const rawFrame = obj.rhetoricalFrame && typeof obj.rhetoricalFrame === 'object'
    ? obj.rhetoricalFrame
    : {};
  const rhetoricalFrame = {
    stance: cleanStr(rawFrame.stance, 140),
    audience: cleanStr(rawFrame.audience, 140),
    ironyOrRegister: cleanStr(rawFrame.ironyOrRegister, 180),
  };

  const rawAlt = obj.competingReading && typeof obj.competingReading === 'object'
    ? obj.competingReading
    : null;
  const competingReading = rawAlt && cleanStr(rawAlt.summary, 360)
    ? {
        summary: cleanStr(rawAlt.summary, 360),
        alternativeOperators: (Array.isArray(rawAlt.alternativeOperators) ? rawAlt.alternativeOperators : [])
          .map(normalizeOpId)
          .filter(Boolean),
        whyUncertain: cleanStr(rawAlt.whyUncertain, 280),
      }
    : null;

  const summary = cleanStr(obj.summary, 420);
  const title = cleanStr(meta.title || obj.title, 140) || 'Untitled Passage Analysis';

  return {
    schemaVersion: DOGMATICON_SCHEMA_VERSION,
    title,
    source: {
      text: src,
      author: cleanStr(meta.author, 120),
      work: cleanStr(meta.work, 160),
      context: cleanStr(meta.context, 280),
    },
    summary,
    rhetoricalFrame,
    before,
    steps,
    after,
    stoppingCondition,
    competingReading,
    verification: {
      totalSpans,
      verifiedSpans,
      unverifiedCount: unverifiedQuotes.length,
      unverifiedQuotes,
    },
  };
}

/**
 * Common-support Jensen-Shannon distance between two operator frequency maps.
 * Returns null if there are no operators on either side (never invents 0).
 */
export function operatorJsDistance(opsA = [], opsB = []) {
  if (!opsA.length || !opsB.length) return null;
  const countsA = {};
  const countsB = {};
  for (const op of opsA) countsA[op] = (countsA[op] || 0) + 1;
  for (const op of opsB) countsB[op] = (countsB[op] || 0) + 1;
  const keys = [...new Set([...Object.keys(countsA), ...Object.keys(countsB)])];
  if (!keys.length) return null;

  let klA = 0;
  let klB = 0;
  for (const k of keys) {
    const p = (countsA[k] || 0) / opsA.length;
    const q = (countsB[k] || 0) / opsB.length;
    const m = 0.5 * (p + q);
    if (p > 0) klA += p * Math.log2(p / m);
    if (q > 0) klB += q * Math.log2(q / m);
  }
  const jsd = Math.max(0, 0.5 * (klA + klB));
  return Number(Math.sqrt(jsd).toFixed(4));
}

/**
 * Exports a verified Dogmaticon X-Ray record into a `formal-engine/` (`philomath-lab`)
 * compatible JSONL record (`philomath import-workbench`).
 */
export function toPhilomathLabRecord(record) {
  const a = record?.analysis || record;
  const srcText = String(a?.source?.text || '');
  const sourceId = `dg_${String(record?.slug || record?.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '').slice(-12)}`;

  const toEvidenceSpan = (span) => {
    if (!span || !span.verified || span.start === null || span.end === null) return [];
    return [{
      source_id: sourceId,
      start: span.start,
      end: span.end,
      excerpt: span.matchedText || span.quote,
    }];
  };

  const preNodes = (a?.before || []).map((b, i) => ({
    id: `n_pre_${i + 1}`,
    type: VALID_NODE_TYPES.has(b.nodeType) ? b.nodeType : 'proposition',
    content: b.claim,
    epistemic_status: b.epistemicStatus || 'asserted',
    provenance: b.provenance === 'explicit_in_text' ? 'explicit_in_text' : 'annotator_reconstruction',
    evidence_spans: toEvidenceSpan(b.span),
  }));

  const postNodes = (a?.after || []).map((p, i) => ({
    id: `n_post_${i + 1}`,
    type: VALID_NODE_TYPES.has(p.nodeType) ? p.nodeType : 'judgment',
    content: p.claim,
    epistemic_status: p.epistemicStatus || 'inferred',
    provenance: p.span?.verified ? 'explicit_in_text' : 'annotator_reconstruction',
    evidence_spans: toEvidenceSpan(p.span),
  }));

  return {
    schema_version: DOGMATICON_SCHEMA_VERSION,
    export_origin: 'dogmaticon',
    record_id: String(record?.slug || record?.id || sourceId),
    source: {
      id: sourceId,
      text: srcText,
      author: a?.source?.author || null,
      work: a?.source?.work || null,
      edition: null,
      translator: null,
      language: 'en',
      date: null,
      location: null,
      license: 'user_submitted_research',
      context: a?.source?.context || null,
    },
    rhetorical_frame: a?.rhetoricalFrame || null,
    stopping_condition: a?.stoppingCondition || null,
    pre_graph: {
      id: `g_pre_${sourceId}`,
      provenance: preNodes.some((n) => n.provenance === 'explicit_in_text') ? 'explicit_in_text' : 'annotator_reconstruction',
      nodes: preNodes,
      edges: [],
    },
    post_graph: {
      id: `g_post_${sourceId}`,
      provenance: 'annotator_reconstruction',
      nodes: postNodes.length ? postNodes : preNodes,
      edges: [],
    },
    operator_sequence: (a?.steps || []).map((s) => ({
      order: s.order,
      operator: s.operator,
      target: s.target,
      transformation: s.transformation,
      evidence_spans: toEvidenceSpan(s.span),
    })),
    competing_reading: a?.competingReading || null,
    verification: a?.verification || null,
    human_feedback: null,
  };
}
