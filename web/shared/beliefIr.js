/**
 * Dogmaticon Belief IR (v1) & Deterministic Worldview Scorer.
 *
 * Pipeline:
 *   Natural Language -> Semantic Parser (LLM) -> Belief IR (verified JSON)
 *     -> Deterministic Worldview Mix ("This post is: 55% X · 30% Y · 15% Z")
 *     -> Follow-up Transformations (Swap, Agape, Steelman, Collide, Explain)
 *
 * Key invariant:
 *   Percentages are NEVER invented by the LLM. They are computed deterministically
 *   by comparing the verified Belief IR's canonical values and cognitive operators
 *   against the editable worldview models in `worldviews.js`.
 */
import { OPERATOR_MAP, VALID_OPERATOR_IDS, verifyQuoteSpan } from './schema.js';
import { CANONICAL_VALUE_MAP, VALID_VALUE_KEYS, WORLDVIEWS, resolveValueKey } from './worldviews.js';

export const BELIEF_IR_VERSION = '1.0.0';

export const SCORING_CONFIG = {
  valueWeight: 0.85,
  operatorWeight: 0.15,
  minValueCosineForOpBonus: 0.05,
  abstentionFloor: 0.18,
  strongFitThreshold: 0.48,
  moderateFitThreshold: 0.28,
};

function cleanStr(v, max = 320) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

