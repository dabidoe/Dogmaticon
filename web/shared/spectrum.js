/**
 * Dogmaticon Philosophical Fingerprint ("Spectrum") & `@dogmaticon` Reply Formatter.
 *
 * Design rules:
 *  1. ZERO arbitrary LLM-generated percentages (no "78% Stoic, 22% Marxist").
 *  2. Every numerical value is either:
 *     - A deterministic count/ratio computed directly from verified spans & operators, OR
 *     - An explicit 1–5 integer anchored to a published written rubric (`SPECTRUM_RUBRIC`)
 *       with a required textual evidence note (or `null` when unscorable).
 *  3. Strict separation between `verifiedEvidence` (direct substring-verified textual
 *     signals) and `inferredInterpretations` (philosophical affinities, hidden axioms,
 *     value priorities, competing interpretations).
 *  4. Produces ready-to-copy `@dogmaticon` social replies (compact ≤280-char single
 *     post + detailed multi-line card) for manual testing & publishing — no social APIs.
 */
import { OPERATOR_MAP } from './schema.js';

export const SPECTRUM_RUBRIC = {
  version: '1.0.0',
  deterministicMetrics: {
    evidenceGrounding: {
      label: 'Evidence Grounding',
      formula: 'verifiedSpans / totalClaimedSpans',
      description: 'Fraction of cited quotes that pass deterministic character-offset verification against the raw passage. Null if zero quotes were cited.',
    },
    premiseExplicitness: {
      label: 'Premise Explicitness',
      formula: 'explicitPremises / totalPremises',
      description: 'Fraction of entering premises explicitly stated with verified spans versus reconstructed background assumptions. Null if zero premises.',
    },
  },
  anchoredScales: {
    epistemicRigidity: {
      id: 'epistemicRigidity',
      label: 'Epistemic Rigidity',
      min: 1,
      max: 5,
      summary: 'How tightly the passage treats its own core premise as settled dogma versus open inquiry.',
      levels: {
        1: { label: 'Open / Suspended', criterion: 'Explicitly withholds final judgment, names ambiguity, or invites falsification.' },
        2: { label: 'Qualified', criterion: 'Takes a stance while explicitly scoping conditions or acknowledging exceptions.' },
        3: { label: 'Assertive', criterion: 'Argues firmly from a clear frame without pretending rival views are unthinkable.' },
        4: { label: 'Hard-Edged', criterion: 'Treats a contested moral or causal premise as self-evident and dismisses dissent.' },
        5: { label: 'Dogmatic', criterion: 'Closes off counter-evidence completely; frames disagreement as moral or epistemic defect.' },
      },
    },
    rhetoricalHeat: {
      id: 'rhetoricalHeat',
      label: 'Rhetorical Heat',
      min: 1,
      max: 5,
      summary: 'Emotional temperature and polemical force in the phrasing itself.',
      levels: {
        1: { label: 'Clinical', criterion: 'Cool, neutral, definitional prose with minimal emotional charge.' },
        2: { label: 'Measured', criterion: 'Controlled emphasis or calm contrast without personal attack.' },
        3: { label: 'Pointed', criterion: 'Deliberate irony, crisp metaphor, or sharp rhetorical contrast.' },
        4: { label: 'Polemical', criterion: 'Strong moral urgency, scorn, or combative framing aimed at an opponent.' },
        5: { label: 'Incendiary', criterion: 'High-heat outrage, contempt, or tribal alarm dominating the register.' },
      },
    },
    axiomVisibility: {
      id: 'axiomVisibility',
      label: 'Axiom Visibility',
      min: 1,
      max: 5,
      summary: 'Whether the speaker puts their foundational values on the table or smuggles them in unspoken.',
      levels: {
        1: { label: 'Smuggled', criterion: 'Key value judgments or causal premises are hidden entirely behind rhetoric.' },
        2: { label: 'Mostly Implied', criterion: 'States surface conclusions while leaving its true bedrock standard unstated.' },
        3: { label: 'Mixed', criterion: 'Names part of its standard explicitly, but relies on at least one major unstated premise.' },
        4: { label: 'Mostly Explicit', criterion: 'Clearly lays out its core value hierarchy with minor background assumptions.' },
        5: { label: 'Transparent', criterion: 'Explicitly declares its bedrock principle, trade-off, and stopping rule.' },
      },
    },
  },
};

