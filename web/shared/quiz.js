/**
 * Quick Dogma (v1.0.0) — Zero-Runtime-Inference Philosophical Inquiry Engine.
 *
 * Design invariants:
 *  - Pre-compiled 21-value choice vectors (subordination attenuated vs. rejection).
 *  - Preserves 3 independent dimensions: values, foundational axioms, and epistemic orientation.
 *  - Stable semantic answer IDs + deterministic URL encoding for zero-account sharing & Dogma Battle.
 *  - Uses calibrated Qualitative Proximity Bands (never misleading cosine-as-percentage labels).
 */
import quizData from './quizData.json' with { type: 'json' };
import {
  CANONICAL_VALUES,
  CANONICAL_VALUE_MAP,
  WORLDVIEWS,
  getProximityBand,
  positiveAnchoredSimilarity,
  valueVectorCosine,
} from './worldviews.js';

export const QUIZ_VERSION = quizData.quizVersion || '1.0.0';
export const QUIZ_SCORING_VERSION = quizData.scoringVersion || '1.0.0';
export const QUIZ_QUESTIONS = quizData.questions || [];

const ARCHETYPE_BY_FOUNDATIONAL = {
  'stoicism': { title: 'The Iron Stoic', portrait: 'You anchor your dignity in what you can govern—character, clarity, and composure—even when outcomes turn hostile.' },
  'epicureanism': { title: 'The Tranquil Sage', portrait: 'You measure a good life by quiet sufficiency, steady friendship, and freedom from artificial status games.' },
  'virtue-ethics': { title: 'The Craftsperson of Character', portrait: 'You believe excellence is practiced into existence—neither cold rules nor passive comfort can substitute for lived wisdom.' },
  'utilitarianism': { title: 'The Consequentialist Architect', portrait: 'You judge principles by the real suffering they prevent and the human welfare they actually deliver.' },
  'kantian-deontology': { title: 'The Principled Moralist', portrait: 'You hold that some lines cannot be crossed for any payoff—persons are ends in themselves, never instruments.' },
  'agape-compassion': { title: 'The Radical Merciful', portrait: 'You refuse to let retribution or calculation dictate human worth; compassion outranks keeping score.' },
  'honor-culture': { title: 'The Fierce Loyal', portrait: 'You prize courage, accountability, and standing up for your own over soft accommodation or abstract detachment.' },
  'cynicism': { title: 'The Blunt Iconoclast', portrait: 'You puncture status theater and polite illusions, preferring austere independence over comfortable conformity.' },
  'nietzscheanism': { title: 'The Self-Overcomer', portrait: 'You would rather strive for rare greatness and create your own standard than settle into a safe, average script.' },
  'cyrenaic-hedonism': { title: 'The Vivid Vitalist', portrait: 'You trust lived intensity and direct joy over deferred abstractions or joyless self-denial.' },
  'classical-theism': { title: 'The Reverent Steward', portrait: 'You see human life as nested inside a larger sacred order that humbles pride and anchors moral duty.' },
  'classical-realism': { title: 'The Order Seeker', portrait: 'You believe beauty, truth, and rightness are real features of the world—not merely convenient stories we invent.' },
  'buddhist-detachment': { title: 'The Lucid Witness', portrait: 'You meet intensity with clear seeing and compassion, recognizing how clinging turns desire into suffering.' },
  'taoism': { title: 'The Unforced Naturalist', portrait: 'You distrust brittle control and frantic optimization, preferring alignment with natural limits and quiet balance.' },
  'nihilism': { title: 'The Unflinching Realist', portrait: 'You strip away cosmic guarantees and inherited scripts, refusing to lean on comforting fictions.' },
  'existentialism': { title: 'The Defiant Author', portrait: 'You would rather wrestle with an uncertain freedom and author your own meaning than surrender to a comfortable illusion.' },
  'absurdism': { title: 'The Joyful Rebel', portrait: 'Even without cosmic guarantees, you answer the silence of the universe with fierce presence, freedom, and vitality.' },
  'romanticism': { title: 'The Aesthetic Witness', portrait: 'You guard beauty, imagination, and human depth against anything that reduces life to cold efficiency.' },
  'confucianism': { title: 'The Relational Steward', portrait: 'You ground ethics in concrete loyalty, cultivated character, and the obligations that bind families and communities.' },
  'analytic-rationalism': { title: 'The First-Principles Skeptic', portrait: 'You follow evidence and logical coherence wherever they lead—even when truth costs you comfort.' },
  'pragmatism': { title: 'The Experimentalist', portrait: 'You treat ideas as working instruments tested by lived consequences, revising cleanly when reality pushes back.' },
  'pyrrhonian-skepticism': { title: 'The Suspended Inquirer', portrait: 'You resist premature certainty, finding quiet freedom in holding competing claims open without dogma.' },
  'secular-humanism': { title: 'The Civic Humanist', portrait: 'You combine empirical reason with universal human dignity—building a fairer world without waiting for cosmic authority.' },
};

