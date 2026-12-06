/**
 * Dogmaticon 21 Canonical Values & 42-Dogma Two-Tier Graph of Belief.
 *
 * Architecture:
 *  - 21 orthogonal canonical values across 5 families (empirically calibrated via Jev).
 *  - 42 editable dogmas split into:
 *      - Tier 1 (`foundational`, 23): bedrock ethical, metaphysical, and epistemic traditions
 *      - Tier 2 (`ideological`, 19): political, economic, and institutional systems
 *  - Deterministic Belief Graph edges (`synthesizes`, `splits_on`, `opposes`) and
 *    calibrated Qualitative Proximity Bands (replacing misleading cosine-as-percentage labels).
 *  - Backwards-compatible `LEGACY_VALUE_ALIASES` so older stored D1 receipts continue to resolve.
 */

export const CANONICAL_VALUES = [
  // 1. Self & Will (4)
  { key: 'autonomy', label: 'Autonomy', family: 'self_will', desc: 'Freedom from external coercion, authority, hierarchy, or permission.' },
  { key: 'discipline', label: 'Discipline', family: 'self_will', desc: 'Internal self-command, restraint, personal accountability, and mastery over one’s impulses.' },
  { key: 'mastery', label: 'Mastery', family: 'self_will', desc: 'Striving for excellence, craft, skill, greatness, and outsized achievement.' },
  { key: 'power', label: 'Power', family: 'self_will', desc: 'Leverage, strength, dominance, deterrence, and decisive control over rivals or outcomes.' },
  // 2. Experience & Material (4)
  { key: 'expansion', label: 'Expansion', family: 'experience_material', desc: 'Material growth, compounding progress, scale, innovation, and technological conquest.' },
  { key: 'pleasure', label: 'Pleasure', family: 'experience_material', desc: 'Sensory joy, vitality, passion, play, and immediate enjoyment.' },
  { key: 'tranquility', label: 'Tranquility', family: 'experience_material', desc: 'Peace of mind, calm ease, modest sufficiency, and freedom from anxiety or frantic striving.' },
  { key: 'aesthetics', label: 'Aesthetics', family: 'experience_material', desc: 'Beauty, artistic form, creative imagination, and expressive depth.' },
  // 3. Social & Relational (4)
  { key: 'community', label: 'Community', family: 'social_relational', desc: 'Local belonging, rootedness, family or civic bonds, and shared custom.' },
  { key: 'solidarity', label: 'Solidarity', family: 'social_relational', desc: 'Collective action, shared fate, mutual aid, and standing with the vulnerable or working class.' },
  { key: 'equality', label: 'Equality', family: 'social_relational', desc: 'Parity of standing, equal dignity, and flattening social or material hierarchies.' },
  { key: 'mercy', label: 'Mercy', family: 'social_relational', desc: 'Compassion, forgiveness, grace, and refusing harsh retaliation.' },
  // 4. Order & Normative Code (5)
  { key: 'duty', label: 'Duty', family: 'order_code', desc: 'Faithfulness to moral obligation, calling, role, or binding law.' },
  { key: 'order', label: 'Order', family: 'order_code', desc: 'Institutional stability, clear rules, predictability, and structured authority.' },
  { key: 'security', label: 'Security', family: 'order_code', desc: 'Protection from ruin, scarcity, volatility, or existential threat.' },
  { key: 'tradition', label: 'Tradition', family: 'order_code', desc: 'Inherited wisdom, historical continuity, ancestral custom, and restraint.' },
  { key: 'justice', label: 'Justice', family: 'order_code', desc: 'Accountability, fair desert, righting wrongs, and impartial rule of law.' },
  // 5. Epistemic & Metaphysical (4)
  { key: 'reason', label: 'Reason', family: 'epistemic_metaphysical', desc: 'Empirical evidence, logical coherence, parsimony, and skeptical reality-testing over blind faith.' },
  { key: 'sacred', label: 'Sacred', family: 'epistemic_metaphysical', desc: 'Transcendence, divine or cosmic meaning, ultimate purpose, and spiritual reverence.' },
  { key: 'virtue', label: 'Virtue', family: 'epistemic_metaphysical', desc: 'Intrinsic moral character, wisdom, temperance, and ethical integrity.' },
  { key: 'nature', label: 'Nature', family: 'epistemic_metaphysical', desc: 'Ecological harmony, planetary limits, living in alignment with the natural world rather than conquering it.' },
];

export const CANONICAL_VALUE_MAP = Object.fromEntries(CANONICAL_VALUES.map((v) => [v.key, v]));
export const VALID_VALUE_KEYS = new Set(CANONICAL_VALUES.map((v) => v.key));

/**
 * Maps v1 (18-value) keys to their v2 (21-value) canonical equivalents for backwards compatibility.
 */
export const LEGACY_VALUE_ALIASES = {
  agency: 'discipline',
  ambition: 'mastery',
  growth: 'expansion',
  beauty: 'aesthetics',
  comfort: 'tranquility',
  truth: 'reason',
  honor: 'power',
};

export function resolveValueKey(rawKey) {
  const k = String(rawKey || '').trim().toLowerCase();
  if (VALID_VALUE_KEYS.has(k)) return k;
  if (k in LEGACY_VALUE_ALIASES) return LEGACY_VALUE_ALIASES[k];
  return null;
}

export const PROXIMITY_BANDS = [
  { id: 'strong', label: 'Strong Alignment', min: 0.72 },
  { id: 'clear', label: 'Clear Affinity', min: 0.55 },
  { id: 'partial', label: 'Partial Overlap', min: 0.38 },
  { id: 'weak', label: 'Weak / Tangential', min: -0.45 },
  { id: 'tension', label: 'Structural Tension', min: -Infinity },
];

export function getProximityBand(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return PROXIMITY_BANDS[3];
  for (const band of PROXIMITY_BANDS) {
    if (n >= band.min) return band;
  }
  return PROXIMITY_BANDS[PROXIMITY_BANDS.length - 1];
}

/**
 * 42 Two-Tier Dogmas (23 Foundational Philosophies + 19 Political/Economic/Institutional Ideologies).
 * Value weights are on [-1.0, +1.0]:
 *   positive = promoted / prioritized
 *   negative = subordinated / actively rejected
 */
