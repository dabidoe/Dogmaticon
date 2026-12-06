/**
 * Quick Dogma (v2.1.0) — Progressive, Multi-Format Philosophical Discovery Engine.
 *
 * Design invariants:
 *  - Stage 1 Casual Core (12 fast questions across single_choice, pick_two, conviction_scale).
 *  - Stage 2 EIG Progressive Discovery (selectAdaptiveQuestions picks 3 high-EIG questions
 *    from the 10-question Adaptive Pool to deepen self-discovery and split close blends).
 *  - Asset manifest decoupling: image paths & alt text live in quizAssetManifest.json keyed by stable id.
 *  - Bare write-in support on every single-choice / conviction-scale question + optional closing sentence.
 *  - Preserves philosophical blends & unusual cross-family combinations rather than over-claiming one dogma.
 *  - Emits a compact under-the-hood portable profile (buildPortableMindProfile) for cross-product reuse.
 */
import quizData from './quizData.json' with { type: 'json' };
import assetManifest from './quizAssetManifest.json' with { type: 'json' };
import {
  CANONICAL_VALUES,
  WORLDVIEWS,
  getProximityBand,
  positiveAnchoredSimilarity,
  valueVectorCosine,
} from './worldviews.js';

export const QUIZ_VERSION = quizData.quizVersion || '2.1.0';
export const QUIZ_SCORING_VERSION = quizData.scoringVersion || '2.1.0';
export const QUIZ_ASSET_MANIFEST = assetManifest;

export const QUIZ_QUESTIONS = (quizData.questions || []).map((q) => {
  const asset = assetManifest.assets?.[q.id] || null;
  return {
    ...q,
    plate: asset?.imagePath || null,
    plateAlt: asset?.alt || q.internalTitle || 'Philosophical illustration',
  };
});

export const QUIZ_CORE_QUESTIONS = QUIZ_QUESTIONS.filter((q) => q.stage === 'core');
export const QUIZ_ADAPTIVE_QUESTIONS = QUIZ_QUESTIONS.filter((q) => q.stage === 'adaptive');
export const QUIZ_WILDCARD = quizData.wildcardPrompt || null;

const FOUNDATIONAL_WORLDVIEWS = WORLDVIEWS.filter((w) => w.tier === 'foundational');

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
  deontic_purpose: 'Duty and contribution outrank personal comfort',
  intentional_aesthetics: 'Beauty requires human effort and craft',
  experiential_aesthetics: 'Beauty resides in experience, regardless of origin',
  unconditional_dignity: 'Mercy and goodwill outrank keeping score',
  retributive_desert: 'Accountability requires owning harm before rescue',
  restorative_justice: 'Restitution bridges justice and reconciliation',
  relational_partiality: 'Concrete duties to close bonds come first',
  impartial_universalism: 'Every human life counts equally regardless of proximity',
  moral_realism: 'Meaning and goodness do not depend on a cosmic scorecard',
  existential_self_legislation: 'Meaning exists because we build and uphold it',
  sentient_consequentialism: 'Life feels lighter without a cosmic judge watching',
  transcendent_order: 'Reverence for something larger anchors human life',
  non_coercion: 'Personal freedom remains vital even at real cost',
  welfare_consequentialism: 'Collective safety can justify hard trade-offs',
  egalitarian_floor: 'Relieving guaranteed hardship outranks backing rare peaks',
  asymmetric_excellence: 'Rare breakthroughs deserve concentrated support',
  perfectionist_duty: 'High standards and discipline matter deeply',
  epistemic_primacy: 'Curiosity and honest evidence outrank comfortable certainty',
  epoche_suspension: 'Questioning assumptions beats premature certainty',
  promethean_progress: 'Humanity should outgrow natural limits and expand',
  ecological_stewardship: 'Civilization must live modestly within natural limits',
  contemplative_telos: 'Wisdom and beauty outrank endless material speed',
  solidarity_priority: 'Universal fairness precedes grand ambition',
  pragmatic_tradeoff: 'Practical balance beats rigid absolutes',
};