function clamp(n, min, max) {
  const num = Number(n);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

/**
 * Normalize and deterministically verify a raw LLM Belief IR payload against `sourceText`.
 */
export function normalizeBeliefIr(raw = {}, sourceText = '') {
  const src = String(sourceText || raw?.source?.text || '').trim();
  let totalSpans = 0;
  let verifiedSpans = 0;

  const checkSpan = (quote) => {
    const q = cleanStr(quote, 260);
    if (!q || !src) return null;
    totalSpans += 1;
    const span = verifyQuoteSpan(src, q);
    if (span.verified) verifiedSpans += 1;
    return span;
  };

  // 1. Axioms (3-tier evidence provenance: verbatim | explicit | inferred)
  const rawAxioms = Array.isArray(raw.axioms) ? raw.axioms : [];
  const axioms = rawAxioms
    .map((item, idx) => {
      const claim = cleanStr(item?.claim || item, 260);
      if (!claim) return null;
      const span = checkSpan(item?.quote);
      const requestedProv = item?.provenance === 'explicit_in_text' || item?.evidenceTier === 'verbatim' || item?.evidenceTier === 'explicit'
        ? 'explicit_in_text'
        : 'reconstructed_assumption';
      // Keep backwards-compatible `provenance` (`explicit_in_text` only when exact span verified)
      // while exposing 3-tier `evidenceTier` so faithful paraphrases aren't mislabeled as unstated inferences.
      const provenance = requestedProv === 'explicit_in_text' && (!src || span?.verified)
        ? 'explicit_in_text'
        : 'reconstructed_assumption';
      const evidenceTier = span?.verified
        ? 'verbatim'
        : requestedProv === 'explicit_in_text'
          ? 'explicit'
          : 'inferred';
      return {
        id: cleanStr(item?.id, 24) || `a${idx + 1}`,
        claim,
        provenance,
        evidenceTier,
        quote: span ? span.quote : null,
        span,
      };
    })
    .filter(Boolean)
    .slice(0, 8);

  // 2. Canonical values (deduped by key, highest weight wins)
  const rawValues = Array.isArray(raw.values) ? raw.values : [];
  const valueByKey = new Map();
  for (const item of rawValues) {
    const key = resolveValueKey(item?.key);
    if (!key || !VALID_VALUE_KEYS.has(key)) continue;
    const polarity = item?.polarity === 'subordinate' ? 'subordinate' : 'promote';
    const weight = Number(clamp(item?.weight ?? 0.7, 0.1, 1.0).toFixed(2));
    const span = checkSpan(item?.quote);
    const prev = valueByKey.get(key);
    if (!prev || weight > prev.weight) {
      valueByKey.set(key, {
        key,
        label: CANONICAL_VALUE_MAP[key].label,
        weight,
        polarity,
        quote: span ? span.quote : null,
        span,
      });
    }
  }
  const values = [...valueByKey.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);

  // 3. Cognitive operators
  const rawOps = Array.isArray(raw.operators) ? raw.operators : [];
  const operators = rawOps
    .map((item, idx) => {
      const op = String(item?.op || item?.operator || '').trim().toUpperCase();
      if (!VALID_OPERATOR_IDS.has(op)) return null;
      const span = checkSpan(item?.quote);
      return {
        order: idx + 1,
        op,
        label: OPERATOR_MAP[op].label,
        family: OPERATOR_MAP[op].family,
        target: cleanStr(item?.target, 160) || 'core premise',
        effect: cleanStr(item?.effect || item?.transformation, 220) || OPERATOR_MAP[op].effect,
        quote: span ? span.quote : null,
        span,
      };
    })
    .filter(Boolean)
    .slice(0, 6);

  // 4. Constraints
  const rawConstraints = Array.isArray(raw.constraints) ? raw.constraints : [];
  const constraints = rawConstraints
    .map((c) => cleanStr(c, 120))
    .filter(Boolean)
    .slice(0, 6);

  return {
    schemaVersion: BELIEF_IR_VERSION,
    title: cleanStr(raw.title, 100) || 'Examined Passage',
    summary: cleanStr(raw.summary, 320) || null,
    verdict: cleanStr(raw.verdict, 220) || null,
    source: {
      text: src,
      author: cleanStr(raw?.source?.author, 100),
      url: cleanStr(raw?.source?.url, 400),
      hadImage: Boolean(raw?.source?.hadImage),
    },
    axioms,
    values,
    operators,
    constraints,
    verification: {
      totalSpans,
      verifiedSpans,
      groundingRatio: totalSpans > 0 ? Number((verifiedSpans / totalSpans).toFixed(3)) : null,
    },
  };
}

/**
 * Deterministically score how a Belief IR aligns with the editable worldview models.
 *
 * Math:
 *  - Build signed value vector from `ir.values`:
 *      promote     -> +weight
 *      subordinate -> -weight
 *  - Compute weighted dot-product cosine similarity against each worldview's value vector
 *    (weight 0.80) + operator overlap ratio (weight 0.20).
 *  - Keep top 3 worldviews with strictly positive similarity and normalize their
 *    positive scores to integer percentages summing to 100%.
 *  - Return the exact matching values & operators for full inspectability.
 */
export function scoreWorldviewMix(ir, worldviews = WORLDVIEWS) {
  const irValues = Array.isArray(ir?.values) ? ir.values : [];
  const irOps = new Set((Array.isArray(ir?.operators) ? ir.operators : []).map((o) => o.op));

  if (!irValues.length && !irOps.size) {
    return {
      method: 'deterministic_value_operator_cosine_v1',
      matches: [],
      note: 'Not enough canonical values or operators extracted to compute a worldview mix.',
    };
  }

  // Build signed IR value map
  const irVec = {};
  let irNormSq = 0;
  for (const v of irValues) {
    const signed = v.polarity === 'subordinate' ? -v.weight : v.weight;
    irVec[v.key] = signed;
    irNormSq += signed * signed;
  }
  const irNorm = Math.sqrt(irNormSq) || 1;

  const scored = [];
  const opposed = [];
  for (const wv of worldviews) {
    const wvVals = wv.values || {};
    let dot = 0;
    let wvNormSq = 0;
    const matchedValues = [];
    const clashingValues = [];

    for (const [k, wvWeight] of Object.entries(wvVals)) {
      wvNormSq += wvWeight * wvWeight;
      if (k in irVec) {
        const contrib = irVec[k] * wvWeight;
        dot += contrib;
        if (contrib > 0) {
          matchedValues.push({
            key: k,
            label: CANONICAL_VALUE_MAP[k]?.label || k,
            polarity: irVec[k] >= 0 ? 'promote' : 'subordinate',
            contribution: Number(contrib.toFixed(3)),
          });
        } else if (contrib < 0) {
          clashingValues.push({
            key: k,
            label: CANONICAL_VALUE_MAP[k]?.label || k,
            passagePolarity: irVec[k] >= 0 ? 'promote' : 'subordinate',
            traditionPolarity: wvWeight >= 0 ? 'promote' : 'subordinate',
            conflict: Number(Math.abs(contrib).toFixed(3)),
          });
        }
      }
    }
    const wvNorm = Math.sqrt(wvNormSq) || 1;
    const valueCosine = irNormSq > 0 ? dot / (irNorm * wvNorm) : 0;

    const wvOps = Array.isArray(wv.operators) ? wv.operators : [];
    const matchedOperators = wvOps.filter((op) => irOps.has(op));
    const opScore = irOps.size > 0 && wvOps.length > 0
      ? matchedOperators.length / Math.max(irOps.size, 2)
      : 0;

    // Only count operator bonus when value alignment is meaningfully positive
    const rawScore = valueCosine > SCORING_CONFIG.minValueCosineForOpBonus
      ? valueCosine * SCORING_CONFIG.valueWeight + Math.min(1, opScore) * SCORING_CONFIG.operatorWeight
      : 0;

    clashingValues.sort((a, b) => b.conflict - a.conflict);

    // Abstention floor: reject weak noise so low-fit passages don't inflate to 100%
    if (rawScore >= SCORING_CONFIG.abstentionFloor) {
      matchedValues.sort((a, b) => b.contribution - a.contribution);
      scored.push({
        id: wv.id,
        name: wv.name,
        shortName: wv.shortName,
        color: wv.color,
        tagline: wv.tagline,
        rawScore: Number(rawScore.toFixed(4)),
        matchedValues: matchedValues.slice(0, 4),
        clashingValues: clashingValues.slice(0, 3),
        matchedOperators,
      });
    } else if (valueCosine <= -SCORING_CONFIG.abstentionFloor && clashingValues.length > 0) {
      opposed.push({
        id: wv.id,
        name: wv.name,
        shortName: wv.shortName,
        color: wv.color,
        tagline: wv.tagline,
        oppositionScore: Number(Math.abs(valueCosine).toFixed(4)),
        clashingValues: clashingValues.slice(0, 4),
      });
    }
  }

  scored.sort((a, b) => b.rawScore - a.rawScore);
  opposed.sort((a, b) => b.oppositionScore - a.oppositionScore);
  const topOpposites = opposed.slice(0, 2);
  const top = scored.slice(0, 3);
  if (!top.length) {
    return {
      method: 'deterministic_value_operator_cosine_v1',
      fitStrength: 'none',
      matches: [],
      opposites: topOpposites,
      note: 'No strong positive alignment with current worldview models.',
    };
  }

  const bestRaw = top[0].rawScore;
  const fitStrength = bestRaw >= SCORING_CONFIG.strongFitThreshold
    ? 'strong'
    : bestRaw >= SCORING_CONFIG.moderateFitThreshold
      ? 'moderate'
      : 'weak';
  const isWeakMatch = bestRaw < SCORING_CONFIG.strongFitThreshold;
  const diagnosticNote = isWeakMatch
    ? `No strong worldview match in reference library (max raw ${bestRaw.toFixed(2)}). Nearest available reference models shown.`
    : null;

  // Normalize top 3 raw scores to integer percentages summing to 100
  const totalRaw = top.reduce((acc, m) => acc + m.rawScore, 0);
  let remaining = 100;
  const matches = top.map((m, idx) => {
    const pct = idx === top.length - 1
      ? Math.max(1, remaining)
      : Math.max(1, Math.round((m.rawScore / totalRaw) * 100));
    remaining -= pct;
    return { ...m, percent: pct };
  });

  // Guard against rounding pushing the last item slightly off
  const sum = matches.reduce((s, m) => s + m.percent, 0);
  if (sum !== 100 && matches.length > 0) {
    matches[0].percent += (100 - sum);
  }

  // Build a deterministic compositional summary ("Reads like X, with Y core traits")
  const primaryMatch = matches[0];
  const primaryModel = worldviews.find((w) => w.id === primaryMatch.id);
  const primaryVals = primaryModel?.values || {};
  const secondaryMatch =
    matches[1] &&
    matches[1].rawScore >= SCORING_CONFIG.moderateFitThreshold &&
    primaryMatch.rawScore - matches[1].rawScore <= 0.14
      ? matches[1]
      : null;

  const extraTraits = irValues
    .filter((v) => v.weight >= 0.55 && !(v.key in primaryVals))
    .slice(0, 3)
    .map((v) => ({
      key: v.key,
      label: CANONICAL_VALUE_MAP[v.key]?.label || v.label || v.key,
      polarity: v.polarity,
    }));

  const divergentTraits = (primaryMatch.clashingValues || []).slice(0, 2);

  const compParts = [];
  if (secondaryMatch) {
    compParts.push(`Reads like ${primaryMatch.name} blended with ${secondaryMatch.name}`);
  } else {
    compParts.push(`Reads like ${primaryMatch.name}`);
  }
  const traitNotes = [];
  if (extraTraits.length > 0) {
    traitNotes.push(
      `with ${extraTraits.map((t) => `${t.label} ${t.polarity === 'promote' ? '↑' : '↓'}`).join(', ')}`,
    );
  }
  if (divergentTraits.length > 0) {
    traitNotes.push(
      `pulling away on ${divergentTraits.map((t) => t.label).join(', ')}`,
    );
  }
  const composition = {
    baseId: primaryMatch.id,
    baseName: primaryMatch.name,
    secondaryId: secondaryMatch?.id || null,
    secondaryName: secondaryMatch?.name || null,
    extraTraits,
    divergentTraits,
    summary: traitNotes.length > 0
      ? `${compParts[0]} — ${traitNotes.join('; ')}.`
      : `${compParts[0]}.`,
  };

  return {
    method: 'deterministic_value_operator_cosine_v1',
    fitStrength,
    isWeakMatch,
    diagnosticNote,
    composition,
    matches,
    opposites: topOpposites,
    note: 'Computed deterministically from canonical value alignment (85%) and cognitive operator overlap (15%).',
  };
}

function trimToBudget(str, maxLen) {
  const s = String(str || '').trim();
  if (s.length <= maxLen) return s;
  if (maxLen <= 1) return s.slice(0, maxLen);
  return `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Format a compact `@dogmaticon` social-ready summary strictly within `maxChars` (default 280).
 */
export function formatCompactBreakdown(ir, mix, { shareUrl = null, maxChars = 280 } = {}) {
  const mixLine = mix?.matches?.length
    ? mix.matches.map((m) => `${m.percent}% ${m.name}`).join(' · ')
    : null;
  const header = mixLine ? 'This post is:' : (ir?.title ? `${ir.title}:` : 'Belief breakdown:');
  const hidden = (ir?.axioms || []).find((a) => a.provenance === 'reconstructed_assumption') || ir?.axioms?.[0];
  const footer = shareUrl ? `Receipts: ${shareUrl}` : null;

  // Assemble with strict character budgeting (never exceed 280 chars for X/Twitter)
  const coreLines = [header];
  if (mixLine) coreLines.push(mixLine);

  const reservedFooter = footer ? footer.length + 1 : 0;
  let current = coreLines.join('\n');

  if (hidden?.claim) {
    const budgetForAxiom = maxChars - current.length - reservedFooter - 1;
    if (budgetForAxiom > 24) {
      const prefix = 'Hidden axiom: ';
      const claimText = trimToBudget(hidden.claim, budgetForAxiom - prefix.length);
      current = `${current}\n${prefix}${claimText}`;
    }
  }

  if (ir?.verdict) {
    const budgetForVerdict = maxChars - current.length - reservedFooter - 1;
    if (budgetForVerdict > 20) {
      const verdictText = trimToBudget(ir.verdict, budgetForVerdict - 2);
      current = `${current}\n— ${verdictText}`;
    }
  }

  if (footer) {
    const remaining = maxChars - footer.length - 1;
    if (current.length > remaining) {
      current = trimToBudget(current, remaining);
    }
    current = `${current}\n${footer}`;
  }

  return trimToBudget(current, maxChars);
}

/**
 * Normalize a structured TRANSFORM result (e.g. "make this into a communist manifesto").
 */
export function normalizeTransformResult(raw = {}, instruction = '') {
  const keptOperators = (Array.isArray(raw.keptOperators) ? raw.keptOperators : [])
    .map((op) => String(op || '').trim().toUpperCase())
    .filter((op) => VALID_OPERATOR_IDS.has(op))
    .slice(0, 4);

  const axiomFlipRaw = raw.axiomFlip || {};
  const from = cleanStr(axiomFlipRaw.from || axiomFlipRaw.original, 180);
  const to = cleanStr(axiomFlipRaw.to || axiomFlipRaw.swapped, 180);

  return {
    instruction: cleanStr(instruction, 160) || 'Perspective Transform',
    targetLens: cleanStr(raw.targetLens, 80) || cleanStr(instruction, 80) || 'Transformed Worldview',
    transformedText: cleanStr(raw.transformedText || raw.rewritten || raw.text, 600) || '',
    keptOperators,
    axiomFlip: from || to ? { from: from || 'Original premise', to: to || 'Transplanted premise' } : null,
    fractureNote: cleanStr(raw.fractureNote, 220) || null,
    verdict: cleanStr(raw.verdict, 180) || null,
  };
}

/**
 * Format a compact `@dogmaticon` TRANSFORM reply strictly within `maxChars` (default 280).
 */
export function formatTransformReply(transform, { shareUrl = null, maxChars = 280 } = {}) {
  const body = String(transform?.transformedText || '').trim();
  const tag = transform?.targetLens ? `[${transform.targetLens}]` : '[Transform]';
  const footerParts = [];
  if (transform?.verdict) footerParts.push(`— ${transform.verdict}`);
  if (shareUrl) footerParts.push(shareUrl);

  const linkLine = shareUrl ? `IR: ${shareUrl}` : '';
  const reservedLink = linkLine ? linkLine.length + 1 : 0;

  // Give the transformed text priority so the joke/insight lands cleanly
  const maxBody = Math.max(80, maxChars - reservedLink - tag.length - 3);
  let out = `${tag} ${trimToBudget(body, maxBody)}`;

  if (transform?.verdict) {
    const verdictBudget = maxChars - out.length - reservedLink - 3;
    if (verdictBudget > 22) {
      out = `${out}\n— ${trimToBudget(transform.verdict, verdictBudget)}`;
    }
  }

  if (linkLine) {
    const remaining = maxChars - linkLine.length - 1;
    if (out.length > remaining) {
      out = trimToBudget(out, remaining);
    }
    out = `${out}\n${linkLine}`;
  }

  return trimToBudget(out, maxChars);
}
