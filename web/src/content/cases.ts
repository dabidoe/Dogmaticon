import {
  formatTransformReply,
  normalizeBeliefIr,
  scoreWorldviewMix,
} from '../../shared/beliefIr.js';
import type { BeliefIr, TransformResult, WorldviewMix } from '../lib/types';

export interface SpanPair {
  id: string;
  operator: string;
  originalPhrase: string;
  rewritePhrase: string;
  note: string;
}

export interface EditorialCase {
  slug: string;
  issueNumber: string;
  headline: string;
  dek: string;
  sourceLabel: string;
  sourceAuthor: string;
  sourceText: string;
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
  issueNumber: string;
  headline: string;
  dek: string;
  sourceLabel: string;
  sourceAuthor: string;
  sourceText: string;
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
    issueNumber: input.issueNumber,
    headline: input.headline,
    dek: input.dek,
    sourceLabel: input.sourceLabel,
    sourceAuthor: input.sourceAuthor,
    sourceText: input.sourceText,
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
  buildCase({
    slug: 'software-terms',
    issueNumber: 'CASE 01',
    headline: 'Who gets to pull the plug?',
    dek: 'A boilerplate Terms of Service clause and a 1917 expropriation decree share the exact same unilateral power grammar. Only the landlord changes.',
    sourceLabel: 'Standard Software Terms of Service',
    sourceAuthor: 'Platform Legal Boilerplate',
    sourceText:
      'We may modify, suspend, or terminate your access to the Service at any time, for any reason, without notice or liability. You retain no ownership interest in your account.',
    premiseQuestion: 'Who holds unilateral power to revoke access?',
    premiseFrom: 'Platform owner',
    premiseTo: 'Organized workers',
    seamNote:
      'Both passages claim unilateral revocation without recourse. The rewrite also exposes the seam: a Terms of Service strips a user of an account; expropriation strips shareholders of capital.',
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
      instruction: 'Make this into a communist manifesto',
      targetLens: 'Communist Manifesto',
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
    issueNumber: 'CASE 02',
    headline: 'When does rest become a moral debt?',
    dek: 'High-agency hustle advice and Epicurean anti-ambition use the exact same moral accounting—one treats comfort as a hidden tax, the other treats status as the tax.',
    sourceLabel: 'High-Agency Social Maxim',
    sourceAuthor: 'Founder Productivity Genre',
    sourceText:
      'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax on your potential.',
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
      instruction: 'Rewrite this as an Epicurean',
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
    issueNumber: 'CASE 03',
    headline: 'How close is an emperor to a Sand Hill Road memo?',
    dek: 'Marcus Aurelius’s boundary between inner judgment and outer fortune ports cleanly into venture capital—until you notice what it treats as the sole real good.',
    sourceLabel: 'Marcus Aurelius · Meditations (IV / VI)',
    sourceAuthor: 'Marcus Aurelius',
    sourceText:
      'You have power over your mind — not outside events. Realize this, and you will find strength.',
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
      instruction: 'Rewrite as a Silicon Valley VC',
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

export function findEditorialCase(slug: string): EditorialCase | null {
  return EDITORIAL_CASES.find((c) => c.slug === slug) || null;
}