/**
 * Unusual cross-family value pairings that rarely travel together in textbook traditions.
 */
const UNUSUAL_PAIRING_RULES = [
  {
    id: 'autonomy_and_solidarity',
    match: (v) => (v.autonomy || 0) >= 0.16 && ((v.solidarity || 0) >= 0.14 || (v.equality || 0) >= 0.14),
    label: 'Fierce Independence × Shared Fairness',
    note: 'You protect personal autonomy while also pulling strongly for collective fairness—a rarer pairing than standard individualism or collectivism.',
  },
  {
    id: 'tranquility_and_mastery',
    match: (v) => (v.tranquility || 0) >= 0.16 && (v.mastery || 0) >= 0.16,
    label: 'Unhurried Peace × Hard-Won Craft',
    note: 'You want both calm sufficiency and demanding mastery—refusing both frantic hustle and passive coasting.',
  },
  {
    id: 'aesthetics_and_reason',
    match: (v) => (v.aesthetics || 0) >= 0.16 && (v.reason || 0) >= 0.16,
    label: 'Sharp Evidence × Aesthetic Depth',
    note: 'You combine analytical skepticism with genuine sensitivity to beauty—resisting both cold reductionism and wishful thinking.',
  },
  {
    id: 'tradition_and_autonomy',
    match: (v) => (v.tradition || 0) >= 0.14 && (v.autonomy || 0) >= 0.18,
    label: 'Deep Roots × Self-Direction',
    note: 'You value inherited ties and loyalty while still insisting on running your own life—a deliberate balance between belonging and independence.',
  },
  {
    id: 'mercy_and_order',
    match: (v) => (v.mercy || 0) >= 0.14 && ((v.order || 0) >= 0.14 || (v.justice || 0) >= 0.18),
    label: 'Open Mercy × Clear Standards',
    note: 'You refuse to let compassion erase accountability—or let strict rules erase human grace.',
  },
];

/**
 * Answer-level philosophical tension rules: only fire when the user's ACTUAL
 * selected choices embody a genuine philosophical friction.
 */