export const WORLDVIEWS = [
  // =========================================================================
  // TIER 1: FOUNDATIONAL PHILOSOPHIES (23)
  // =========================================================================
  {
    id: 'stoicism',
    name: 'Stoicism',
    shortName: 'Stoic',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Virtue is the sole good; external events are indifferent; inner sovereignty mediates suffering.',
    color: '#334155',
    axioms: [
      'Virtue is the only intrinsic good.',
      'External events and reputation lie outside our control and are morally indifferent.',
      'Suffering arises from judgment rather than events themselves.',
    ],
    values: {
      discipline: 0.95,
      virtue: 0.9,
      autonomy: 0.7,
      tranquility: 0.55,
      reason: 0.55,
      duty: 0.45,
      pleasure: -0.8,
      power: -0.65,
      expansion: -0.45,
    },
    operators: ['DECOUPLE', 'REVALUE', 'PERSPECTIVE_SHIFT', 'DECOMPOSE'],
    constraints: ['reject(revenge)', 'reject(dependence_on_approval)'],
  },
  {
    id: 'epicureanism',
    name: 'Epicureanism',
    shortName: 'Epicurean',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Tranquility, friendship, modest desires, and opting out of status games.',
    color: '#15803d',
    axioms: [
      'The highest practical good is freedom from anxiety and needless pain.',
      'Most status ambition is an infinite treadmill of artificial desires.',
      'Friendship and simple sufficiency outperform wealth and fame.',
    ],
    values: {
      tranquility: 1.0,
      pleasure: 0.65,
      security: 0.6,
      community: 0.45,
      autonomy: 0.4,
      expansion: -0.85,
      mastery: -0.7,
      power: -0.75,
      duty: -0.45,
    },
    operators: ['DECOMPOSE', 'DECOUPLE', 'REVALUE', 'CONTEXTUALIZE'],
    constraints: ['reject(status_treadmill)', 'reject(unnecessary_toil)'],
  },
  {
    id: 'virtue-ethics',
    name: 'Aristotelian Virtue Ethics',
    shortName: 'Aristotelian',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Human flourishing (eudaimonia) through practical wisdom, noble craft, friendship, and civic character.',
    color: '#7c2d12',
    axioms: [
      'The good life is active flourishing in accordance with excellence, not mere comfort or rule-following.',
      'Character is forged by habit and practical wisdom aimed at the golden mean.',
      'Humans are political animals who realize their highest potential in friendship and civic life.',
    ],
    values: {
      virtue: 1.0,
      mastery: 0.85,
      aesthetics: 0.7,
      community: 0.7,
      discipline: 0.65,
      reason: 0.6,
      tranquility: -0.6,
      pleasure: -0.5,
      equality: -0.35,
    },
    operators: ['DECOMPOSE', 'RECONCILE', 'CONTEXTUALIZE', 'ABSTRACT'],
    constraints: ['reject(passive_hedonism)', 'reject(rigid_rule_fetishism)'],
  },
  {
    id: 'utilitarianism',
    name: 'Utilitarianism',
    shortName: 'Utilitarian',
    tier: 'foundational',
    category: 'modern',
    tagline: 'Evaluate actions strictly by expected aggregate welfare and reducing suffering, not tradition or duty.',
    color: '#6d28d9',
    axioms: [
      'Only sentient welfare and suffering ultimately matter.',
      'Every person’s welfare counts equally regardless of proximity or status.',
      'Intentions, customs, and abstract duties yield to expected net consequences.',
    ],
    values: {
      equality: 0.8,
      pleasure: 0.65,
      mercy: 0.6,
      reason: 0.55,
      tradition: -0.8,
      duty: -0.7,
      sacred: -0.65,
      power: -0.5,
    },
    operators: ['ABSTRACT', 'DECOMPOSE', 'PERSPECTIVE_SHIFT', 'RECONCILE'],
    constraints: ['reject(scope_insensitivity)', 'reject(sacred_taboos_that_increase_harm)'],
  },
  {
    id: 'kantian-deontology',
    name: 'Kantian Deontology',
    shortName: 'Kantian',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Universalizable moral law derived from reason; persons are ends in themselves, never mere instruments.',
    color: '#1d4ed8',
    axioms: [
      'Act only according to maxims that you could rationally will to become universal law.',
      'Every rational person possesses inviolable dignity and must never be used merely as a means.',
      'Moral duty binds categorically regardless of pleasure, convenience, or predicted consequences.',
    ],
    values: {
      duty: 1.0,
      justice: 0.9,
      reason: 0.9,
      autonomy: 0.75,
      virtue: 0.7,
      discipline: 0.65,
      pleasure: -0.9,
      power: -0.75,
      tranquility: -0.5,
    },
    operators: ['ABSTRACT', 'RECURSE', 'NEGATE', 'DECOMPOSE'],
    constraints: ['reject(treating_persons_as_means)', 'reject(consequentialist_exceptions)'],
  },
  {
    id: 'agape-compassion',
    name: 'Agape / Radical Compassion',
    shortName: 'Agape',
    tier: 'foundational',
    category: 'spiritual',
    tagline: 'Unconditional mercy, solidarity with the vulnerable, and refusing vengeance or status domination.',
    color: '#047857',
    axioms: [
      'Every human being carries irreducible dignity, including enemies and outsiders.',
      'Mercy and restorative love break cycles of retaliation that coercion only deepens.',
      'True strength serves the vulnerable rather than dominating them.',
    ],
    values: {
      mercy: 1.0,
      solidarity: 0.85,
      equality: 0.7,
      virtue: 0.65,
      sacred: 0.45,
      power: -0.95,
      mastery: -0.65,
      security: -0.4,
    },
    operators: ['REVALUE', 'PERSPECTIVE_SHIFT', 'DECOUPLE', 'RECONCILE'],
    constraints: ['reject(retaliation)', 'reject(domination_over_the_weak)'],
  },
  {
    id: 'honor-culture',
    name: 'Honor Culture / Warrior Ethos',
    shortName: 'Honor Ethos',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Courage, personal standing, fierce loyalty, and defending reputation over comfort or forgiveness.',
    color: '#7f1d1d',
    axioms: [
      'A life without courage, standing, and defended honor is worse than hardship or death.',
      'Insults and betrayals demand decisive response; passive endurance invites contempt.',
      'Strength and loyalty to one’s own outrank abstract equality or soft mercy.',
    ],
    values: {
      power: 0.95,
      duty: 0.75,
      discipline: 0.7,
      mastery: 0.6,
      security: 0.55,
      mercy: -0.95,
      tranquility: -0.9,
      equality: -0.8,
    },
    operators: ['REVALUE', 'NEGATE', 'ABSTRACT'],
    constraints: ['reject(cowardice)', 'reject(turning_the_other_cheek)'],
  },
  {
    id: 'cynicism',
    name: 'Diogenean Cynicism',
    shortName: 'Cynic',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Puncturing pretension, mocking status theater, and exposing convenient hypocrisy.',
    color: '#4c1d95',
    axioms: [
      'Most social prestige is costumed hypocrisy.',
      'Truth is best delivered bluntly, without flattery or credential worship.',
      'Needing almost nothing makes you impossible to bribe.',
    ],
    values: {
      autonomy: 0.95,
      reason: 0.8,
      virtue: 0.75,
      tranquility: 0.5,
      order: -0.95,
      power: -0.9,
      tradition: -0.8,
      community: -0.65,
      expansion: -0.7,
    },
    operators: ['NEGATE', 'DOUBT', 'REVALUE', 'RECURSE'],
    constraints: ['reject(status_theater)', 'reject(flattery)'],
  },
  {
    id: 'nietzscheanism',
    name: 'Nietzschean Vitalism',
    shortName: 'Nietzschean',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Self-overcoming, creative will to power, rank-ordering, and rejecting herd morality or pity.',
    color: '#991b1b',
    axioms: [
      'Life is fundamentally will to power and self-overcoming, not mere preservation or comfort.',
      'Greatness requires creating one’s own values rather than submitting to herd equality or pity.',
      'Suffering and struggle are the furnace of nobility, not evils to be anesthetized away.',
    ],
    values: {
      power: 1.0,
      mastery: 0.95,
      autonomy: 0.9,
      aesthetics: 0.5,
      equality: -1.0,
      mercy: -0.9,
      solidarity: -0.85,
      tranquility: -0.8,
      sacred: -0.7,
    },
    operators: ['REVALUE', 'NEGATE', 'PERSPECTIVE_SHIFT', 'DECOUPLE'],
    constraints: ['reject(herd_morality)', 'reject(pity_ethics)'],
  },
  {
    id: 'cyrenaic-hedonism',
    name: 'Cyrenaic Hedonism',
    shortName: 'Hedonist',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Intense present pleasure and sensory vitality are the only concrete good; ascetic duty is self-deception.',
    color: '#db2777',
    axioms: [
      'Vivid present pleasure is the sole unmistakable good; deferred abstractions are illusions.',
      'Denying appetite in the name of duty, tradition, or future security wastes the only life you have.',
      'Intensity of lived sensation outranks calm austerity or moralistic restraint.',
    ],
    values: {
      pleasure: 1.0,
      autonomy: 0.65,
      aesthetics: 0.5,
      discipline: -0.95,
      duty: -0.9,
      tradition: -0.8,
      security: -0.75,
      sacred: -0.7,
    },
    operators: ['REVALUE', 'NEGATE', 'CONTEXTUALIZE'],
    constraints: ['reject(ascetic_self_denial)', 'reject(deferred_living)'],
  },
  {
    id: 'classical-theism',
    name: 'Classical Theism',
    shortName: 'Theist',
    tier: 'foundational',
    category: 'spiritual',
    tagline: 'Creation rests on a transcendent divine order; reverence, humility, and obedience to God anchor human purpose.',
    color: '#1e3a8a',
    axioms: [
      'Ultimate meaning and moral law originate in a transcendent Creator, not human invention.',
      'Reverence, humility, and faithfulness outrank self-assertion and pride.',
      'Human reason is illuminated by divine revelation and sacred order.',
    ],
    values: {
      sacred: 1.0,
      duty: 0.85,
      virtue: 0.85,
      order: 0.7,
      mercy: 0.5,
      autonomy: -0.85,
      power: -0.65,
      pleasure: -0.5,
    },
    operators: ['DEPENDENCY_TRACE', 'ABSTRACT', 'REVALUE'],
    constraints: ['reject(human_self_deification)', 'reject(materialist_reduction)'],
  },
  {
    id: 'classical-realism',
    name: 'Classical Metaphysical Realism',
    shortName: 'Classical Realism',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Objective moral order, privation of the good, and aligning reason and will with reality.',
    color: '#1e40af',
    axioms: [
      'Reality has an objective normative structure independent of individual preference.',
      'Evil is a privation or disordering of a good rather than an independent substance.',
      'Freedom is perfected by truth and virtue, not by elevating self-will above reality.',
    ],
    values: {
      reason: 0.9,
      virtue: 0.9,
      justice: 0.75,
      order: 0.7,
      nature: 0.55,
      sacred: 0.5,
      mastery: -0.6,
      pleasure: -0.6,
      autonomy: -0.4,
    },
    operators: ['DEPENDENCY_TRACE', 'ABSTRACT', 'RECURSE', 'DECOMPOSE'],
    constraints: ['reject(voluntarism)', 'reject(elevating_lesser_good_above_reality)'],
  },
  {
    id: 'buddhist-detachment',
    name: 'Buddhist Non-Attachment',
    shortName: 'Buddhist',
    tier: 'foundational',
    category: 'spiritual',
    tagline: 'Clinging produces suffering; compassion and clear seeing dissolve rigid self-stories.',
    color: '#0369a1',
    axioms: [
      'Craving and rigid attachment to impermanent things generate suffering.',
      'The fixed ego is a useful convention, not an ultimate essence.',
      'Clear seeing naturally expresses itself as compassion.',
    ],
    values: {
      mercy: 0.95,
      tranquility: 0.9,
      virtue: 0.85,
      sacred: 0.55,
      power: -0.85,
      pleasure: -0.75,
      expansion: -0.7,
      mastery: -0.55,
    },
    operators: ['SUSPEND', 'DECOMPOSE', 'PERSPECTIVE_SHIFT', 'DECOUPLE'],
    constraints: ['reject(hostile_attribution)', 'reject(ego_clinging)'],
  },
  {
    id: 'taoism',
    name: 'Taoism (Wu Wei)',
    shortName: 'Taoist',
    tier: 'foundational',
    category: 'spiritual',
    tagline: 'Effortless alignment with nature, spontaneity, and yielding over rigid control or status-chasing.',
    color: '#0f766e',
    axioms: [
      'Forcing outcomes against the grain of nature creates the very disorder it tries to fix.',
      'Softness and yielding outlast rigid authority and brittle ambition.',
      'Simplicity, beauty, and effortless action (wu wei) outperform frantic striving.',
    ],
    values: {
      nature: 1.0,
      tranquility: 0.9,
      aesthetics: 0.7,
      autonomy: 0.5,
      order: -0.95,
      duty: -0.85,
      power: -0.8,
      expansion: -0.7,
    },
    operators: ['REVALUE', 'PERSPECTIVE_SHIFT', 'SUSPEND', 'DECOUPLE'],
    constraints: ['reject(coercive_control)', 'reject(frantic_striving)'],
  },
  {
    id: 'nihilism',
    name: 'Nihilism',
    shortName: 'Nihilist',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Strips away inherent cosmic purpose, sacred moral law, and inherited meaning as human fictions.',
    color: '#27272a',
    axioms: [
      'The universe contains no built-in purpose, objective moral order, or cosmic scoreboard.',
      'Duty, honor, and sacred tradition are useful fictions invented to keep people obedient.',
      'Clear seeing means staring at the void without comforting illusions.',
    ],
    values: {
      reason: 0.7,
      sacred: -1.0,
      duty: -0.95,
      virtue: -0.9,
      tradition: -0.85,
      order: -0.75,
      mastery: -0.55,
      community: -0.55,
    },
    operators: ['NEGATE', 'DOUBT', 'DECOUPLE', 'RECURSE'],
    constraints: ['reject(cosmic_purpose)', 'reject(moral_absolutes)'],
  },
  {
    id: 'existentialism',
    name: 'Existentialism',
    shortName: 'Existentialist',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Radical self-authorship, lucid confrontation with absurdity, and refusing inherited scripts.',
    color: '#18181b',
    axioms: [
      'Existence precedes essence; no tradition or nature writes your meaning for you.',
      'Bad faith is hiding behind roles, crowds, or comfort to avoid choosing.',
      'Authentic life requires owning your choices without cosmic guarantees.',
    ],
    values: {
      autonomy: 1.0,
      discipline: 0.75,
      aesthetics: 0.5,
      reason: 0.45,
      tradition: -0.95,
      order: -0.85,
      sacred: -0.8,
      tranquility: -0.65,
      security: -0.55,
    },
    operators: ['NEGATE', 'DOUBT', 'REVALUE', 'PERSPECTIVE_SHIFT'],
    constraints: ['reject(bad_faith)', 'reject(inherited_scripts)'],
  },
  {
    id: 'absurdism',
    name: 'Absurdism (Camus)',
    shortName: 'Absurdist',
    tier: 'foundational',
    category: 'critical',
    tagline: 'The universe is silent and meaningless, yet we revolt by living with lucid passion, freedom, and joy.',
    color: '#ea580c',
    axioms: [
      'There is an irreducible gap between humanity’s longing for cosmic meaning and the silent indifference of the universe.',
      'Refusing both false sacred hope and despairing surrender, we affirm life through lucid revolt and vivid experience.',
      'One must imagine Sisyphus happy: intensity of living defeats the absence of cosmic guarantees.',
    ],
    values: {
      pleasure: 0.85,
      autonomy: 0.85,
      aesthetics: 0.6,
      solidarity: 0.45,
      sacred: -1.0,
      order: -0.7,
      duty: -0.65,
      security: -0.5,
    },
    operators: ['REVALUE', 'DECOUPLE', 'PERSPECTIVE_SHIFT', 'SUSPEND'],
    constraints: ['reject(philosophical_suicide)', 'reject(false_cosmic_hope)'],
  },
  {
    id: 'romanticism',
    name: 'Romanticism / Aestheticism',
    shortName: 'Romantic',
    tier: 'foundational',
    category: 'spiritual',
    tagline: 'Beauty, imagination, lived depth, and rebellion against cold utility and mechanical conformity.',
    color: '#be185d',
    axioms: [
      'Beauty, wonder, and creative depth are ends in themselves, never mere instruments.',
      'Reducing life to spreadsheets, efficiency, or mechanical rules hollows out the soul.',
      'Authentic feeling and craft reveal truths that cold calculation misses.',
    ],
    values: {
      aesthetics: 1.0,
      pleasure: 0.75,
      nature: 0.65,
      autonomy: 0.55,
      reason: -0.7,
      order: -0.85,
      expansion: -0.7,
      duty: -0.6,
    },
    operators: ['REVALUE', 'PERSPECTIVE_SHIFT', 'DECOUPLE', 'NEGATE'],
    constraints: ['reject(cold_utilitarianism)', 'reject(mechanical_conformity)'],
  },
  {
    id: 'confucianism',
    name: 'Confucianism',
    shortName: 'Confucian',
    tier: 'foundational',
    category: 'classical',
    tagline: 'Social harmony, filial duty, ritual propriety, and moral cultivation through relational roles.',
    color: '#9a3412',
    axioms: [
      'A flourishing society rests on cultivated character and faithful fulfillment of relational roles.',
      'Ritual propriety and inherited custom harmonize competing desires without harsh coercion.',
      'Self-cultivation begins in the family and radiates outward to the state.',
    ],
    values: {
      duty: 1.0,
      community: 0.9,
      tradition: 0.85,
      virtue: 0.85,
      order: 0.75,
      discipline: 0.65,
      autonomy: -0.85,
      pleasure: -0.5,
    },
    operators: ['CONTEXTUALIZE', 'RECONCILE', 'DEPENDENCY_TRACE'],
    constraints: ['reject(filial_neglect)', 'reject(selfish_individualism)'],
  },
  {
    id: 'analytic-rationalism',
    name: 'Analytic Rationalism',
    shortName: 'Rationalist',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Explanatory parsimony, logical necessity, and rejecting redundant entities or appeals to authority.',
    color: '#0f172a',
    axioms: [
      'Explanations should not multiply entities beyond necessity (parsimony).',
      'An explanatory agent cannot be the ultimate cause of a mechanism its own behavior presupposes.',
      'Claims stand or fall on logical coherence and evidence, not inherited prestige.',
    ],
    values: {
      reason: 1.0,
      discipline: 0.55,
      autonomy: 0.5,
      justice: 0.35,
      tradition: -0.9,
      sacred: -0.8,
      power: -0.55,
    },
    operators: ['RECURSE', 'DEPENDENCY_TRACE', 'DECOMPOSE', 'DOUBT'],
    constraints: ['reject(redundant_explanatory_entities)', 'reject(appeal_to_authority)'],
  },
  {
    id: 'pragmatism',
    name: 'American Pragmatism',
    shortName: 'Pragmatist',
    tier: 'foundational',
    category: 'modern',
    tagline: 'Ideas are tools judged strictly by their lived consequences, experimentation, and practical problem-solving.',
    color: '#0369a1',
    axioms: [
      'The meaning and worth of a belief lie in the practical difference it makes in experience.',
      'Institutions and principles should be revised through continuous experiment, not worshipped as eternal.',
      'Dogmatic purity fails whenever it ignores real-world trade-offs.',
    ],
    values: {
      reason: 0.85,
      expansion: 0.7,
      community: 0.6,
      security: 0.45,
      tradition: -0.85,
      sacred: -0.75,
      duty: -0.55,
    },
    operators: ['CONTEXTUALIZE', 'DECOMPOSE', 'RECONCILE', 'DOUBT'],
    constraints: ['reject(untested_dogma)', 'reject(ideological_purity)'],
  },
  {
    id: 'pyrrhonian-skepticism',
    name: 'Pyrrhonian Skepticism',
    shortName: 'Pyrrhonist',
    tier: 'foundational',
    category: 'critical',
    tagline: 'Every dogmatic claim meets an equally forceful counter-claim; suspending judgment yields quietude (ataraxia).',
    color: '#475569',
    axioms: [
      'For every metaphysical or ideological assertion, an equally compelling counter-argument can be constructed.',
      'Withholding final assent (epoché) frees the mind from the anxiety of defending brittle certainties.',
      'Live by practical appearances and custom without mistaking them for ultimate truth.',
    ],
    values: {
      tranquility: 1.0,
      reason: 0.5,
      autonomy: 0.45,
      sacred: -0.85,
      duty: -0.75,
      power: -0.7,
      order: -0.55,
      mastery: -0.5,
    },
    operators: ['SUSPEND', 'DOUBT', 'RECURSE', 'CONTEXTUALIZE'],
    constraints: ['reject(dogmatic_assent)', 'reject(metaphysical_certainty)'],
  },
  {
    id: 'secular-humanism',
    name: 'Secular Humanism',
    shortName: 'Humanist',
    tier: 'foundational',
    category: 'modern',
    tagline: 'Human dignity, scientific reason, universal rights, and moral progress without supernatural authority.',
    color: '#0284c7',
    axioms: [
      'Human flourishing, empathy, and equal dignity are sufficient foundations for ethics without divine command.',
      'Empirical science and open inquiry are our most reliable tools for improving the human condition.',
      'Superstition, sacred dogma, and inherited hierarchy yield to reason and universal human rights.',
    ],
    values: {
      reason: 0.9,
      equality: 0.85,
      justice: 0.8,
      mercy: 0.65,
      expansion: 0.5,
      sacred: -0.95,
      tradition: -0.75,
      power: -0.55,
    },
    operators: ['ABSTRACT', 'DEPENDENCY_TRACE', 'RECONCILE', 'DOUBT'],
    constraints: ['reject(supernatural_authority)', 'reject(inherited_hierarchy)'],
  },

  // =========================================================================
  // TIER 2: POLITICAL, ECONOMIC & INSTITUTIONAL IDEOLOGIES (19)
  // =========================================================================
  {
    id: 'venture-capitalism',
    name: 'Founder / VC',
    shortName: 'Founder-VC',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Power laws, asymmetric upside, compounding velocity, and high-agency execution.',
    color: '#0f766e',
    axioms: [
      'Compounding growth creates the surplus that solves most problems.',
      'Markets aggregate distributed information better than committees.',
      'Asymmetric risk is the price of disproportionate upside.',
    ],
    values: {
      expansion: 1.0,
      mastery: 0.95,
      autonomy: 0.7,
      discipline: 0.65,
      power: 0.45,
      tranquility: -0.9,
      security: -0.85,
      order: -0.65,
      tradition: -0.5,
    },
    operators: ['ABSTRACT', 'REVALUE', 'DEPENDENCY_TRACE', 'PERSPECTIVE_SHIFT'],
    constraints: ['reject(waiting_for_permission)', 'reject(zero_sum_thinking)'],
  },
  {
    id: 'protestant-work-ethic',
    name: 'Protestant Work Ethic',
    shortName: 'Work Ethic',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Disciplined labor, stewardship, self-denial, and moral seriousness about calling.',
    color: '#78350f',
    axioms: [
      'Disciplined work is a moral calling, not merely a means to leisure.',
      'Idle comfort corrodes character and squanders stewardship.',
      'Personal accountability cannot be outsourced.',
    ],
    values: {
      discipline: 1.0,
      duty: 0.85,
      virtue: 0.55,
      order: 0.45,
      sacred: 0.4,
      tranquility: -0.9,
      pleasure: -0.85,
      autonomy: -0.35,
    },
    operators: ['REVALUE', 'DEPENDENCY_TRACE', 'ABSTRACT'],
    constraints: ['reject(idleness)', 'reject(moral_excuses)'],
  },
  {
    id: 'communitarianism',
    name: 'Civic Solidarity',
    shortName: 'Solidarity',
    tier: 'ideological',
    category: 'political',
    tagline: 'Persons are formed in community; shared institutions, civic duty, and mutual obligation come first.',
    color: '#1d4ed8',
    axioms: [
      'No individual succeeds alone; every achievement rests on shared infrastructure.',
      'Markets and private autonomy must be bounded by the common good.',
      'Dignity requires material security and reciprocal obligation.',
    ],
    values: {
      community: 1.0,
      solidarity: 0.9,
      duty: 0.65,
      security: 0.55,
      equality: 0.5,
      order: 0.45,
      autonomy: -0.8,
      mastery: -0.5,
      power: -0.45,
    },
    operators: ['DEPENDENCY_TRACE', 'CONTEXTUALIZE', 'RECONCILE', 'DECOUPLE'],
    constraints: ['reject(atomistic_individualism)', 'reject(abandoning_the_vulnerable)'],
  },
  {
    id: 'anarchism',
    name: 'Philosophical Anarchism',
    shortName: 'Anarchist',
    tier: 'ideological',
    category: 'political',
    tagline: 'Voluntary association, mutual aid, and permanent skepticism of coercive hierarchy.',
    color: '#b91c1c',
    axioms: [
      'Any hierarchy bears the burden of proof and usually fails it.',
      'Coercion corrupts both ruler and ruled.',
      'Free people coordinate better through mutual aid than command.',
    ],
    values: {
      autonomy: 1.0,
      solidarity: 0.75,
      equality: 0.65,
      community: 0.45,
      order: -1.0,
      power: -0.95,
      duty: -0.45,
      tradition: -0.45,
    },
    operators: ['DOUBT', 'NEGATE', 'DECOUPLE', 'DEPENDENCY_TRACE'],
    constraints: ['reject(coercive_hierarchy)', 'reject(unquestioned_authority)'],
  },
  {
    id: 'traditionalism',
    name: 'Traditionalism',
    shortName: 'Traditionalist',
    tier: 'ideological',
    category: 'political',
    tagline: 'Inherited wisdom, local order, restraint, and reverence for what survived time.',
    color: '#92400e',
    axioms: [
      'Long-standing customs encode tacit wisdom that abstract theory misses.',
      'Rapid disruption destroys fragile social trust faster than it rebuilds it.',
      'Duty to ancestors and descendants constrains present appetite.',
    ],
    values: {
      tradition: 1.0,
      order: 0.85,
      security: 0.8,
      community: 0.75,
      sacred: 0.55,
      expansion: -0.8,
      autonomy: -0.7,
      reason: -0.55,
    },
    operators: ['CONTEXTUALIZE', 'DEPENDENCY_TRACE', 'DOUBT'],
    constraints: ['reject(reckless_disruption)', 'reject(rootless_abstraction)'],
  },
  {
    id: 'libertarianism',
    name: 'Classical Libertarianism',
    shortName: 'Libertarian',
    tier: 'ideological',
    category: 'political',
    tagline: 'Self-ownership, voluntary exchange, property rights, and strict limits on collective coercion.',
    color: '#b45309',
    axioms: [
      'Individuals own themselves and the fruits of their voluntary labor.',
      'Voluntary exchange beats centralized planning.',
      'Coercion is justified only to prevent force or fraud.',
    ],
    values: {
      autonomy: 1.0,
      justice: 0.75,
      discipline: 0.65,
      expansion: 0.45,
      solidarity: -0.65,
      community: -0.5,
      equality: -0.45,
      power: -0.5,
    },
    operators: ['DECOUPLE', 'ABSTRACT', 'NEGATE', 'DOUBT'],
    constraints: ['reject(paternalism)', 'reject(coercive_redistribution)'],
  },
  {
    id: 'institutional-legalism',
    name: 'Institutional Legalism',
    shortName: 'Legalist',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Unilateral administrative authority, binding terms, and compliance over individual recourse.',
    color: '#3f3f46',
    axioms: [
      'Institutional discretion overrides individual autonomy and negotiation.',
      'Uniform compliance and liability shields take precedence over fairness to any single party.',
      'Access and standing are revocable privileges, not inherent rights.',
    ],
    values: {
      order: 0.9,
      security: 0.55,
      power: 0.4,
      autonomy: -0.95,
      justice: -0.8,
      equality: -0.75,
      mercy: -0.6,
      solidarity: -0.5,
    },
    operators: ['NEGATE', 'DECOUPLE', 'CONTEXTUALIZE'],
    constraints: ['reject(user_ownership)', 'reject(individual_recourse)'],
  },
  {
    id: 'marxism',
    name: 'Marxism / Class Struggle',
    shortName: 'Marxist',
    tier: 'ideological',
    category: 'political',
    tagline: 'Collective emancipation, abolition of private monopoly, and class solidarity against bourgeois order.',
    color: '#991b1b',
    axioms: [
      'History is driven by class struggle over control of the means of production.',
      'Private monopoly extracts surplus from collective labor and must be abolished.',
      'Solidarity across the working class overrides existing legal and traditional order.',
    ],
    values: {
      solidarity: 1.0,
      equality: 0.9,
      justice: 0.6,
      community: 0.5,
      order: -0.75,
      tradition: -0.6,
      sacred: -0.6,
      tranquility: -0.45,
    },
    operators: ['NEGATE', 'DEPENDENCY_TRACE', 'REVALUE', 'DECOUPLE'],
    constraints: ['reject(private_monopoly)', 'reject(bourgeois_order)'],
  },
  {
    id: 'realpolitik',
    name: 'Realpolitik / Political Realism',
    shortName: 'Realpolitik',
    tier: 'ideological',
    category: 'political',
    tagline: 'Power, credible deterrence, and unsentimental survival over moralizing or wishful goodwill.',
    color: '#1f2937',
    axioms: [
      'Order and survival rest on credible leverage, not voluntary gratitude.',
      'Political actors pursue their own advantage whenever constraints weaken.',
      'Sentimental idealism invites ruin when it ignores how power actually behaves.',
    ],
    values: {
      power: 1.0,
      security: 0.95,
      order: 0.75,
      reason: 0.45,
      mercy: -0.9,
      equality: -0.7,
      virtue: -0.6,
      justice: -0.5,
    },
    operators: ['REVALUE', 'DEPENDENCY_TRACE', 'DECOUPLE'],
    constraints: ['reject(sentimental_idealism)', 'reject(unbacked_trust)'],
  },
  {
    id: 'liberal-constitutionalism',
    name: 'Liberal Constitutionalism',
    shortName: 'Liberal',
    tier: 'ideological',
    category: 'political',
    tagline: 'Equal rights under law, checks on power, institutional fairness, and protected individual freedom.',
    color: '#2563eb',
    axioms: [
      'Legitimate authority derives from consent and is strictly bounded by constitutional law.',
      'Every citizen holds equal standing and due process regardless of status.',
      'Pluralism requires neutral rules and checks on concentrated power.',
    ],
    values: {
      justice: 1.0,
      equality: 0.85,
      order: 0.7,
      autonomy: 0.7,
      security: 0.45,
      power: -0.75,
      tradition: -0.4,
      sacred: -0.35,
    },
    operators: ['RECONCILE', 'CONTEXTUALIZE', 'DEPENDENCY_TRACE', 'DECOMPOSE'],
    constraints: ['reject(arbitrary_power)', 'reject(unequal_standing)'],
  },
  {
    id: 'social-democracy',
    name: 'Social Democracy',
    shortName: 'SocDem',
    tier: 'ideological',
    category: 'political',
    tagline: 'Democratic constitutionalism paired with strong social solidarity, regulated markets, and universal welfare floors.',
    color: '#e11d48',
    axioms: [
      'Market dynamism should be harnessed and regulated by democratic institutions to fund universal security and dignity.',
      'True political freedom requires material floors—healthcare, education, and labor protections—for every citizen.',
      'Gradual democratic reform and institutional fairness outperform both laissez-faire and revolutionary rupture.',
    ],
    values: {
      security: 0.9,
      equality: 0.85,
      solidarity: 0.85,
      justice: 0.75,
      order: 0.5,
      power: -0.65,
      mastery: -0.35,
    },
    operators: ['RECONCILE', 'CONTEXTUALIZE', 'DEPENDENCY_TRACE'],
    constraints: ['reject(laissez_faire_abandonment)', 'reject(violent_rupture)'],
  },
  {
    id: 'populism',
    name: 'Populism',
    shortName: 'Populist',
    tier: 'ideological',
    category: 'political',
    tagline: 'The common sense and dignity of ordinary people against self-serving elites and distant institutions.',
    color: '#b91c1c',
    axioms: [
      'Society is divided between ordinary working people and a corrupt, self-dealing elite.',
      'Popular sovereignty and lived common sense outrank expert credentials.',
      'When institutions serve insiders instead of the public, they lose legitimacy.',
    ],
    values: {
      solidarity: 0.85,
      justice: 0.85,
      community: 0.75,
      equality: 0.65,
      order: -0.85,
      power: -0.5,
      aesthetics: -0.35,
    },
    operators: ['NEGATE', 'DOUBT', 'DECOUPLE', 'REVALUE'],
    constraints: ['reject(elite_capture)', 'reject(credential_worship)'],
  },
  {
    id: 'civic-nationalism',
    name: 'Civic Nationalism',
    shortName: 'Nationalist',
    tier: 'ideological',
    category: 'political',
    tagline: 'Shared homeland, mutual defense, sovereign borders, and binding obligation to fellow citizens.',
    color: '#1e40af',
    axioms: [
      'A political community cannot sustain trust or welfare without clear boundaries and shared allegiance.',
      'National sovereignty and collective security precede abstract global obligations.',
      'Citizens owe active duty and sacrifice to the nation that protects them.',
    ],
    values: {
      security: 0.95,
      community: 0.85,
      duty: 0.8,
      power: 0.65,
      order: 0.65,
      autonomy: -0.75,
      mercy: -0.45,
    },
    operators: ['CONTEXTUALIZE', 'DEPENDENCY_TRACE', 'ABSTRACT'],
    constraints: ['reject(rootless_cosmopolitanism)', 'reject(undefended_borders)'],
  },
  {
    id: 'authoritarian-order',
    name: 'Authoritarian Integralism',
    shortName: 'Authoritarian',
    tier: 'ideological',
    category: 'political',
    tagline: 'Centralized sovereign authority, strict hierarchy, collective discipline, and unity over dissent or individual rights.',
    color: '#450a0a',
    axioms: [
      'Social survival and national strength require unified sovereign command, not fragmented individual dissent.',
      'Hierarchy, obedience, and decisive force preserve order where permissive pluralism decays into chaos.',
      'Individual autonomy and egalitarian sentiment are strictly subordinate to collective order and authority.',
    ],
    values: {
      order: 1.0,
      power: 0.95,
      discipline: 0.85,
      duty: 0.8,
      autonomy: -1.0,
      equality: -0.95,
      mercy: -0.75,
      pleasure: -0.5,
    },
    operators: ['NEGATE', 'ABSTRACT', 'REVALUE'],
    constraints: ['reject(pluralist_dissent)', 'reject(egalitarian_leveling)'],
  },
  {
    id: 'technocracy',
    name: 'Technocracy / Optimization',
    shortName: 'Technocrat',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Data-driven governance, measurable scale, and expert systems over custom, intuition, or rhetoric.',
    color: '#0f172a',
    axioms: [
      'Complex social problems are best solved by measurable metrics and domain expertise.',
      'Systems should be engineered for predictable throughput, safety, and compounding efficiency.',
      'Sentiment, custom, and unmeasured intuition are noisy substitutes for data.',
    ],
    values: {
      order: 0.9,
      expansion: 0.9,
      reason: 0.9,
      security: 0.65,
      tradition: -0.85,
      aesthetics: -0.8,
      sacred: -0.75,
      mercy: -0.4,
    },
    operators: ['ABSTRACT', 'DECOMPOSE', 'DEPENDENCY_TRACE'],
    constraints: ['reject(unmeasured_intuition)', 'reject(sentimental_policy)'],
  },
  {
    id: 'transhumanism',
    name: 'Promethean Transhumanism',
    shortName: 'Transhumanist',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Overcome biological limits, aging, and natural scarcity through radical science, technology, and human enhancement.',
    color: '#0891b2',
    axioms: [
      'Biological limits, disease, and natural scarcity are engineering bottlenecks to be conquered, not sacred boundaries.',
      'Compounding technological mastery and cognitive enhancement expand human freedom and flourishing without ceiling.',
      'Reverence for "natural limits" and precautionary tradition needlessly condemns humanity to avoidable suffering.',
    ],
    values: {
      expansion: 1.0,
      reason: 0.9,
      mastery: 0.85,
      autonomy: 0.6,
      nature: -1.0,
      tradition: -0.9,
      sacred: -0.8,
      tranquility: -0.5,
    },
    operators: ['REVALUE', 'NEGATE', 'ABSTRACT', 'DEPENDENCY_TRACE'],
    constraints: ['reject(natural_limits)', 'reject(precautionary_stasis)'],
  },
  {
    id: 'deep-ecology',
    name: 'Deep Ecology / Environmentalism',
    shortName: 'Ecologist',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Planetary limits, reverence for the living world, and long-term stewardship over infinite extraction.',
    color: '#15803d',
    axioms: [
      'Human economies are nested inside finite ecosystems that cannot sustain infinite material growth.',
      'The natural world carries intrinsic beauty and worth beyond its price as a resource.',
      'Stewardship for future generations constrains present consumption and ambition.',
    ],
    values: {
      nature: 1.0,
      aesthetics: 0.85,
      security: 0.7,
      duty: 0.6,
      community: 0.55,
      expansion: -1.0,
      mastery: -0.7,
      power: -0.65,
    },
    operators: ['DEPENDENCY_TRACE', 'PERSPECTIVE_SHIFT', 'CONTEXTUALIZE', 'REVALUE'],
    constraints: ['reject(infinite_growth)', 'reject(ecological_extraction)'],
  },
  {
    id: 'effective-altruism',
    name: 'Effective Altruism',
    shortName: 'Effective Altruist',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Quantified impartial benevolence: maximize expected welfare per dollar using evidence, scale, and expected-value math.',
    color: '#0d9488',
    axioms: [
      'Moral concern should be allocated strictly by expected welfare impact per unit of resource, not proximity or custom.',
      'Good intentions without rigorous evidence and measurement waste lives.',
      'Earning to give and scalable global interventions outperform local sentimental charity.',
    ],
    values: {
      reason: 0.95,
      mercy: 0.8,
      equality: 0.75,
      expansion: 0.65,
      discipline: 0.55,
      tradition: -0.85,
      community: -0.7,
      sacred: -0.7,
      aesthetics: -0.5,
    },
    operators: ['ABSTRACT', 'DECOMPOSE', 'DEPENDENCY_TRACE', 'RECONCILE'],
    constraints: ['reject(scope_insensitivity)', 'reject(sentimental_proximity_bias)'],
  },
  {
    id: 'corporate-hr',
    name: 'Managerial / HR Therapeutic',
    shortName: 'Corporate HR',
    tier: 'ideological',
    category: 'modern',
    tagline: 'Psychological safety, risk-managed compliance, frictionless consensus, and institutional harmony over conflict.',
    color: '#64748b',
    axioms: [
      'Organizational stability and psychological safety take precedence over blunt confrontation or individual eccentricity.',
      'Conflicts should be mediated through standardized process, inclusive language, and policy alignment.',
      'Predictable collaboration and liability mitigation protect both the institution and its members.',
    ],
    values: {
      order: 0.9,
      tranquility: 0.75,
      security: 0.75,
      community: 0.6,
      equality: 0.45,
      autonomy: -0.8,
      power: -0.65,
      mastery: -0.55,
      reason: -0.35,
    },
    operators: ['CONTEXTUALIZE', 'RECONCILE', 'SUSPEND'],
    constraints: ['reject(blunt_confrontation)', 'reject(unmanaged_risk)'],
  },
];

