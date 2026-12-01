import {
  formatTransformReply,
  normalizeBeliefIr,
  scoreWorldviewMix,
} from '../../shared/beliefIr.js';
import type { BeliefIr, TransformResult, WorldviewMix } from '../lib/types';

export type CaseCategory = 'core' | 'cross-pollination';

export interface SpanPair {
  id: string;
  operator: string;
  originalPhrase: string;
  rewritePhrase: string;
  note: string;
}

export interface EditorialCase {
  slug: string;
  category: CaseCategory;
  issueNumber: string;
  headline: string;
  dek: string;
  sourceLabel: string;
  sourceAuthor: string;
  provenanceNote: string;
  sourceText: string;
  plateImage: string;
  plateCaption: string;
  premiseQuestion: string;
  premiseFrom: string;
  premiseTo: string;
  seamNote: string;
  spanPairs: SpanPair[];
  ir: BeliefIr;
  worldviewMix: WorldviewMix;
  transform: TransformResult;
  compactReply: string;
}

function buildCase(input: {
  slug: string;
  category: CaseCategory;
  issueNumber: string;
  headline: string;
  dek: string;
  sourceLabel: string;
  sourceAuthor: string;
  provenanceNote: string;
  sourceText: string;
  plateImage: string;
  plateCaption: string;
  premiseQuestion: string;
  premiseFrom: string;
  premiseTo: string;
  seamNote: string;
  spanPairs: SpanPair[];
  rawIr: Record<string, unknown>;
  transform: TransformResult;
}): EditorialCase {
  const ir = normalizeBeliefIr(
    { ...input.rawIr, source: { text: input.sourceText, author: input.sourceAuthor } },
    input.sourceText,
  ) as unknown as BeliefIr;
  const worldviewMix = scoreWorldviewMix(ir) as unknown as WorldviewMix;
  const compactReply = (formatTransformReply as (t: unknown, opts?: { shareUrl?: string | null }) => string)(
    input.transform,
    { shareUrl: `https://dogmaticon.davebaereastridge.workers.dev/s/${input.slug}` },
  );

  return {
    slug: input.slug,
    category: input.category,
    issueNumber: input.issueNumber,
    headline: input.headline,
    dek: input.dek,
    sourceLabel: input.sourceLabel,
    sourceAuthor: input.sourceAuthor,
    provenanceNote: input.provenanceNote,
    sourceText: input.sourceText,
    plateImage: input.plateImage,
    plateCaption: input.plateCaption,
    premiseQuestion: input.premiseQuestion,
    premiseFrom: input.premiseFrom,
    premiseTo: input.premiseTo,
    seamNote: input.seamNote,
    spanPairs: input.spanPairs,
    ir,
    worldviewMix,
    transform: input.transform,
    compactReply,
  };
}