const ANSWER_TENSION_RULES = [
  {
    id: 'present_vs_regret',
    match: (ids) => (ids.has('gl_peace') || ids.has('gh_take')) && (ids.has('lr_safe') || ids.has('lr_unmade')),
    question: 'Today you protect calm and security first, yet at 80 you fear having played it too safe. Which self are you actually steering for?',
  },
  {
    id: 'freedom_vs_obligation',
    match: (ids) => (ids.has('gh_refuse') || ids.has('uw_free') || ids.has('cp_never') || ids.has('ir_control') || ids.has('gl_freedom'))
      && (ids.has('uw_give') || ids.has('fy_equity') || ids.has('pf_floors') || ids.has('gh_family') || ids.has('gl_impact')),
    question: 'You fiercely guard personal independence, yet you also feel real obligations to others. Where does commitment stop feeling noble and start feeling like a cage?',
  },
  {
    id: 'mercy_vs_accountability',
    match: (ids) => (ids.has('ob_forgive') || ids.has('rr_bend') || ids.has('et_glad'))
      && (ids.has('et_bitter') || ids.has('fc_report') || ids.has('ir_sloppy') || ids.has('rr_enforce')),
    question: 'You lean toward generosity and mercy in personal moments, yet you still hold strict standards for fairness. When does grace stop healing and start excusing?',
  },
  {
    id: 'truth_vs_comfort',
    match: (ids) => (ids.has('sim_yes') || ids.has('dt_silent') || ids.has('up_lived'))
      && (ids.has('sim_no') || ids.has('dt_push') || ids.has('up_check')),
    question: 'In one moment you chose reality even when it gets tense, while in another you protected peace or lived continuity. Where does a comforting illusion cross your line?',
  },
  {
    id: 'craft_vs_expansion',
    match: (ids) => (ids.has('ap_total') || ids.has('gh_refuse'))
      && (ids.has('fy_stars') || ids.has('pf_peaks') || ids.has('ad_builder')),
    question: 'You prize personal human effort, yet you also pull toward rapid, boundless breakthroughs. What gets lost when progress outpaces human scale?',
  },
  {
    id: 'loyalty_vs_impartiality',
    match: (ids) => (ids.has('uw_family') || ids.has('fc_cover') || ids.has('ad_keeper') || ids.has('gl_belonging'))
      && (ids.has('fy_equity') || ids.has('ir_bully') || ids.has('fc_report') || ids.has('gl_impact')),
    question: 'You put loyalty to your own circle first, yet at scale you want impartial fairness for everyone. Where does loyalty end and equal justice begin?',
  },
  {
    id: 'ambition_vs_peace',
    match: (ids) => (ids.has('et_motivate') || ids.has('wm_point') || ids.has('lr_safe') || ids.has('gl_excellence'))
      && (ids.has('gl_peace') || ids.has('lr_rushed') || ids.has('fy_nature') || ids.has('wm_trap')),
    question: 'Part of you wants to push harder and test your ceiling, while another part craves unhurried stillness. Which voice wins when they collide?',
  },
  {
    id: 'no_scorecard_vs_sacred',
    match: (ids) => (ids.has('ns_relief') || ids.has('ns_free') || ids.has('ce_skeptic'))
      && (ids.has('ir_cynic') || ids.has('fy_wisdom') || ids.has('ce_open') || ids.has('oc_trust')),
    question: 'You feel freer without cosmic scorekeeping, yet you still resist cynicism that treats nothing as sacred. How do you protect reverence without cosmic authority?',
  },
];

// Compact pair encoding for 6-choice pick_two questions (15 pairs -> chars 'a'..'o')
const PICK_TWO_PAIRS = [];
for (let i = 0; i < 6; i += 1) {
  for (let j = i + 1; j < 6; j += 1) {
    PICK_TWO_PAIRS.push([i, j]);
  }
}

export function encodeQuizAnswers(answersByQuestionId = {}) {
  return QUIZ_QUESTIONS.map((q) => {
    const val = answersByQuestionId[q.id];
    if (!val) return '-';
    if (q.format === 'pick_two' && Array.isArray(val) && val.length === 2) {
      const i0 = q.choices.findIndex((c) => c.id === val[0]);
      const i1 = q.choices.findIndex((c) => c.id === val[1]);
      if (i0 < 0 || i1 < 0 || i0 === i1) return '-';
      const lo = Math.min(i0, i1);
      const hi = Math.max(i0, i1);
      const pIdx = PICK_TWO_PAIRS.findIndex(([a, b]) => a === lo && b === hi);
      return pIdx >= 0 ? String.fromCharCode(97 + pIdx) : '-';
    }
    if (typeof val === 'string') {
      const idx = q.choices.findIndex((c) => c.id === val);
      return idx >= 0 ? String(idx) : '-';
    }
    return '-';
  }).join('');
}