const EPISTEMIC_LABELS = {
  rationalist: { label: 'Principled Reason', desc: 'Tests commitments by logical coherence and universalizable rules.' },
  empiricist: { label: 'Empirical Reality-Testing', desc: 'Anchors beliefs in observable evidence and verifiable outcomes.' },
  pragmatist: { label: 'Lived Consequences', desc: 'Evaluates convictions by how they hold up in practice and trade-offs.' },
  experiential: { label: 'Direct Lived Depth', desc: 'Trusts conscious experience, authenticity, and felt human stakes.' },
  traditionalist: { label: 'Inherited Wisdom', desc: 'Respects durable customs, memory, and time-tested moral order.' },
  skeptical: { label: 'Suspended Inquiry', desc: 'Questions hidden premises and resists brittle finality.' },
};

const AXIOM_LABELS = {
  metaphysical_realism: 'Reality outranks subjective illusion',
  experiential_value: 'Conscious experience is the bedrock of value',
  vitalism: 'Intensity and struggle generate meaning',
  ataraxia: 'Tranquility and sufficiency beat turbulent peaks',
  deontic_purpose: 'Duty and contribution outrank personal feeling',
  intentional_aesthetics: 'Beauty requires human intention and craft',
  experiential_aesthetics: 'Beauty resides in experience, regardless of origin',
  unconditional_dignity: 'Mercy is unconditional, not earned',
  retributive_desert: 'Accountability requires owning harm before mercy',
  restorative_justice: 'Restitution bridges justice and reconciliation',
  relational_partiality: 'Concrete duties to close bonds come first',
  impartial_universalism: 'Every human life counts equally regardless of proximity',
  compatibilism: 'Predictable choices remain morally ours',
  hard_determinism: 'Fixed causes dissolve retributive moral blame',
  moral_realism: 'Right and wrong exist independently of observers',
  existential_self_legislation: 'Meaning exists because we choose to uphold it',
  sentient_consequentialism: 'Morality exists solely for conscious beings',
  transcendent_order: 'Reverence for sacred order binds human action',
  non_coercion: 'Freedom remains inviolable even when misused',
  welfare_consequentialism: 'Collective safety can justify restricting liberty',
  egalitarian_floor: 'Relieving guaranteed hardship outranks backing peaks',
  asymmetric_excellence: 'Rare breakthroughs justify unequal concentration',
  intrinsic_worth: 'Existence has value without needing output',
  perfectionist_duty: 'We owe it to ourselves to test our capacities',
  epistemic_primacy: 'Truth comes first even at the cost of happiness',
  epoche_suspension: 'Withholding assent beats brittle certainty',
  promethean_progress: 'Humanity should conquer natural limits and expand',
  ecological_stewardship: 'Civilization must live modestly within natural limits',
  contemplative_telos: 'Wisdom and beauty outrank endless material speed',
  solidarity_priority: 'Universal fairness on Earth precedes grand expansion',
};

/**
 * Encode a 12-question answer map into a compact 12-char URL-safe code (0-3 per question, '-' if unanswered).
 */
export function encodeQuizAnswers(answersByQuestionId = {}) {
  return QUIZ_QUESTIONS.map((q) => {
    const choiceId = answersByQuestionId[q.id];
    const idx = q.choices.findIndex((c) => c.id === choiceId);
    return idx >= 0 ? String(idx) : '-';
  }).join('');
}

