/**
 * Quick Dogma (v1.0.0) — Zero-Runtime-Inference Philosophical Inquiry Engine.
 *
 * Design invariants:
 *  - Pre-compiled 21-value choice vectors (subordination attenuated vs. rejection).
 *  - Preserves 3 independent dimensions: values, foundational axioms, and epistemic orientation.
 *  - Memorable, evocative Archetypes paired with illustrated plates & hybrid cluster detection.
 *  - Answer-level Unresolved Tensions derived from genuine philosophical friction (never synthetic virtue-vs-justice pairs).
 *  - Stable semantic answer IDs + deterministic URL encoding for zero-account sharing & Dogma Battle.
 */
import quizData from './quizData.json' with { type: 'json' };
import {
  CANONICAL_VALUES,
  WORLDVIEWS,
  getProximityBand,
  positiveAnchoredSimilarity,
  valueVectorCosine,
} from './worldviews.js';

export const QUIZ_VERSION = quizData.quizVersion || '1.0.0';
export const QUIZ_SCORING_VERSION = quizData.scoringVersion || '1.0.0';
export const QUIZ_QUESTIONS = quizData.questions || [];

const ARCHETYPE_BY_FOUNDATIONAL = {
  'stoicism': {
    title: 'The Citadel Within',
    portrait: 'You anchor your dignity in what you can govern—character, clarity, and composure—even when outcomes turn hostile.',
    plate: '/images/dogmas/stoicism.webp',
    thinker: { name: 'Marcus Aurelius', era: '121–180 CE', specimenId: 'marcus-aurelius', dogmaId: 'stoicism', image: '/images/dogmas/stoicism.webp' },
  },
  'epicureanism': {
    title: 'The Quiet Garden',
    portrait: 'You measure a good life by quiet sufficiency, steady friendship, and freedom from artificial status games.',
    plate: '/images/dogmas/epicureanism.webp',
    thinker: { name: 'Epicurus', era: '341–270 BCE', specimenId: null, dogmaId: 'epicureanism', image: '/images/dogmas/epicureanism.webp' },
  },
  'virtue-ethics': {
    title: 'The Sculptor of Self',
    portrait: 'You believe excellence is practiced into existence—neither cold rules nor passive comfort can substitute for lived wisdom.',
    plate: '/images/dogmas/virtue-ethics.webp',
    thinker: { name: 'Aristotle', era: '384–322 BCE', specimenId: null, dogmaId: 'virtue-ethics', image: '/images/dogmas/virtue-ethics.webp' },
  },
  'utilitarianism': {
    title: 'The Great Weigher',
    portrait: 'You judge principles by the real suffering they prevent and the human welfare they actually deliver.',
    plate: '/images/dogmas/utilitarianism.webp',
    thinker: { name: 'John Stuart Mill', era: '1806–1873', specimenId: null, dogmaId: 'utilitarianism', image: '/images/dogmas/utilitarianism.webp' },
  },
  'kantian-deontology': {
    title: 'The Unbending Compass',
    portrait: 'You hold that some lines cannot be crossed for any payoff—persons are ends in themselves, never instruments.',
    plate: '/images/plates/archetype-kantian.jpg',
    thinker: { name: 'Immanuel Kant', era: '1724–1804', specimenId: null, dogmaId: 'kantian-deontology', image: '/images/plates/archetype-kantian.jpg' },
  },
  'agape-compassion': {
    title: 'The Open Hand',
    portrait: 'You refuse to let retribution or calculation dictate human worth; compassion outranks keeping score.',
    plate: '/images/dogmas/agape-compassion.webp',
    thinker: { name: 'Pope Francis', era: '2013–2025', specimenId: 'pope-francis', dogmaId: 'agape-compassion', image: '/images/dogmas/agape-compassion.webp' },
  },
  'honor-culture': {
    title: 'The Oathkeeper',
    portrait: 'You prize courage, accountability, and standing up for your own over soft accommodation or abstract detachment.',
    plate: '/images/dogmas/honor-culture.webp',
    thinker: { name: 'Niccolò Machiavelli', era: '1469–1527', specimenId: null, dogmaId: 'honor-culture', image: '/images/portraits/machiavelli.webp' },
  },
  'cynicism': {
    title: 'The Lantern in Daylight',
    portrait: 'You puncture status theater and polite illusions, preferring austere independence over comfortable conformity.',
    plate: '/images/dogmas/cynicism.webp',
    thinker: { name: 'Diogenes of Sinope', era: '412–323 BCE', specimenId: null, dogmaId: 'cynicism', image: '/images/dogmas/cynicism.webp' },
  },
  'nietzscheanism': {
    title: 'The Fire-Bringer',
    portrait: 'You would rather strive for rare greatness and forge your own standard than settle into a safe, average script.',
    plate: '/images/plates/archetype-nietzschean.jpg',
    thinker: { name: 'Friedrich Nietzsche', era: '1844–1900', specimenId: null, dogmaId: 'nietzscheanism', image: '/images/plates/archetype-nietzschean.jpg' },
  },
  'cyrenaic-hedonism': {
    title: 'The Bright Flame',
    portrait: 'You trust lived intensity and direct joy over deferred abstractions or joyless self-denial.',
    plate: '/images/plates/quiz-02-calm-storm.jpg',
    thinker: { name: 'Aristippus', era: '435–356 BCE', specimenId: null, dogmaId: 'cyrenaic-hedonism', image: '/images/plates/quiz-02-calm-storm.jpg' },
  },
  'classical-theism': {
    title: 'The Cathedral Keeper',
    portrait: 'You see human life as nested inside a larger sacred order that humbles pride and anchors moral duty.',
    plate: '/images/dogmas/classical-realism.webp',
    thinker: { name: 'Thomas Aquinas', era: '1225–1274', specimenId: null, dogmaId: 'classical-theism', image: '/images/dogmas/classical-realism.webp' },
  },
  'classical-realism': {
    title: 'The Architect of Order',
    portrait: 'You believe beauty, truth, and rightness are real features of the world—not merely convenient stories we invent.',
    plate: '/images/dogmas/classical-realism.webp',
    thinker: { name: 'Socrates', era: '470–399 BCE', specimenId: null, dogmaId: 'classical-realism', image: '/images/portraits/socrates.webp' },
  },
  'buddhist-detachment': {
    title: 'The Still Water',
    portrait: 'You meet intensity with clear seeing and compassion, recognizing how clinging turns desire into suffering.',
    plate: '/images/dogmas/buddhist-detachment.webp',
    thinker: { name: 'Nāgārjuna', era: 'c. 150–250 CE', specimenId: null, dogmaId: 'buddhist-detachment', image: '/images/dogmas/buddhist-detachment.webp' },
  },
  'taoism': {
    title: 'The Uncarved Block',
    portrait: 'You distrust brittle control and frantic optimization, preferring alignment with natural limits and quiet balance.',
    plate: '/images/dogmas/taoism.webp',
    thinker: { name: 'Laozi', era: '6th c. BCE', specimenId: null, dogmaId: 'taoism', image: '/images/dogmas/taoism.webp' },
  },
  'nihilism': {
    title: 'The Clear Void',
    portrait: 'You strip away cosmic guarantees and inherited scripts, refusing to lean on comforting fictions.',
    plate: '/images/dogmas/nihilism.webp',
    thinker: { name: 'Arthur Schopenhauer', era: '1788–1860', specimenId: null, dogmaId: 'nihilism', image: '/images/dogmas/nihilism.webp' },
  },
  'existentialism': {
    title: 'The Defiant Author',
    portrait: 'You would rather wrestle with an uncertain freedom and author your own meaning than surrender to a comfortable illusion.',
    plate: '/images/dogmas/existentialism.webp',
    thinker: { name: 'Simone de Beauvoir', era: '1908–1986', specimenId: null, dogmaId: 'existentialism', image: '/images/dogmas/existentialism.webp' },
  },
  'absurdism': {
    title: 'The Happy Sisyphus',
    portrait: 'Even without cosmic guarantees, you answer the silence of the universe with fierce presence, freedom, and joy.',
    plate: '/images/plates/archetype-absurdist.jpg',
    thinker: { name: 'Albert Camus', era: '1913–1960', specimenId: null, dogmaId: 'absurdism', image: '/images/plates/archetype-absurdist.jpg' },
  },
  'romanticism': {
    title: 'The Wild Aesthetic',
    portrait: 'You guard beauty, imagination, and human depth against anything that reduces life to cold efficiency.',
    plate: '/images/dogmas/romanticism.webp',
    thinker: { name: 'Oscar Wilde', era: '1854–1900', specimenId: null, dogmaId: 'romanticism', image: '/images/dogmas/romanticism.webp' },
  },
  'confucianism': {
    title: 'The Keeper of Ties',
    portrait: 'You ground ethics in concrete loyalty, cultivated character, and the obligations that bind families and communities.',
    plate: '/images/dogmas/confucianism.webp',
    thinker: { name: 'Confucius', era: '551–479 BCE', specimenId: null, dogmaId: 'confucianism', image: '/images/dogmas/confucianism.webp' },
  },
  'analytic-rationalism': {
    title: 'The Sharp Razor',
    portrait: 'You follow evidence and logical coherence wherever they lead—even when truth costs you comfort.',
    plate: '/images/dogmas/analytic-rationalism.webp',
    thinker: { name: 'Socrates', era: '470–399 BCE', specimenId: null, dogmaId: 'analytic-rationalism', image: '/images/portraits/socrates.webp' },
  },
  'pragmatism': {
    title: 'The Field-Tester',
    portrait: 'You treat ideas as working instruments tested by lived consequences, revising cleanly when reality pushes back.',
    plate: '/images/dogmas/pragmatism.webp',
    thinker: { name: 'William James', era: '1842–1910', specimenId: null, dogmaId: 'pragmatism', image: '/images/dogmas/pragmatism.webp' },
  },
  'pyrrhonian-skepticism': {
    title: 'The Open Question',
    portrait: 'You resist premature certainty, finding quiet freedom in holding competing claims open without dogma.',
    plate: '/images/plates/quiz-07-last-human.jpg',
    thinker: { name: 'Sextus Empiricus', era: 'c. 160–210 CE', specimenId: null, dogmaId: 'pyrrhonian-skepticism', image: '/images/plates/quiz-07-last-human.jpg' },
  },
  'secular-humanism': {
    title: 'The Civic Torch',
    portrait: 'You combine empirical reason with universal human dignity—building a fairer world without waiting for cosmic authority.',
    plate: '/images/plates/quiz-12-ultimate-ceiling.jpg',
    thinker: { name: 'Frederick Douglass', era: '1818–1895', specimenId: null, dogmaId: 'secular-humanism', image: '/images/portraits/frederick-douglass.webp' },
  },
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
 * Answer-level philosophical tension rules: only fire when the user's ACTUAL
 * selected choices embody a genuine, classic philosophical friction.
 */
const ANSWER_TENSION_RULES = [
  {
    id: 'freedom_vs_obligation',
    match: (ids) => (ids.has('pill_no_freedom') || ids.has('inherit_self'))
      && (ids.has('inherit_strangers') || ids.has('fund_floors') || ids.has('storm_duty') || ids.has('life_duty')),
    question: 'You fiercely guard individual freedom from coercion, yet you also believe we owe demanding obligations to others. At what point does commitment become captivity?',
  },
  {
    id: 'mercy_vs_desert',
    match: (ids) => ids.has('betrayer_mercy') && (ids.has('predict_compatibilist') || ids.has('fund_peaks')),
    question: 'You believe mercy should outrun desert, yet you also hold people strictly accountable for their choices. When does forgiveness stop healing and start excusing?',
  },
  {
    id: 'truth_vs_comfort',
    match: (ids) => (ids.has('illusion_enter') || ids.has('truth_keep'))
      && (ids.has('last_realism') || ids.has('truth_abandon') || ids.has('illusion_reality')),
    question: 'In one dilemma you chose reality even when it hurts, while in another you protected happiness over stark truth. Where does comforting illusion cross your line?',
  },
  {
    id: 'craft_vs_expansion',
    match: (ids) => (ids.has('art_human_craft') || ids.has('last_realism'))
      && (ids.has('destiny_stars') || ids.has('fund_peaks')),
    question: 'You guard irreplaceable human craft and objective beauty, yet you also pull toward limitless technological expansion. What gets lost when progress outpaces human scale?',
  },
  {
    id: 'storm_vs_restraint',
    match: (ids) => ids.has('storm_intensity') && (ids.has('destiny_ecology') || ids.has('life_intrinsic')),
    question: 'For yourself you choose the storm, yet for civilization you ask for calm balance and restraint. Why ask the world for a tranquility you wouldn’t choose personally?',
  },
  {
    id: 'determinism_vs_agency',
    match: (ids) => ids.has('predict_determinist')
      && (ids.has('betrayer_refuse') || ids.has('life_potential') || ids.has('pill_no_freedom')),
    question: 'You doubt that predictable humans truly deserve moral blame, yet you still demand personal freedom and accountability in practice. How do you hold both without flinching?',
  },
  {
    id: 'partiality_vs_universalism',
    match: (ids) => ids.has('inherit_parents') && (ids.has('destiny_equity') || ids.has('fund_floors')),
    question: 'You put concrete loyalty to your own family first, yet at the scale of civilization you prioritize universal equality. Where does the circle of loyalty end and impartial fairness begin?',
  },
  {
    id: 'objective_vs_constructed',
    match: (ids) => ids.has('last_construct') && (ids.has('illusion_reality') || ids.has('truth_abandon')),
    question: 'You treat morality as something that vanishes without conscious observers, yet you treat reality and truth as worth sacrificing happiness for. Why is truth objective if value is not?',
  },
];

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
  const selectedChoiceIds = new Set();
  for (const q of QUIZ_QUESTIONS) {
    const cid = answersByQuestionId[q.id];
    if (!cid) continue;
    const choice = q.choices.find((c) => c.id === cid);
    if (choice) {
      selected.push({ question: q, choice });
      selectedChoiceIds.add(choice.id);
    }
  }

  if (selected.length === 0) return null;

  // 1. Aggregate 21-value vector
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

  // 2. Match against 42-Dogma Two-Tier Graph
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

  // Detect closely clustered affinities (< 0.06 margin) instead of forcing a single rigid label!
  const topMargin = secondary ? Number((primary.score - secondary.score).toFixed(3)) : 1;
  const isClusteredHybrid = Boolean(secondary && topMargin < 0.06);
  const hybridNote = isClusteredHybrid
    ? `Your answers bridge ${primary.name} and ${secondary.name} closely—sitting between two traditions rather than inside a single school.`
    : null;

  // Sharpest philosophical foil
  const foilDogma = WORLDVIEWS
    .filter((w) => w.tier === 'foundational' && w.id !== primary.id)
    .map((w) => {
      const meta = ARCHETYPE_BY_FOUNDATIONAL[w.id];
      return {
        id: w.id,
        name: w.name,
        shortName: w.shortName,
        tagline: w.tagline,
        cosine: Number(valueVectorCosine(valueVector, w.values).toFixed(3)),
        thinker: meta?.thinker || null,
      };
    })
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

  // 6. Commitment style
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

  // 7. Answer-level Unresolved Tension (genuine philosophical friction, never virtue-vs-justice!)
  const matchedTension = ANSWER_TENSION_RULES.find((rule) => rule.match(selectedChoiceIds));
  const sac1 = sacrificedValues[0]?.label || 'comfort';
  const top1 = prioritizedValues[0]?.label || 'truth';
  const unresolvedQuestion = matchedTension
    ? matchedTension.question
    : `You consistently protect ${top1.toLowerCase()} even when it costs ${sac1.toLowerCase()}. What real-world stake would finally force you to reverse that order?`;

  // 8. Philosophical Neighbors (top 3 distinct historical thinkers with portraits/plates & Atlas links)
  const philosophicalNeighbors = [];
  const seenNames = new Set();
  for (const f of foundational.slice(0, 5)) {
    const meta = ARCHETYPE_BY_FOUNDATIONAL[f.id];
    if (meta?.thinker && !seenNames.has(meta.thinker.name)) {
      seenNames.add(meta.thinker.name);
      philosophicalNeighbors.push({
        ...meta.thinker,
        tradition: f.name,
        band: f.band,
        score: f.score,
      });
    }
    if (philosophicalNeighbors.length >= 3) break;
  }

  const baseArchetype = ARCHETYPE_BY_FOUNDATIONAL[primary.id] || {
    title: `The ${primary.shortName}`,
    portrait: primary.tagline,
    plate: '/images/plates/quiz-01-illusion.jpg',
    thinker: null,
  };

  return {
    quizVersion: QUIZ_VERSION,
    scoringVersion: QUIZ_SCORING_VERSION,
    answeredCount: selected.length,
    totalQuestions: QUIZ_QUESTIONS.length,
    shareCode: encodeQuizAnswers(answersByQuestionId),
    archetype: {
      title: baseArchetype.title,
      portrait: baseArchetype.portrait,
      plate: baseArchetype.plate,
      commitmentStyle,
      isClusteredHybrid,
      hybridNote,
      topMargin,
    },
    valueVector,
    foundational: foundational.slice(0, 4),
    ideological: ideological.slice(0, 3),
    philosophicalNeighbors,
    foil: foilDogma,
    prioritizedValues,
    sacrificedValues,
    axioms: axiomList.slice(0, 6),
    epistemicProfile,
    unresolvedQuestion,
    examinePrompt: `${baseArchetype.portrait} ${unresolvedQuestion}`,
  };
}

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