export function decodeQuizAnswers(code = '') {
  const s = String(code || '').trim();
  if (s.length !== QUIZ_QUESTIONS.length) return null;
  const out = {};
  for (let i = 0; i < QUIZ_QUESTIONS.length; i += 1) {
    const ch = s[i];
    if (ch === '-') continue;
    const q = QUIZ_QUESTIONS[i];
    if (q.format === 'pick_two') {
      const pIdx = ch.charCodeAt(0) - 97;
      const pair = PICK_TWO_PAIRS[pIdx];
      if (!pair) return null;
      out[q.id] = [q.choices[pair[0]].id, q.choices[pair[1]].id];
    } else {
      const idx = Number(ch);
      if (!Number.isInteger(idx) || idx < 0 || idx >= q.choices.length) return null;
      out[q.id] = q.choices[idx].id;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

// =========================================================
// EIG PROGRESSIVE DISCOVERY ENGINE (Stage 1 -> Stage 2)
// =========================================================
function softmax(scores, temp = 0.18) {
  const maxS = Math.max(...scores);
  const exps = scores.map((s) => Math.exp((s - maxS) / temp));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

function entropyBits(probs) {
  return -probs.reduce((acc, p) => acc + (p > 1e-12 ? p * Math.log2(p) : 0), 0);
}

function getQuestionOutcomes(q) {
  if (q.format !== 'pick_two') {
    return q.choices.map((c) => ({ key: c.id, vec: c.values || {} }));
  }
  const pairs = [];
  for (let i = 0; i < q.choices.length; i += 1) {
    for (let j = i + 1; j < q.choices.length; j += 1) {
      const cA = q.choices[i];
      const cB = q.choices[j];
      const vec = {};
      for (const { key } of CANONICAL_VALUES) {
        const avg = (Number(cA.values?.[key] || 0) + Number(cB.values?.[key] || 0)) / 2;
        if (avg !== 0) vec[key] = avg;
      }
      pairs.push({ key: [cA.id, cB.id].sort().join('+'), vec });
    }
  }
  return pairs;
}

const EIG_CACHE = (() => {
  const map = new Map();
  for (const q of QUIZ_QUESTIONS) {
    const outcomes = getQuestionOutcomes(q);
    const likelihood = FOUNDATIONAL_WORLDVIEWS.map((w) => {
      const sims = outcomes.map((o) => positiveAnchoredSimilarity(o.vec, w.values));
      return softmax(sims, 0.18);
    });
    map.set(q.id, { outcomes, likelihood });
  }
  return map;
})();

function computePosteriorFromAnswers(answersByQuestionId = {}, customAnswers = {}) {
  let post = Array(FOUNDATIONAL_WORLDVIEWS.length).fill(1 / FOUNDATIONAL_WORLDVIEWS.length);
  for (const q of QUIZ_QUESTIONS) {
    const custom = customAnswers?.[q.id];
    if (custom?.values && Object.keys(custom.values).length > 0) {
      const sims = FOUNDATIONAL_WORLDVIEWS.map((w) => positiveAnchoredSimilarity(custom.values, w.values));
      const like = softmax(sims, 0.22);
      const unnorm = post.map((p, d) => p * like[d]);
      const sum = unnorm.reduce((a, b) => a + b, 0) || 1;
      post = unnorm.map((u) => u / sum);
      continue;
    }
    const val = answersByQuestionId[q.id];
    if (!val) continue;
    const entry = EIG_CACHE.get(q.id);
    if (!entry) continue;
    const key = Array.isArray(val) ? [...val].sort().join('+') : val;
    const oIdx = entry.outcomes.findIndex((o) => o.key === key);
    if (oIdx < 0) continue;
    const unnorm = post.map((p, d) => p * entry.likelihood[d][oIdx]);
    const sum = unnorm.reduce((a, b) => a + b, 0) || 1;
    post = unnorm.map((u) => u / sum);
  }
  return post;
}

function questionEIG(posterior, qId) {
  const entry = EIG_CACHE.get(qId);
  if (!entry) return 0;
  const curH = entropyBits(posterior);
  let expPostH = 0;
  const nO = entry.outcomes.length;
  for (let o = 0; o < nO; o += 1) {
    let pO = 0;
    for (let d = 0; d < posterior.length; d += 1) pO += posterior[d] * entry.likelihood[d][o];
    if (pO < 1e-12) continue;
    const nextPost = posterior.map((p, d) => (p * entry.likelihood[d][o]) / pO);
    expPostH += pO * entropyBits(nextPost);
  }
  return curH - expPostH;
}

export function selectAdaptiveQuestions(answersByQuestionId = {}, customAnswers = {}, count = 3) {
  const posterior = computePosteriorFromAnswers(answersByQuestionId, customAnswers);
  const remaining = QUIZ_ADAPTIVE_QUESTIONS.filter(
    (q) => !answersByQuestionId[q.id] && !customAnswers?.[q.id],
  );
  return remaining
    .map((q) => ({ question: q, eig: Number(questionEIG(posterior, q.id).toFixed(4)) }))
    .sort((a, b) => b.eig - a.eig)
    .slice(0, count)
    .map((x) => x.question);
}

// =========================================================
// CORE SCORING ENGINE
// =========================================================
function extractEntryChoices(q, val) {
  if (!val) return [];
  if (q.format === 'pick_two' && Array.isArray(val)) {
    return val.map((id) => q.choices.find((c) => c.id === id)).filter(Boolean);
  }
  if (typeof val === 'string') {
    const found = q.choices.find((c) => c.id === val);
    return found ? [found] : [];
  }
  return [];
}

/**
 * @param {Record<string, any>} [answersByQuestionId]
 * @param {{ customAnswers?: Record<string, any>, wildcard?: any }} [opts]
 */
export function scoreQuickDogma(answersByQuestionId = {}, { customAnswers = {}, wildcard = null } = {}) {
  const items = [];
  const selectedChoiceIds = new Set();
  const customHighlights = [];

  for (const q of QUIZ_QUESTIONS) {
    const custom = customAnswers?.[q.id];
    if (custom?.text && custom?.values) {
      items.push({
        question: q,
        vec: custom.values,
        choices: [],
        isCustom: true,
        customText: custom.text,
        style: custom.style || 'conditional',
      });
      const topVals = CANONICAL_VALUES
        .map(({ key, label }) => ({ key, label, w: Number(custom.values[key] || 0) }))
        .filter((v) => v.w >= 0.25)
        .sort((a, b) => b.w - a.w)
        .slice(0, 3);
      customHighlights.push({
        id: q.id,
        prompt: q.scenario,
        text: custom.text,
        topValues: topVals,
      });
      continue;
    }

    const picked = extractEntryChoices(q, answersByQuestionId[q.id]);
    if (picked.length === 0) continue;
    for (const c of picked) selectedChoiceIds.add(c.id);

    const vec = {};
    for (const { key } of CANONICAL_VALUES) {
      const avg = picked.reduce((acc, c) => acc + Number(c.values?.[key] || 0), 0) / picked.length;
      if (avg !== 0) vec[key] = avg;
    }
    items.push({
      question: q,
      vec,
      choices: picked,
      isCustom: false,
      style: picked[0]?.style || 'unconditional',
    });
  }

  if (wildcard?.text && wildcard?.values && Object.keys(wildcard.values).length > 0) {
    items.push({
      question: { id: 'wildcard-principle', scenario: 'Your living principle', stage: 'wildcard' },
      vec: wildcard.values,
      choices: [],
      isCustom: true,
      customText: wildcard.text,
      style: wildcard.style || 'unconditional',
      weight: 1.25,
    });
    const topVals = CANONICAL_VALUES
      .map(({ key, label }) => ({ key, label, w: Number(wildcard.values[key] || 0) }))
      .filter((v) => v.w >= 0.25)
      .sort((a, b) => b.w - a.w)
      .slice(0, 3);
    customHighlights.push({
      id: 'wildcard-principle',
      prompt: 'Your living principle',
      text: wildcard.text,
      topValues: topVals,
    });
  }

  if (items.length === 0) return null;

  // 1. Aggregate 21-value vector
  const valueVector = {};
  const sacrificeCounts = {};
  const totalWeight = items.reduce((acc, it) => acc + (it.weight || 1), 0);

  for (const { key } of CANONICAL_VALUES) {
    const sum = items.reduce((acc, it) => acc + Number(it.vec?.[key] || 0) * (it.weight || 1), 0);
    valueVector[key] = Number((sum / totalWeight).toFixed(3));
  }
  for (const it of items) {
    for (const c of it.choices) {
      for (const sk of c.willing_to_sacrifice || []) {
        sacrificeCounts[sk] = (sacrificeCounts[sk] || 0) + 1;
      }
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

  // Preserve blends honestly (< 0.07 margin) AND highlight unusual cross-family pairings
  const topMargin = secondary ? Number((primary.score - secondary.score).toFixed(3)) : 1;
  const isClusteredHybrid = Boolean(secondary && topMargin < 0.07);
  const hybridNote = isClusteredHybrid
    ? `Your answers sit right between ${primary.name} and ${secondary.name}—forming a genuine philosophical blend rather than fitting inside a single textbook school.`
    : null;

  const unusualPairing = UNUSUAL_PAIRING_RULES.find((r) => r.match(valueVector)) || null;

  // Sharpest philosophical foil
  const foilDogma = FOUNDATIONAL_WORLDVIEWS
    .filter((w) => w.id !== primary.id)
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
    .filter((v) => v.weight >= 0.1)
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
    .filter((v) => v.count > 0 || v.weight <= -0.1)
    .sort((a, b) => (b.count * 0.4 - b.weight) - (a.count * 0.4 - a.weight))
    .slice(0, 3);

  // 4. Independent Dimension 2: Underlying Premises
  const axiomList = [];
  for (const it of items) {
    for (const c of it.choices) {
      for (const ax of c.axioms || []) {
        if (!axiomList.find((x) => x.id === ax)) {
          axiomList.push({ id: ax, label: AXIOM_LABELS[ax] || ax.replace(/_/g, ' ') });
        }
      }
    }
  }

  // 5. Independent Dimension 3: Epistemic Orientation
  const epCounts = {};
  let totalEpChoices = 0;
  for (const it of items) {
    for (const c of it.choices) {
      for (const ep of c.epistemics || []) {
        epCounts[ep] = (epCounts[ep] || 0) + 1;
        totalEpChoices += 1;
      }
    }
  }
  const epistemicProfile = Object.entries(epCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({
      id,
      count,
      total: Math.max(1, totalEpChoices),
      label: EPISTEMIC_LABELS[id]?.label || id,
      desc: EPISTEMIC_LABELS[id]?.desc || '',
    }));

  // 6. Commitment style
  const styleCounts = { unconditional: 0, conditional: 0, premise_reject: 0, skeptical: 0 };
  for (const it of items) {
    if (it.style in styleCounts) styleCounts[it.style] += 1;
  }
  const uncondRatio = styleCounts.unconditional / items.length;
  const skepRatio = (styleCounts.skeptical + styleCounts.premise_reject) / items.length;
  const commitmentStyle = skepRatio >= 0.22
    ? { id: 'investigative', label: 'Premise-Questioning', desc: 'Frequently questions hidden assumptions or holds competing claims open.' }
    : uncondRatio >= 0.72
      ? { id: 'categorical', label: 'Clear-Line Conviction', desc: 'Tends toward firm, clear-line instincts across situations.' }
      : { id: 'contextual', label: 'Scoped & Contextual', desc: 'Holds clear core values while weighing thresholds and context.' };

  // 7. Answer-level Unresolved Tension
  const matchedTension = ANSWER_TENSION_RULES.find((rule) => rule.match(selectedChoiceIds));
  const sac1 = sacrificedValues[0]?.label || 'comfort';
  const top1 = prioritizedValues[0]?.label || 'truth';
  const unresolvedQuestion = matchedTension
    ? matchedTension.question
    : `You consistently protect ${top1.toLowerCase()} even when it costs ${sac1.toLowerCase()}. What real-world stake would finally force you to reverse that order?`;

  // 8. Philosophical Neighbors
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

  // 9. Stage 2 EIG Progressive Discovery (can continue up to 2 rounds of 3 questions)
  const adaptiveAnsweredCount = QUIZ_ADAPTIVE_QUESTIONS.filter(
    (q) => Boolean(answersByQuestionId[q.id] || customAnswers?.[q.id]),
  ).length;
  const nextAdaptiveQuestions = adaptiveAnsweredCount < 6
    ? selectAdaptiveQuestions(answersByQuestionId, customAnswers, 3)
    : [];

  const baseArchetype = ARCHETYPE_BY_FOUNDATIONAL[primary.id] || {
    title: `The ${primary.shortName}`,
    portrait: primary.tagline,
    plate: '/images/plates/quiz-01-illusion.jpg',
    thinker: null,
  };

  return {
    quizVersion: QUIZ_VERSION,
    scoringVersion: QUIZ_SCORING_VERSION,
    answeredCount: items.length,
    adaptiveAnsweredCount,
    totalCoreQuestions: QUIZ_CORE_QUESTIONS.length,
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
    unusualPairing: unusualPairing
      ? { id: unusualPairing.id, label: unusualPairing.label, note: unusualPairing.note }
      : null,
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
    matchedTensionId: matchedTension?.id || null,
    customHighlights,
    canSharpen: nextAdaptiveQuestions.length > 0,
    nextAdaptiveQuestions,
    examinePrompt: `${baseArchetype.portrait} ${unresolvedQuestion}`,
  };
}

/**
 * Under-the-hood portable PlayerMindProfile contract for persistent profiles & cross-product reuse.
 */
export function buildPortableMindProfile(result) {
  if (!result) return null;
  const topVals = result.prioritizedValues.map((v) => v.label.toLowerCase()).slice(0, 2).join(' and ');
  const sacVals = result.sacrificedValues.map((v) => v.label.toLowerCase()).slice(0, 2).join(' or ');
  return {
    schemaVersion: '1.0.0',
    source: `quick_dogma_${result.quizVersion}`,
    shareCode: result.shareCode,
    professed: {
      valueVector: result.valueVector,
      topFoundational: result.foundational.slice(0, 2).map((f) => f.id),
      topMargin: result.archetype.topMargin,
      foilId: result.foil?.id || null,
      commitmentStyle: result.archetype.commitmentStyle.id,
      epistemicStyle: result.epistemicProfile[0]?.id || 'pragmatist',
      activeFaultLines: result.matchedTensionId ? [result.matchedTensionId] : [],
      unusualPairing: result.unusualPairing?.id || null,
    },
    compiledBrief: `Protects ${topVals || 'clarity'} even at the cost of ${sacVals || 'comfort'}. Decision style: ${result.archetype.commitmentStyle.label.toLowerCase()}. Open fault line: ${result.unresolvedQuestion}`,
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
    const picksA = extractEntryChoices(q, answersA[q.id]);
    const picksB = extractEntryChoices(q, answersB[q.id]);
    if (picksA.length === 0 || picksB.length === 0) continue;

    const keyA = picksA.map((c) => c.id).sort().join('+');
    const keyB = picksB.map((c) => c.id).sort().join('+');
    const textA = picksA.map((c) => c.text).join(' + ');
    const textB = picksB.map((c) => c.text).join(' + ');

    if (keyA === keyB) {
      agreements.push({ questionId: q.id, scenario: q.scenario, choice: textA });
    } else {
      const vecA = {};
      const vecB = {};
      for (const { key } of CANONICAL_VALUES) {
        vecA[key] = picksA.reduce((a, c) => a + Number(c.values?.[key] || 0), 0) / picksA.length;
        vecB[key] = picksB.reduce((a, c) => a + Number(c.values?.[key] || 0), 0) / picksB.length;
      }
      const dist = Number((1 - valueVectorCosine(vecA, vecB)).toFixed(3));
      disagreements.push({
        questionId: q.id,
        scenario: q.scenario,
        choiceA: textA,
        choiceB: textB,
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