export function decodeQuizAnswers(code = '') {
  const s = String(code || '').trim();
  if (s.length !== QUIZ_QUESTIONS.length) return null;
  const out = {};
  for (let i = 0; i < QUIZ_QUESTIONS.length; i += 1) {
    const ch = s[i];
    if (ch === '-') continue;
    const idx = Number(ch);
    const q = QUIZ_QUESTIONS[i];
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.choices.length) return null;
    out[q.id] = q.choices[idx].id;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * Deterministically score a completed (or partial) Quick Dogma submission at $0 runtime cost.
 */
export function scoreQuickDogma(answersByQuestionId = {}) {
  const selected = [];
  for (const q of QUIZ_QUESTIONS) {
    const cid = answersByQuestionId[q.id];
    if (!cid) continue;
    const choice = q.choices.find((c) => c.id === cid);
    if (choice) selected.push({ question: q, choice });
  }

  if (selected.length === 0) return null;

  // 1. Aggregate 21-value vector (mean across answered dilemmas)
  const valueVector = {};
  const sacrificeCounts = {};
  for (const { key } of CANONICAL_VALUES) {
    const sum = selected.reduce((acc, { choice }) => acc + Number(choice.values?.[key] || 0), 0);
    valueVector[key] = Number((sum / selected.length).toFixed(3));
  }
  for (const { choice } of selected) {
    for (const sk of choice.willing_to_sacrifice || []) {
      sacrificeCounts[sk] = (sacrificeCounts[sk] || 0) + 1;
    }
  }

  // 2. Match against 42-Dogma Two-Tier Graph (Foundational & Ideological)
  const scorePool = (tier) => WORLDVIEWS
    .filter((w) => w.tier === tier)
    .map((w) => {
      const score = Number(positiveAnchoredSimilarity(valueVector, w.values).toFixed(3));
      const band = getProximityBand(score);
      const departures = CANONICAL_VALUES
        .map(({ key, label }) => ({
          key,
          label,
          user: valueVector[key] || 0,
          dogma: Number(w.values[key] || 0),
          diff: Number(((valueVector[key] || 0) - Number(w.values[key] || 0)).toFixed(2)),
        }))
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
        .slice(0, 3);
      return {
        id: w.id,
        name: w.name,
        shortName: w.shortName,
        tagline: w.tagline,
        color: w.color,
        score,
        band: band.label,
        bandId: band.id,
        departures,
      };
    })
    .sort((a, b) => b.score - a.score);

  const foundational = scorePool('foundational');
  const ideological = scorePool('ideological');
  const primary = foundational[0];
  const secondary = foundational[1];

  // Sharpest philosophical foil (lowest raw cosine among foundational dogmas)
  const foilDogma = WORLDVIEWS
    .filter((w) => w.tier === 'foundational' && w.id !== primary.id)
    .map((w) => ({
      id: w.id,
      name: w.name,
      shortName: w.shortName,
      tagline: w.tagline,
      cosine: Number(valueVectorCosine(valueVector, w.values).toFixed(3)),
    }))
    .sort((a, b) => a.cosine - b.cosine)[0];

  // 3. Prioritized vs. Willing-to-Sacrifice values
  const prioritizedValues = CANONICAL_VALUES
    .map(({ key, label, desc }) => ({ key, label, desc, weight: valueVector[key] || 0 }))
    .filter((v) => v.weight >= 0.14)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);

  const sacrificedValues = CANONICAL_VALUES
    .map(({ key, label, desc }) => ({
      key,
      label,
      desc,
      weight: valueVector[key] || 0,
      count: sacrificeCounts[key] || 0,
    }))
    .filter((v) => v.count > 0 || v.weight <= -0.14)
    .sort((a, b) => (b.count * 0.4 - b.weight) - (a.count * 0.4 - a.weight))
    .slice(0, 3);

  // 4. Independent Dimension 2: Foundational Axioms
  const axiomList = [];
  for (const { choice } of selected) {
    for (const ax of choice.axioms || []) {
      if (!axiomList.find((x) => x.id === ax)) {
        axiomList.push({ id: ax, label: AXIOM_LABELS[ax] || ax.replace(/_/g, ' ') });
      }
    }
  }

  // 5. Independent Dimension 3: Epistemic Orientation
  const epCounts = {};
  for (const { choice } of selected) {
    for (const ep of choice.epistemics || []) {
      epCounts[ep] = (epCounts[ep] || 0) + 1;
    }
  }
  const epistemicProfile = Object.entries(epCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({
      id,
      count,
      label: EPISTEMIC_LABELS[id]?.label || id,
      desc: EPISTEMIC_LABELS[id]?.desc || '',
    }));

  // 6. Commitment style (neutral, non-pejorative)
  const styleCounts = { unconditional: 0, conditional: 0, premise_reject: 0, skeptical: 0 };
  for (const { choice } of selected) {
    if (choice.style in styleCounts) styleCounts[choice.style] += 1;
  }
  const uncondRatio = styleCounts.unconditional / selected.length;
  const skepRatio = (styleCounts.skeptical + styleCounts.premise_reject) / selected.length;
  const commitmentStyle = skepRatio >= 0.33
    ? { id: 'investigative', label: 'Premise-Questioning', desc: 'Frequently challenges hidden assumptions or withholds premature assent.' }
    : uncondRatio >= 0.72
      ? { id: 'categorical', label: 'Clear-Line Conviction', desc: 'Tends toward firm, non-negotiable principles across dilemmas.' }
      : { id: 'contextual', label: 'Scoped & Conditional', desc: 'Holds clear core values while weighing thresholds and context.' };

  // 7. Unresolved question / domain tension
  const top1 = prioritizedValues[0]?.label || 'Freedom';
  const top2 = prioritizedValues[1]?.label || 'Duty';
  const sac1 = sacrificedValues[0]?.label || 'Comfort';
  const unresolvedQuestion = primary && secondary && (primary.score - secondary.score) < 0.08
    ? `You sit right between ${primary.name} and ${secondary.name}. When ${top1.toLowerCase()} collides with ${top2.toLowerCase()}, which one actually gives way first?`
    : `You consistently elevate ${top1.toLowerCase()} and are willing to sacrifice ${sac1.toLowerCase()} for it. Under what real-world pressure would you reverse that priority?`;

  const baseArchetype = ARCHETYPE_BY_FOUNDATIONAL[primary.id] || {
    title: `The ${primary.shortName}`,
    portrait: primary.tagline,
  };

  return {
    quizVersion: QUIZ_VERSION,
    scoringVersion: QUIZ_SCORING_VERSION,
    answeredCount: selected.length,
    totalQuestions: QUIZ_QUESTIONS.length,
    shareCode: encodeQuizAnswers(answersByQuestionId),
    archetype: {
      ...baseArchetype,
      commitmentStyle,
    },
    valueVector,
    foundational: foundational.slice(0, 4),
    ideological: ideological.slice(0, 3),
    foil: foilDogma,
    prioritizedValues,
    sacrificedValues,
    axioms: axiomList.slice(0, 6),
    epistemicProfile,
    unresolvedQuestion,
    examinePrompt: `${baseArchetype.portrait} Yet I am also drawn to ${secondary?.name || 'competing principles'}. ${unresolvedQuestion}`,
  };
}