export const WORLDVIEW_MAP = Object.fromEntries(WORLDVIEWS.map((w) => [w.id, w]));

/**
 * Compute full cosine and positive-anchored similarity between two sparse value maps.
 */
export function valueVectorCosine(a = {}, b = {}) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const { key } of CANONICAL_VALUES) {
    const va = Number(a[key] || 0);
    const vb = Number(b[key] || 0);
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export function positiveOnlyCosine(a = {}, b = {}) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const { key } of CANONICAL_VALUES) {
    const va = Math.max(0, Number(a[key] || 0));
    const vb = Math.max(0, Number(b[key] || 0));
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export function positiveAnchoredSimilarity(a = {}, b = {}) {
  return 0.55 * valueVectorCosine(a, b) + 0.45 * positiveOnlyCosine(a, b);
}

/**
 * Deterministically derive the 42-Dogma Graph of Belief edges:
 *  - `synthesizes`: each ideological dogma -> top 2 foundational parents (positive-commitment cosine)
 *  - `splits_on`: close pairs (cosine >= 0.65) with their top 3 divergent canonical axes
 *  - `opposes`: antithesis pairs (cosine <= -0.55)
 */
function buildDogmaGraphEdges(worldviews) {
  const edges = [];
  const foundational = worldviews.filter((w) => w.tier === 'foundational');
  const ideological = worldviews.filter((w) => w.tier === 'ideological');

  for (let i = 0; i < worldviews.length; i += 1) {
    for (let j = i + 1; j < worldviews.length; j += 1) {
      const a = worldviews[i];
      const b = worldviews[j];
      const sim = valueVectorCosine(a.values, b.values);
      if (sim >= 0.65) {
        const divergentAxes = CANONICAL_VALUES
          .map(({ key }) => ({
            key,
            diff: Number(Math.abs((a.values[key] || 0) - (b.values[key] || 0)).toFixed(2)),
            a: Number((a.values[key] || 0).toFixed(2)),
            b: Number((b.values[key] || 0).toFixed(2)),
          }))
          .sort((x, y) => y.diff - x.diff)
          .slice(0, 3);
        edges.push({
          type: 'splits_on',
          source: a.id,
          target: b.id,
          cosine: Number(sim.toFixed(3)),
          divergentAxes,
        });
      } else if (sim <= -0.55) {
        edges.push({
          type: 'opposes',
          source: a.id,
          target: b.id,
          cosine: Number(sim.toFixed(3)),
        });
      }
    }
  }

  for (const ideo of ideological) {
    const parents = foundational
      .map((f) => ({ id: f.id, posSim: positiveOnlyCosine(ideo.values, f.values) }))
      .filter((p) => p.posSim >= 0.4)
      .sort((x, y) => y.posSim - x.posSim)
      .slice(0, 2);
    for (const p of parents) {
      edges.push({
        type: 'synthesizes',
        source: ideo.id,
        target: p.id,
        posOnlyCosine: Number(p.posSim.toFixed(3)),
      });
    }
  }

  return edges;
}

export const DOGMA_GRAPH_EDGES = buildDogmaGraphEdges(WORLDVIEWS);