function cleanStr(v, max = 280) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

function cleanList(arr, maxItems = 5, maxLen = 140) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => cleanStr(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Validate a single 1..5 integer rubric dimension.
 * Rejects floats, percentages (>5), or out-of-range values by returning `null`
 * rather than guessing or clamping arbitrary percentages.
 */
export function normalizeRubricDimension(scaleId, rawDim) {
  const def = SPECTRUM_RUBRIC.anchoredScales[scaleId];
  if (!def) return null;
  const rawScore = rawDim && typeof rawDim === 'object' ? rawDim.score : rawDim;
  const parsed = typeof rawScore === 'number'
    ? rawScore
    : (typeof rawScore === 'string' && /^[1-5]$/.test(rawScore.trim()) ? Number(rawScore.trim()) : null);
  const validScore = Number.isInteger(parsed) && parsed >= def.min && parsed <= def.max ? parsed : null;
  const level = validScore ? def.levels[validScore] : null;
  return {
    id: def.id,
    label: def.label,
    score: validScore,
    max: def.max,
    levelLabel: level ? level.label : null,
    levelCriterion: level ? level.criterion : null,
    evidenceNote: rawDim && typeof rawDim === 'object' ? cleanStr(rawDim.evidenceNote, 240) : null,
  };
}

/**
 * Compute deterministic metrics + validated rubric Spectrum from a verified X-Ray analysis
 * and optional LLM-supplied interpretive fields.
 */
export function buildSpectrumFromAnalysis(analysis, llmSpectrum = {}) {
  const steps = Array.isArray(analysis?.steps) ? analysis.steps : [];
  const before = Array.isArray(analysis?.before) ? analysis.before : [];
  const after = Array.isArray(analysis?.after) ? analysis.after : [];
  const verification = analysis?.verification || { totalSpans: 0, verifiedSpans: 0, unverifiedCount: 0 };

  // 1. Deterministic metrics (zero LLM guessing)
  const totalSpans = Number(verification.totalSpans || 0);
  const verifiedSpans = Number(verification.verifiedSpans || 0);
  const groundingRatio = totalSpans > 0 ? Number((verifiedSpans / totalSpans).toFixed(3)) : null;

  const explicitPremises = before.filter((b) => b.provenance === 'explicit_in_text');
  const inferredPremises = before.filter((b) => b.provenance !== 'explicit_in_text');
  const explicitnessRatio = before.length > 0
    ? Number((explicitPremises.length / before.length).toFixed(3))
    : null;

  const operatorFamilies = {};
  const operatorChain = [];
  for (const step of steps) {
    const info = OPERATOR_MAP[step.operator];
    operatorChain.push(step.operator);
    const fam = info?.family || 'other';
    operatorFamilies[fam] = (operatorFamilies[fam] || 0) + 1;
  }

  // 2. Anchored 1-5 rubric scales (explicitly validated integers only)
  const rawScales = llmSpectrum?.rubricScores && typeof llmSpectrum.rubricScores === 'object'
    ? llmSpectrum.rubricScores
    : {};
  const rubricScores = {
    epistemicRigidity: normalizeRubricDimension('epistemicRigidity', rawScales.epistemicRigidity),
    rhetoricalHeat: normalizeRubricDimension('rhetoricalHeat', rawScales.rhetoricalHeat),
    axiomVisibility: normalizeRubricDimension('axiomVisibility', rawScales.axiomVisibility),
  };

  // 3. Explicit separation: verified textual signals vs inferred interpretations
  const verifiedTextualSignals = {
    explicitPremises: explicitPremises.map((p) => ({
      claim: p.claim,
      quote: p.span?.matchedText || p.span?.quote || null,
      start: p.span?.start ?? null,
      end: p.span?.end ?? null,
    })),
    verifiedMoves: steps
      .filter((s) => s.span?.verified)
      .map((s) => ({
        operator: s.operator,
        label: OPERATOR_MAP[s.operator]?.label || s.operator,
        quote: s.span.matchedText || s.span.quote,
        transformation: s.transformation,
      })),
    explicitConclusions: after
      .filter((a) => a.span?.verified)
      .map((a) => ({
        claim: a.claim,
        quote: a.span.matchedText || a.span.quote,
      })),
  };

  const hiddenAxioms = cleanList(
    Array.isArray(llmSpectrum?.hiddenAxioms) && llmSpectrum.hiddenAxioms.length
      ? llmSpectrum.hiddenAxioms
      : inferredPremises.map((p) => p.claim),
    4,
    200,
  );

  const competingInterpretations = [];
  if (analysis?.competingReading?.summary) {
    competingInterpretations.push(analysis.competingReading.summary);
  }
  for (const item of cleanList(llmSpectrum?.competingInterpretations, 3, 240)) {
    if (!competingInterpretations.includes(item)) competingInterpretations.push(item);
  }

  const inferredInterpretations = {
    philosophicalAffinities: cleanList(llmSpectrum?.philosophicalAffinities, 4, 90),
    valuePriorities: cleanList(llmSpectrum?.valuePriorities, 4, 100),
    rhetoricalMoves: cleanList(
      Array.isArray(llmSpectrum?.rhetoricalMoves) && llmSpectrum.rhetoricalMoves.length
        ? llmSpectrum.rhetoricalMoves
        : steps.map((s) => `${OPERATOR_MAP[s.operator]?.label || s.operator}: ${s.target}`),
      4,
      140,
    ),
    hiddenAxioms,
    competingInterpretations: competingInterpretations.slice(0, 3),
  };

  const verdict = cleanStr(llmSpectrum?.verdict, 220)
    || cleanStr(analysis?.summary, 220)
    || 'No verdict available.';

  return {
    rubricVersion: SPECTRUM_RUBRIC.version,
    archetypeTag: cleanStr(llmSpectrum?.archetypeTag, 80)
      || inferredInterpretations.philosophicalAffinities[0]
      || 'Unclassified Stance',
    deterministicMetrics: {
      evidenceGrounding: { verified: verifiedSpans, total: totalSpans, ratio: groundingRatio },
      premiseExplicitness: { explicit: explicitPremises.length, total: before.length, ratio: explicitnessRatio },
      operatorChain,
      operatorFamilies,
      stoppingMode: analysis?.stoppingCondition?.mode || null,
    },
    rubricScores,
    verifiedTextualSignals,
    inferredInterpretations,
    verdict,
  };
}

/**
 * Format a ready-to-publish `@dogmaticon` social reply (both <=280-char single
 * reply and structured multi-line card) for manual testing & publishing.
 */
export function formatDogmaticonReply({
  kind = 'xray',
  spectrum = null,
  swap = null,
  crucible = null,
  slug = null,
  baseUrl = 'https://dogmaticon.app',
} = {}) {
  const cleanBase = String(baseUrl || 'https://dogmaticon.app').replace(/\/+$/, '');
  const link = slug ? `${cleanBase}/s/${slug}` : `${cleanBase}`;

  if (kind === 'crucible' && crucible) {
    const lenses = (crucible.runs || []).map((r) => r.lensName.split(' (')[0]).join(' vs. ') || 'Worldviews';
    const verdict = cleanStr(crucible.dogmaticonVerdict || crucible.contrastSummary, 165)
      || 'Your dilemma has been weighed; no polite compromise survived.';
    const detailed = [
      `DOGMATICON CRUCIBLE · ${lenses}`,
      ...(crucible.runs || []).slice(0, 3).map((r) => `• ${r.lensName.split(' (')[0]}: ${cleanStr(r.concreteAction, 110)}`),
      `Verdict: "${verdict}"`,
      `Full collision → ${link}`,
    ].join('\n');

    const compactPrefix = `DOGMATICON CRUCIBLE (${lenses}): `;
    const compactSuffix = ` ${link}`;
    const budget = Math.max(40, 280 - compactPrefix.length - compactSuffix.length);
    const trimmedVerdict = verdict.length > budget ? `${verdict.slice(0, budget - 1).trimEnd()}…` : verdict;
    const compact = `${compactPrefix}${trimmedVerdict}${compactSuffix}`;

    return {
      handle: '@dogmaticon',
      compact: compact.slice(0, 280),
      compactChars: Math.min(280, compact.length),
      detailed,
    };
  }

  if (kind === 'swap' && swap) {
    const archetype = swap.parodyIdentity?.archetypeTitle || swap.targetFramework || 'Worldview Remix';
    const moves = (swap.preservedMoves || []).map((m) => m.operator).slice(0, 3).join(' → ') || 'REVALUE';
    const verdict = cleanStr(swap.dogmaticonVerdict || swap.fractureNote, 150)
      || 'Same cognitive engine, inverted altar.';
    const verified = swap.verification
      ? `${swap.verification.verifiedSpans}/${swap.verification.totalSpans} spans verified`
      : null;

    const detailed = [
      `DOGMATICON REMIX · ${archetype} (parody)`,
      `Moves held constant: ${moves}${verified ? ` (${verified})` : ''}`,
      swap.axiomFlips?.[0]
        ? `Axiom flip: "${swap.axiomFlips[0].original}" → "${swap.axiomFlips[0].swapped}"`
        : null,
      `Verdict: ${verdict}`,
      `Full card → ${link}`,
    ].filter(Boolean).join('\n');

    const compactPrefix = `DOGMATICON REMIX · ${archetype} (${moves}): `;
    const compactSuffix = ` ${link}`;
    const budget = Math.max(40, 280 - compactPrefix.length - compactSuffix.length);
    const trimmedVerdict = verdict.length > budget ? `${verdict.slice(0, budget - 1).trimEnd()}…` : verdict;
    const compact = `${compactPrefix}${trimmedVerdict}${compactSuffix}`;

    return {
      handle: '@dogmaticon',
      compact: compact.slice(0, 280),
      compactChars: Math.min(280, compact.length),
      detailed,
    };
  }

  const s = spectrum || {};
  const tag = s.archetypeTag || 'Argument X-Ray';
  const moves = (s.deterministicMetrics?.operatorChain || []).slice(0, 3).join(' → ') || 'NONE';
  const r = s.rubricScores || {};
  const rig = r.epistemicRigidity?.score ?? '?';
  const heat = r.rhetoricalHeat?.score ?? '?';
  const vis = r.axiomVisibility?.score ?? '?';
  const g = s.deterministicMetrics?.evidenceGrounding;
  const verifiedStr = g && g.total > 0 ? `${g.verified}/${g.total} verified` : 'no spans';
  const hidden = s.inferredInterpretations?.hiddenAxioms?.[0] || null;
  const verdict = cleanStr(s.verdict, 170) || 'Inspect the receipts before applauding.';

  const detailed = [
    `DOGMATICON X-RAY · ${tag}`,
    `Moves: ${moves} (${verifiedStr})`,
    hidden ? `Hidden axiom (inferred): ${hidden}` : null,
    `Rubric (1–5): Rigidity ${rig}/5 · Heat ${heat}/5 · Axiom Visibility ${vis}/5`,
    `Verdict: "${verdict}"`,
    `Full receipts → ${link}`,
  ].filter(Boolean).join('\n');

  const compactPrefix = `DOGMATICON · ${tag} [${moves} | R:${rig} H:${heat} V:${vis}]: `;
  const compactSuffix = ` ${link}`;
  const budget = Math.max(40, 280 - compactPrefix.length - compactSuffix.length);
  const trimmedVerdict = verdict.length > budget ? `${verdict.slice(0, budget - 1).trimEnd()}…` : verdict;
  const compact = `${compactPrefix}${trimmedVerdict}${compactSuffix}`;

  return {
    handle: '@dogmaticon',
    compact: compact.slice(0, 280),
    compactChars: Math.min(280, compact.length),
    detailed,
  };
}