export const EDITORIAL_CASES: EditorialCase[] = [
  // ── CORE EXAMPLES: "See the hidden premise" ──────────────────────────────────
  buildCase({
    slug: 'nothing-to-hide',
    category: 'core',
    issueNumber: 'CORE 01',
    headline: 'When does privacy become a confession?',
    dek: 'One sentence collapses privacy into guilt by assuming surveillance only harms people who broke a rule.',
    sourceLabel: 'Common Surveillance Maxim',
    sourceAuthor: 'Recurring Public Argument',
    provenanceNote: 'Composite of the standard public-surveillance slogan; rewrite is an authored premise swap.',
    sourceText:
      'If you have nothing to hide, you have nothing to fear. Only people doing something wrong object to full transparency.',
    plateImage: '/images/plates/plate-nothing-to-hide.png',
    plateCaption: 'FIG. 01 — ZERO-OPACITY ENCLOSURE',
    premiseQuestion: 'What is privacy actually for?',
    premiseFrom: 'Concealing wrongdoing',
    premiseTo: 'Limiting observer power',
    seamNote:
      'Flipping the assumption exposes the missing variable: who holds the glass, and whether their rules stay fair next year.',
    spanPairs: [
      {
        id: 'n1',
        operator: 'DECOMPOSE',
        originalPhrase: 'If you have nothing to hide, you have nothing to fear',
        rewritePhrase: 'If the observer has nothing to abuse, they have no reason to demand a glass house',
        note: 'Moves the burden of proof from the watched citizen to the watching institution.',
      },
      {
        id: 'n2',
        operator: 'ABSTRACT',
        originalPhrase: 'Only people doing something wrong object to full transparency',
        rewritePhrase: 'Free people object to total inspection even when every action is lawful',
        note: 'Separates normal dignity and autonomy from criminal concealment.',
      },
    ],
    rawIr: {
      title: 'Transparency-as-Innocence Maxim',
      summary:
        'Equates privacy strictly with hiding wrongdoing and treats institutional surveillance as neutral and infallible.',
      verdict: 'Assumes the inspector is an angel and curtains are contraband.',
      axioms: [
        {
          id: 'a1',
          claim: 'Objecting to surveillance is evidence of guilt.',
          provenance: 'explicit_in_text',
          quote: 'Only people doing something wrong object to full transparency.',
        },
        {
          id: 'a2',
          claim: 'Surveillance power will never be misapplied, leaked, or turned against lawful dissent.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'order', polarity: 'promote', weight: 0.95, quote: 'full transparency' },
        { key: 'security', polarity: 'promote', weight: 0.9, quote: 'nothing to fear' },
        { key: 'autonomy', polarity: 'subordinate', weight: 0.95, quote: 'object to full transparency' },
        { key: 'agency', polarity: 'subordinate', weight: 0.55, quote: null },
      ],
      operators: [
        { op: 'ABSTRACT', target: 'privacy', effect: 'collapses all privacy into concealment of guilt', quote: 'Only people doing something wrong object to full transparency.' },
        { op: 'NEGATE', target: 'legitimate refusal', effect: 'cancels lawful reasons to decline inspection', quote: 'If you have nothing to hide, you have nothing to fear.' },
      ],
      constraints: ['reject(private_refusal)', 'reject(distrust_of_inspectors)'],
    },
    transform: {
      instruction: 'Swap the premise: privacy limits observer power rather than hiding guilt',
      targetLens: 'Classical Libertarianism',
      transformedText:
        'If the observer has nothing to abuse, they have no reason to demand a glass house. Free people object to total inspection even when every action is lawful.',
      keptOperators: ['ABSTRACT', 'NEGATE'],
      axiomFlip: {
        from: 'Privacy exists only to conceal wrongdoing from neutral authorities.',
        to: 'Privacy exists to bound institutional power regardless of innocence.',
      },
      fractureNote:
        'Same crisp conditional structure—reversing who has to justify themselves.',
      verdict: 'Turns the binoculars around.',
    },
  }),

  buildCase({
    slug: 'were-a-family',
    category: 'core',
    issueNumber: 'CORE 02',
    headline: 'Importing family duty into an at-will contract',
    dek: 'Borrowing kinship language asks employees for unconditional loyalty while keeping the unilateral termination clause intact.',
    sourceLabel: 'Corporate Culture Boilerplate',
    sourceAuthor: 'Recurring Workplace Pitch',
    provenanceNote: 'Composite of common startup/corporate recruiting copy; rewrite is an authored premise swap.',
    sourceText:
      'We are a family here, not a 9-to-5 clock-punching company. We look for people who show up for the mission without counting hours.',
    plateImage: '/images/plates/plate-were-a-family.png',
    plateCaption: 'FIG. 02 — LOYALTY BOUNDARY TRANSFER',
    premiseQuestion: 'Is the relationship reciprocal kinship or a priced contract?',
    premiseFrom: 'Asymmetric kinship duty',
    premiseTo: 'Explicit reciprocal contract',
    seamNote:
      'Families do not run quarterly headcount reductions. Once reciprocity is named explicitly, the kinship metaphor snaps.',
    spanPairs: [
      {
        id: 'f1',
        operator: 'REVALUE',
        originalPhrase: 'not a 9-to-5 clock-punching company',
        rewritePhrase: 'a clear contract between adults who price their time honestly',
        note: 'Recasts bounded working hours from disloyalty back to contractual fairness.',
      },
      {
        id: 'f2',
        operator: 'DEPENDENCY_TRACE',
        originalPhrase: 'show up for the mission without counting hours',
        rewritePhrase: 'trade extra hours only when equity, tenure, and upside are shared symmetrically',
        note: 'Exposes the hidden asymmetry between unlimited devotion and revocable employment.',
      },
    ],
    rawIr: {
      title: 'Kinship Metaphor in Employment',
      summary:
        'Uses family belonging to reframe contractual time boundaries as coldness while leaving employer obligations unspecified.',
      verdict: 'Warm dinner-table rhetoric wired directly to an at-will trapdoor.',
      axioms: [
        {
          id: 'a1',
          claim: 'Counting hours is incompatible with genuine belonging and mission commitment.',
          provenance: 'explicit_in_text',
          quote: 'show up for the mission without counting hours',
        },
        {
          id: 'a2',
          claim: 'Emotional loyalty should flow from worker to firm even when tenure remains unilateral.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'community', polarity: 'promote', weight: 0.85, quote: 'We are a family here' },
        { key: 'duty', polarity: 'promote', weight: 0.9, quote: 'show up for the mission' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.8, quote: 'not a 9-to-5 clock-punching company' },
        { key: 'autonomy', polarity: 'subordinate', weight: 0.7, quote: 'without counting hours' },
      ],
      operators: [
        { op: 'REVALUE', target: 'time boundaries', effect: 'reframes contractual hours as disloyal "clock-punching"', quote: 'not a 9-to-5 clock-punching company' },
        { op: 'PERSPECTIVE_SHIFT', target: 'employment contract', effect: 'recasts a wage contract as a family bond', quote: 'We are a family here' },
      ],
      constraints: ['reject(strict_time_boundaries)', 'reject(transactional_framing)'],
    },
    transform: {
      instruction: 'Swap the premise: replace kinship obligation with explicit contractual reciprocity',
      targetLens: 'Contractual Reciprocity',
      transformedText:
        'We are a clear contract between adults who price their time honestly. We ask for extra hours only when equity, tenure, and upside are shared symmetrically.',
      keptOperators: ['REVALUE', 'PERSPECTIVE_SHIFT'],
      axiomFlip: {
        from: 'Belonging means giving unmeasured time to the employer’s mission.',
        to: 'Fair exchange means extra commitment is matched by symmetric ownership and security.',
      },
      fractureNote:
        'Drops the family metaphor and immediately reveals which obligations were one-sided.',
      verdict: 'Turns a guilt trip into a term sheet.',
    },
  }),

  buildCase({
    slug: 'market-has-spoken',
    category: 'core',
    issueNumber: 'CORE 03',
    headline: 'When a price signal becomes a moral verdict',
    dek: 'Treats willingness-to-pay as an objective measure of human worth—silently filtering out anyone without spare cash.',
    sourceLabel: 'Market-Verdict Apologetic',
    sourceAuthor: 'Recurring Economic Maxim',
    provenanceNote: 'Composite of standard market-clearing rhetoric; rewrite is an authored premise swap.',
    sourceText:
      'The market has spoken. If people actually valued it, they would have paid for it—everything else is just noise.',
    plateImage: '/images/plates/plate-market-spoken.png',
    plateCaption: 'FIG. 03 — PRICE-TO-VERDICT ORACLE',
    premiseQuestion: 'Does willingness-to-pay measure human value or purchasing power?',
    premiseFrom: 'Price equals true value',
    premiseTo: 'Price equals ability to pay',
    seamNote:
      'Markets aggregate funded preferences well, but calling everything else "noise" erases non-monetized care, public goods, and budget constraints.',
    spanPairs: [
      {
        id: 'mk1',
        operator: 'DECOUPLE',
        originalPhrase: 'If people actually valued it, they would have paid for it',
        rewritePhrase: 'A price tag measures funded demand, not whether people needed it',
        note: 'Separates human value from disposable purchasing power.',
      },
      {
        id: 'mk2',
        operator: 'CONTEXTUALIZE',
        originalPhrase: 'everything else is just noise',
        rewritePhrase: 'everything unpriced—care, commons, and future risk—falls outside the ledger',
        note: 'Restricts market clearing to what its accounting actually sees.',
      },
    ],
    rawIr: {
      title: 'Price-Signal Moral Authority',
      summary:
        'Equates market clearing with revealed truth about value and dismisses non-transactional signals as noise.',
      verdict: 'Treats a cash register like the Oracle at Delphi.',
      axioms: [
        {
          id: 'a1',
          claim: 'Willingness to pay is the only valid proof that people value something.',
          provenance: 'explicit_in_text',
          quote: 'If people actually valued it, they would have paid for it',
        },
        {
          id: 'a2',
          claim: 'Purchasing power is distributed fairly enough that market outcomes reflect genuine need.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'growth', polarity: 'promote', weight: 0.9, quote: 'The market has spoken.' },
        { key: 'autonomy', polarity: 'promote', weight: 0.85, quote: 'they would have paid for it' },
        { key: 'agency', polarity: 'promote', weight: 0.8, quote: null },
        { key: 'solidarity', polarity: 'subordinate', weight: 0.8, quote: 'everything else is just noise' },
        { key: 'equality', polarity: 'subordinate', weight: 0.75, quote: null },
      ],
      operators: [
        { op: 'ABSTRACT', target: 'price clearing', effect: 'elevates sales outcomes into final authority ("spoken")', quote: 'The market has spoken.' },
        { op: 'NEGATE', target: 'unpriced value', effect: 'dismisses non-monetary signals as "noise"', quote: 'everything else is just noise' },
      ],
      constraints: ['reject(unpriced_claims)', 'reject(non_market_interventions)'],
    },
    transform: {
      instruction: 'Swap the premise: separate human need from funded purchasing power',
      targetLens: 'Civic Solidarity',
      transformedText:
        'The ledger has cleared. A price tag measures funded demand, not whether people needed it—everything unpriced, from care to commons, falls outside the register.',
      keptOperators: ['ABSTRACT', 'NEGATE'],
      axiomFlip: {
        from: 'Market price is an exhaustive truth-teller about human value.',
        to: 'Market price is a partial ledger bounded by who holds capital.',
      },
      fractureNote:
        'Keeps the crisp declarative tone while showing what the cash register cannot record.',
      verdict: 'Demotes the oracle back to a receipt printer.',
    },
  }),

  // ── CROSS-POLLINATION EXAMPLES: "Same machinery. Strange destination." ───────
  buildCase({
    slug: 'software-terms',
    category: 'cross-pollination',
    issueNumber: 'CROSS 01',
    headline: 'Who gets to pull the plug?',
    dek: 'A boilerplate Terms of Service clause ported into an expropriation decree reveals how unilateral revocation grammar survives a complete ideological inversion.',
    sourceLabel: 'Standard Software Terms of Service',
    sourceAuthor: 'Platform Legal Boilerplate',
    provenanceNote: 'Composite of standard SaaS termination boilerplate; the expropriation decree is an authored premise substitution, not a historical quotation.',
    sourceText:
      'We may modify, suspend, or terminate your access to the Service at any time, for any reason, without notice or liability. You retain no ownership interest in your account.',
    plateImage: '/images/plates/plate-eula-commissar.png',
    plateCaption: 'FIG. 04 — UNILATERAL TERMINATION ASSEMBLY',
    premiseQuestion: 'Who holds unilateral power to revoke access?',
    premiseFrom: 'Platform owner',
    premiseTo: 'Organized workers',
    seamNote:
      'Both passages claim unilateral revocation without recourse. The seam is real too: a Terms of Service revokes an account license; expropriation strips shareholders of capital.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'NEGATE',
        originalPhrase: 'at any time, for any reason, without notice or liability',
        rewritePhrase: 'at any hour, for any class necessity, without compensation to shareholders',
        note: 'Cancels due process and obligation in one unilateral clause.',
      },
      {
        id: 'p2',
        operator: 'DECOUPLE',
        originalPhrase: 'You retain no ownership interest in your account',
        rewritePhrase: 'The bourgeoisie retains no ownership interest in the digital means of production',
        note: 'Severs ongoing participation from any property claim.',
      },
    ],
    rawIr: {
      title: 'Unilateral Platform Sovereignty Clause',
      summary:
        'Asserts absolute revocable control over digital access while stripping the user of any property claim or due process.',
      verdict: 'Feudal tenancy dressed up in Arial 10pt. You own nothing and clicked "I Agree."',
      axioms: [
        {
          id: 'a1',
          claim: 'Access is a revocable privilege granted entirely at the owner’s discretion.',
          provenance: 'explicit_in_text',
          quote: 'modify, suspend, or terminate your access to the Service at any time, for any reason',
        },
        {
          id: 'a2',
          claim: 'Users hold zero property rights over their presence or work on the platform.',
          provenance: 'explicit_in_text',
          quote: 'You retain no ownership interest in your account.',
        },
        {
          id: 'a3',
          claim: 'Private boilerplate contract overrides reciprocal obligation or due process.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'autonomy', polarity: 'subordinate', weight: 0.96, quote: 'You retain no ownership interest in your account.' },
        { key: 'agency', polarity: 'subordinate', weight: 0.92, quote: 'without notice or liability' },
        { key: 'justice', polarity: 'subordinate', weight: 0.78, quote: 'for any reason, without notice or liability' },
        { key: 'equality', polarity: 'subordinate', weight: 0.72, quote: null },
      ],
      operators: [
        { op: 'NEGATE', target: 'reciprocity', effect: 'eliminates notice and liability in one clause', quote: 'without notice or liability' },
        { op: 'DECOUPLE', target: 'usage → ownership', effect: 'severs user presence from property claim', quote: 'You retain no ownership interest in your account.' },
      ],
      constraints: ['reject(user_ownership)', 'reject(platform_liability)'],
    },
    transform: {
      instruction: 'Swap premise: transfer unilateral revocation from platform owners to organized workers',
      targetLens: 'Expropriation Decree',
      transformedText:
        'The proletariat may expropriate, socialize, or abolish private monopoly over this platform at any hour, for any class necessity, without compensation to shareholders. The bourgeoisie retains no ownership interest in the digital means of production.',
      keptOperators: ['NEGATE', 'DECOUPLE'],
      axiomFlip: {
        from: 'Private platform owners hold unilateral revocable sovereignty over user accounts.',
        to: 'The organized working class holds unilateral revocable sovereignty over private monopolies.',
      },
      fractureNote:
        'Both claim unilateral power. The rewrite also changes who loses a property claim.',
      verdict: 'Identical power clause; new landlord.',
    },
  }),

  buildCase({
    slug: 'slow-tax',
    category: 'cross-pollination',
    issueNumber: 'CROSS 02',
    headline: 'When does rest become a moral debt?',
    dek: 'High-agency hustle advice (Founder / VC + Libertarian + Work Ethic) and Epicurean anti-ambition use the same moral accounting—one taxes comfort, the other taxes status.',
    sourceLabel: 'High-Agency Social Maxim',
    sourceAuthor: 'Founder Productivity Genre',
    provenanceNote: 'Composite of standard high-agency social media advice; rewrite is an authored Epicurean substitution.',
    sourceText:
      'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax on your potential.',
    plateImage: '/images/plates/plate-hustle-epicurus.png',
    plateCaption: 'FIG. 05 — EFFORT CONVERSION (TREADMILL A / B)',
    premiseQuestion: 'What silently taxes a human life?',
    premiseFrom: 'Comfort & ease',
    premiseTo: 'Endless status ambition',
    seamNote:
      'Both voices scold the reader with the same urgent "slow tax" ledger. Even preaching Epicurean peace, the cadence still sounds like a 5am accountability coach.',
    spanPairs: [
      {
        id: 'h1',
        operator: 'DECOUPLE',
        originalPhrase: 'Stop waiting for permission',
        rewritePhrase: 'Stop chasing permission from anxious strangers',
        note: 'Severs legitimate action from external social approval.',
      },
      {
        id: 'h2',
        operator: 'REVALUE',
        originalPhrase: 'comfort is just a slow tax on your potential',
        rewritePhrase: 'endless ambition is just a slow tax on the only life you get',
        note: 'Inverts a familiar good into a compounding hidden cost.',
      },
    ],
    rawIr: {
      title: 'Anti-Comfort High-Agency Maxim',
      summary:
        'Frames personal agency as the sole engine of outcomes and recasts comfort as a compounding hidden cost.',
      verdict: 'Calvinism with a standing desk.',
      axioms: [
        {
          id: 'a1',
          claim: 'Individual agency is the only reliable force behind outcomes.',
          provenance: 'explicit_in_text',
          quote: 'Nobody is coming to save you',
        },
        {
          id: 'a2',
          claim: 'Unrealized personal potential is a moral failure.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'agency', polarity: 'promote', weight: 1.0, quote: 'Nobody is coming to save you' },
        { key: 'ambition', polarity: 'promote', weight: 0.95, quote: 'your potential' },
        { key: 'autonomy', polarity: 'promote', weight: 0.9, quote: 'Stop waiting for permission' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.95, quote: 'comfort is just a slow tax' },
        { key: 'growth', polarity: 'promote', weight: 0.85, quote: null },
      ],
      operators: [
        { op: 'DECOUPLE', target: 'permission → action', effect: 'severs approval from legitimate action', quote: 'Stop waiting for permission' },
        { op: 'REVALUE', target: 'comfort', effect: 'comfort → compounding cost ("slow tax")', quote: 'comfort is just a slow tax on your potential' },
      ],
      constraints: ['reject(waiting_for_permission)', 'reject(external_rescue)'],
    },
    transform: {
      instruction: 'Swap premise: treat status ambition rather than comfort as the slow tax',
      targetLens: 'Epicurean Garden',
      transformedText:
        'Stop chasing permission from anxious strangers. Nobody is coming to hand you tranquility, and endless ambition is just a slow tax on the only life you get.',
      keptOperators: ['DECOUPLE', 'REVALUE'],
      axiomFlip: {
        from: 'Comfort is a compounding cost that ruins your potential.',
        to: 'Status ambition is a compounding cost that ruins your peace.',
      },
      fractureNote:
        'Same urgent imperative and "slow tax" metaphor—now lecturing you to opt out of the race.',
      verdict: 'Hustle cadence, garden axioms.',
    },
  }),

  buildCase({
    slug: 'dichotomy-of-control',
    category: 'cross-pollination',
    issueNumber: 'CROSS 03',
    headline: 'How close is an emperor to a Sand Hill Road memo?',
    dek: 'Marcus Aurelius’s boundary between inner judgment and outer fortune ports cleanly into venture capital—until you notice what it treats as the sole real good.',
    sourceLabel: 'Marcus Aurelius · Meditations (popular English paraphrase)',
    sourceAuthor: 'Marcus Aurelius',
    provenanceNote: 'Widely circulated English paraphrase of Meditations; rewrite is an authored venture-capital substitution.',
    sourceText:
      'You have power over your mind — not outside events. Realize this, and you will find strength.',
    plateImage: '/images/plates/plate-stoic-vc.png',
    plateCaption: 'FIG. 06 — CONTROL BOUNDARY, RECONFIGURED',
    premiseQuestion: 'Where does unshakeable leverage live?',
    premiseFrom: 'Inner moral judgment',
    premiseTo: 'Compounding execution velocity',
    seamNote:
      'Both draw a crisp wall between controllable craft and uncontrollable noise. The seam: Stoicism uses the wall to detach from outcomes; VC uses it to win a bigger outcome.',
    spanPairs: [
      {
        id: 'm1',
        operator: 'DECOMPOSE',
        originalPhrase: 'your mind — not outside events',
        rewritePhrase: 'your execution velocity — not macro interest rates',
        note: 'Splits reality cleanly into controllable internal craft vs. uncontrollable externals.',
      },
      {
        id: 'm2',
        operator: 'PERSPECTIVE_SHIFT',
        originalPhrase: 'Realize this, and you will find strength',
        rewritePhrase: 'Internalize this, and you will compound',
        note: 'Relocates power from external fortune to disciplined internal focus.',
      },
    ],
    rawIr: {
      title: 'Dichotomy of Control',
      summary:
        'Draws a hard boundary between internal judgment and external fortune, locating strength strictly inside cognitive sovereignty.',
      verdict: 'Clean boundary hygiene. Quietly assumes the mind itself is not an outside event.',
      axioms: [
        {
          id: 'a1',
          claim: 'Internal judgment is wholly within one’s control; external events are not.',
          provenance: 'explicit_in_text',
          quote: 'You have power over your mind — not outside events.',
        },
        {
          id: 'a2',
          claim: 'Resilience follows directly from accepting this boundary.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'virtue', polarity: 'promote', weight: 0.9, quote: 'find strength' },
        { key: 'agency', polarity: 'promote', weight: 0.95, quote: 'power over your mind' },
        { key: 'autonomy', polarity: 'promote', weight: 0.65, quote: 'not outside events' },
        { key: 'truth', polarity: 'promote', weight: 0.7, quote: 'Realize this' },
      ],
      operators: [
        { op: 'DECOMPOSE', target: 'experience', effect: 'splits world into {internal mind, external events}', quote: 'your mind — not outside events' },
        { op: 'PERSPECTIVE_SHIFT', target: 'source of strength', effect: 'moves leverage from fortune to judgment', quote: 'Realize this, and you will find strength' },
      ],
      constraints: ['reject(dependence_on_external_outcomes)'],
    },
    transform: {
      instruction: 'Swap premise: replace inner virtue with compounding execution velocity',
      targetLens: 'Founder / VC',
      transformedText:
        'You have power over your execution velocity — not macro interest rates. Internalize this, and you will compound.',
      keptOperators: ['DECOMPOSE', 'PERSPECTIVE_SHIFT'],
      axiomFlip: {
        from: 'Inner virtue is the sole true good; external fortune is indifferent.',
        to: 'Compounding execution is the sole true good; macro noise is indifferent.',
      },
      fractureNote:
        'Stoicism detaches from outcomes; venture capital detaches from noise in order to maximize outcomes.',
      verdict: 'Same dichotomy of control, priced in equity.',
    },
  }),
];

export const CORE_CASES = EDITORIAL_CASES.filter((c) => c.category === 'core');
export const CROSS_POLLINATION_CASES = EDITORIAL_CASES.filter((c) => c.category === 'cross-pollination');

export function findEditorialCase(slug: string): EditorialCase | null {
  return EDITORIAL_CASES.find((c) => c.slug === slug) || null;
}