/**
 * Dogma Battle: direct shared-dilemma comparison between two quiz submissions.
 */
export function compareQuizSubmissions(answersA = {}, answersB = {}) {
  const resA = scoreQuickDogma(answersA);
  const resB = scoreQuickDogma(answersB);
  if (!resA || !resB) return null;

  const cosine = Number(valueVectorCosine(resA.valueVector, resB.valueVector).toFixed(3));
  const disagreements = [];
  const agreements = [];

  for (const q of QUIZ_QUESTIONS) {
    const cA = q.choices.find((c) => c.id === answersA[q.id]);
    const cB = q.choices.find((c) => c.id === answersB[q.id]);
    if (!cA || !cB) continue;
    if (cA.id === cB.id) {
      agreements.push({ questionId: q.id, title: q.title, choice: cA.text });
    } else {
      const dist = Number((1 - valueVectorCosine(cA.values || {}, cB.values || {})).toFixed(3));
      disagreements.push({
        questionId: q.id,
        title: q.title,
        subtitle: q.subtitle,
        scenario: q.scenario,
        choiceA: cA.text,
        choiceB: cB.text,
        distance: dist,
      });
    }
  }
  disagreements.sort((a, b) => b.distance - a.distance);

  const valueDiffs = CANONICAL_VALUES
    .map(({ key, label }) => ({
      key,
      label,
      a: resA.valueVector[key] || 0,
      b: resB.valueVector[key] || 0,
      diff: Number(Math.abs((resA.valueVector[key] || 0) - (resB.valueVector[key] || 0)).toFixed(2)),
    }))
    .sort((x, y) => y.diff - x.diff);

  return {
    comparisonType: 'direct_shared_dilemma',
    resA,
    resB,
    cosine,
    band: getProximityBand(cosine).label,
    agreements,
    sharpestDisagreements: disagreements.slice(0, 4),
    topDivergentValues: valueDiffs.slice(0, 4),
    topSharedValues: valueDiffs.filter((v) => v.a > 0.12 && v.b > 0.12).sort((x, y) => (y.a + y.b) - (x.a + x.b)).slice(0, 4),
  };
}
