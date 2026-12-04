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

export interface SwapOption {
  targetLens: string;
  premiseTo: string;
  transformedText: string;
  plateImage?: string;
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
  plateImage?: string;
  plateCaption?: string;
  premiseQuestion: string;
  premiseFrom: string;
  premiseTo: string;
  seamNote: string;
  spanPairs: SpanPair[];
  ir: BeliefIr;
  worldviewMix: WorldviewMix;
  transform: TransformResult;
  altSwaps?: SwapOption[];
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
  plateImage?: string;
  plateCaption?: string;
  premiseQuestion: string;
  premiseFrom: string;
  premiseTo: string;
  seamNote: string;
  spanPairs: SpanPair[];
  rawIr: Record<string, unknown>;
  transform: TransformResult;
  altSwaps?: SwapOption[];
}): EditorialCase {
  const ir = normalizeBeliefIr(
    { ...input.rawIr, source: { text: input.sourceText, author: input.sourceAuthor } },
    input.sourceText,
  ) as unknown as BeliefIr;
  const worldviewMix = scoreWorldviewMix(ir) as unknown as WorldviewMix;
  const compactReply = (formatTransformReply as (t: unknown, opts?: { shareUrl?: string | null }) => string)(
    input.transform,
    { shareUrl: `https://dogmaticon.d0gma.workers.dev/s/${input.slug}` },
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
    altSwaps: input.altSwaps,
    compactReply,
  };
}

export const EDITORIAL_CASES: EditorialCase[] = [
  // ── HISTORICAL BENCHMARKS: Famous arguments under premise swap ──────────────
  buildCase({
    slug: 'unexamined-life',
    plateImage: '/images/plates/plate-founder-socrates.webp',
    plateCaption: 'FIG. 01 — Athenian self-examination, retrofitted with podcast mic and seed-fund deck.',
    category: 'cross-pollination',
    issueNumber: 'CLASSIC 01',
    headline: 'Socrates, if he had a newsletter and a seed fund',
    dek: 'Socrates declares constant philosophical scrutiny the highest human good. Keep his exact aphoristic verdict and hand the mic to a Silicon Valley hustle podcast.',
    sourceLabel: 'Socrates · Plato’s Apology (399 BC)',
    sourceAuthor: 'Socrates (via Plato)',
    provenanceNote: 'Public-domain translation (Harold North Fowler / Benjamin Jowett); rewritten as Founder / VC.',
    sourceText:
      'The unexamined life is not worth living. To talk every day about virtue and the other things about which you hear me talking and examining myself and others is the greatest good to man.',
    premiseQuestion: 'What makes a human life worth living?',
    premiseFrom: 'Conscious self-examination and inquiry into virtue define a worthwhile life',
    premiseTo: 'Relentless self-optimization, public posting, and compounding leverage define a worthwhile life',
    seamNote:
      'Socrates’s relentless daily self-scrutiny maps eerily onto optimization culture—swap "virtue" for "ROI" and ancient Athens sounds like a LinkedIn thread.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'REVALUE',
        originalPhrase: 'The unexamined life is not worth living.',
        rewritePhrase: 'The unmonetized life is not worth shipping.',
        note: 'Keeps the ruthless six-word dismissal of ordinary living, swapped into startup jargon.',
      },
      {
        id: 'p2',
        operator: 'ABSTRACT',
        originalPhrase: 'examining myself and others is the greatest good to man',
        rewritePhrase: 'optimizing myself and others is the highest-ROI habit known to man',
        note: 'Turns Socratic moral inquiry into a universal productivity dogma.',
      },
    ],
    rawIr: {
      title: 'The Unexamined Life (Socrates)',
      summary: 'Declares that a human life without daily moral inquiry and self-examination lacks worth, elevating philosophical examination as the highest good.',
      verdict: 'Sets an uncompromising bar: living well requires putting your own life on trial every day.',
      axioms: [
        {
          id: 'a1',
          claim: 'A life without reflective self-examination is not worth living.',
          provenance: 'explicit_in_text',
          quote: 'The unexamined life is not worth living.',
        },
        {
          id: 'a2',
          claim: 'Daily discussion of virtue and questioning oneself and others is humanity’s highest good.',
          provenance: 'explicit_in_text',
          quote: 'examining myself and others is the greatest good to man.',
        },
        {
          id: 'a3',
          claim: 'Unreflective happiness, custom, or quiet comfort cannot justify a human existence on their own.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'truth', polarity: 'promote', weight: 0.95, quote: 'examining myself and others' },
        { key: 'virtue', polarity: 'promote', weight: 0.95, quote: 'talk every day about virtue' },
        { key: 'agency', polarity: 'promote', weight: 0.75, quote: 'The unexamined life is not worth living.' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.7, quote: 'The unexamined life is not worth living.' },
        { key: 'tradition', polarity: 'subordinate', weight: 0.55, quote: 'examining myself and others' },
      ],
      operators: [
        {
          op: 'REVALUE',
          target: 'ordinary unexamined living',
          effect: 'Strips routine, unquestioned life of intrinsic worth.',
          quote: 'The unexamined life is not worth living.',
        },
        {
          op: 'RECURSE',
          target: 'self and moral beliefs',
          effect: 'Turns daily questioning back onto oneself as well as others.',
          quote: 'examining myself and others',
        },
        {
          op: 'ABSTRACT',
          target: 'philosophical dialogue',
          effect: 'Elevates daily inquiry into the universal highest good for humanity.',
          quote: 'is the greatest good to man.',
        },
      ],
      constraints: ['reject(unreflective_living)', 'reject(uncritical_comfort)'],
    },
    transform: {
      instruction: 'Rewrite as Founder / VC',
      targetLens: 'Founder / VC',
      transformedText:
        'The unmonetized life is not worth shipping. To post every day about leverage and the other frameworks you hear me pitching and optimizing myself and others is the highest-ROI habit known to man.',
      keptOperators: ['REVALUE', 'ABSTRACT'],
      axiomFlip: {
        from: 'Conscious self-examination and inquiry into virtue define a worthwhile life',
        to: 'Relentless self-optimization, public posting, and compounding leverage define a worthwhile life',
      },
      fractureNote:
        'Turns out the structural distance between an Athenian gadfly and a growth-mindset founder is mostly just replacing "virtue" with "leverage."',
      verdict: 'Same uncompromising daily audit; traded the agora for a podcast mic.',
    },
    altSwaps: [
      {
        targetLens: 'Epicureanism',
        premiseTo: 'Unhurried presence, friendship, and simple joy define a worthwhile life',
        transformedText:
          'The over-examined life is scarcely lived at all. To weigh every pleasure and friendship under constant cross-examination is not the greatest good to man, but a quiet way to starve the day of joy.',
        plateImage: '/images/plates/plate-epicurean-socrates.webp',
      },
      {
        targetLens: 'Corporate HR',
        premiseTo: 'Documented alignment and daily KPI reviews define a worthwhile contributor',
        transformedText:
          'The undocumented workflow is not worth scaling. To sync every day about alignment and the other OKRs you hear me cascading and auditing myself and others is the greatest value-add to the org.',
        plateImage: '/images/plates/plate-hr-socrates.webp',
      },
    ],
  }),

  buildCase({
    slug: 'feared-than-loved',
    plateImage: '/images/plates/plate-machiavelli-hr.webp',
    plateCaption: 'FIG. 02 — Renaissance statecraft, issued a corporate lanyard and alignment rubric.',
    category: 'cross-pollination',
    issueNumber: 'CLASSIC 02',
    headline: 'How close is Machiavelli to a Corporate HR memo?',
    dek: 'Machiavelli argues that fear outlasts love because a ruler controls punishment, not gratitude. Keep his exact durability test and drop it straight into People Ops.',
    sourceLabel: 'Niccolò Machiavelli · The Prince (1513)',
    sourceAuthor: 'Niccolò Machiavelli',
    provenanceNote: 'Public-domain translation (W. K. Marriott); rewritten as Corporate HR while preserving conditional ranking and causal contrast.',
    sourceText:
      'It is much safer to be feared than loved, if one of the two must be lacking. For love is preserved by the link of obligation which, owing to the baseness of men, is broken at every opportunity for their advantage; but fear preserves you by a dread of punishment which never fails.',
    premiseQuestion: 'What actually keeps an organization in line?',
    premiseFrom: 'Fear of punishment is the only incentive a prince controls reliably',
    premiseTo: 'Documented compliance outlasts culture perks the moment a better offer arrives',
    seamNote:
      'Barely a word of Machiavelli’s logic had to change to sound like a Q3 HR off-site—which says something uncomfortable about both Renaissance Florence and modern management.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'REVALUE',
        originalPhrase: 'much safer to be feared than loved',
        rewritePhrase: 'much safer to be aligned than liked',
        note: 'Swaps Renaissance terror for HR euphemism using the exact same comparative ranking.',
      },
      {
        id: 'p2',
        operator: 'DEPENDENCY_TRACE',
        originalPhrase: 'love is preserved by the link of obligation',
        rewritePhrase: 'morale is preserved by the link of culture perks',
        note: 'Traces loyalty back to the fragile mechanism keeping it alive.',
      },
      {
        id: 'p3',
        operator: 'DECOUPLE',
        originalPhrase: 'a dread of punishment which never fails',
        rewritePhrase: 'a documented PIP which never fails',
        note: 'Replaces the prince’s scaffold with a performance improvement plan while keeping the exact closing cadence.',
      },
    ],
    rawIr: {
      title: 'Feared vs. Loved (Machiavelli)',
      summary: 'Argues that a ruler should choose fear over love because gratitude can be broken for self-interest, whereas dread of punishment remains under the ruler’s control.',
      verdict: 'Treats political durability as an engineering problem where only coercive leverage is dependable.',
      axioms: [
        {
          id: 'a1',
          claim: 'Fear is safer than love when a ruler cannot secure both.',
          provenance: 'explicit_in_text',
          quote: 'It is much safer to be feared than loved, if one of the two must be lacking.',
        },
        {
          id: 'a2',
          claim: 'People reliably break obligations whenever self-interest makes it profitable.',
          provenance: 'explicit_in_text',
          quote: 'broken at every opportunity for their advantage',
        },
        {
          id: 'a3',
          claim: 'Only incentives controlled directly by the ruler count as politically dependable.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'security', polarity: 'promote', weight: 0.95, quote: 'much safer to be feared than loved' },
        { key: 'order', polarity: 'promote', weight: 0.85, quote: 'fear preserves you by a dread of punishment' },
        { key: 'mercy', polarity: 'subordinate', weight: 0.8, quote: 'love is preserved by the link of obligation' },
        { key: 'community', polarity: 'subordinate', weight: 0.7, quote: 'owing to the baseness of men' },
      ],
      operators: [
        {
          op: 'REVALUE',
          target: 'fear vs. love',
          effect: 'Ranks fear above love as the safer foundation of rule.',
          quote: 'much safer to be feared than loved',
        },
        {
          op: 'DEPENDENCY_TRACE',
          target: 'political stability',
          effect: 'Ties stability to the underlying enforcement mechanism (obligation vs. dread).',
          quote: 'love is preserved by the link of obligation',
        },
        {
          op: 'DECOUPLE',
          target: 'legitimacy and affection',
          effect: 'Separates secure rule from being loved by the governed.',
          quote: 'if one of the two must be lacking',
        },
      ],
      constraints: ['reject(reliance_on_gratitude)', 'reject(unconditional_trust)'],
    },
    transform: {
      instruction: 'Rewrite as Corporate HR',
      targetLens: 'Corporate HR',
      transformedText:
        'It is much safer to be aligned than liked, if one of the two must be lacking. For morale is preserved by the link of culture perks which, owing to Q3 turnover, is broken at every opportunity for a competing offer; but compliance preserves you by a documented PIP which never fails.',
      keptOperators: ['REVALUE', 'DEPENDENCY_TRACE', 'DECOUPLE'],
      axiomFlip: {
        from: 'Fear of punishment is the only incentive a prince controls reliably',
        to: 'Documented compliance outlasts culture perks the moment a better offer arrives',
      },
      fractureNote:
        'Machiavelli’s cadence slides into HR prose with almost zero friction—exposing how much administrative language is just soft-spoken deterrence.',
      verdict: 'Same 1513 power calculus; swapped the dungeon for a performance review.',
    },
    altSwaps: [
      {
        targetLens: 'Civic Solidarity',
        premiseTo: 'Shared stake and mutual trust outlast any threat of punishment',
        transformedText:
          'It is far safer to be trusted than feared, if one of the two must be lacking. For fear is preserved by a threat of punishment which, owing to the resilience of free people, collapses the moment the grip weakens; but trust preserves you by a shared stake that outlasts any ruler.',
        plateImage: '/images/plates/plate-machiavelli-solidarity.webp',
      },
      {
        targetLens: 'Agape',
        premiseTo: 'Unconditional mercy breaks cycles of retaliation that coercion only deepens',
        transformedText:
          'It is far braver to love than to intimidate, even when one must be risked. For fear is preserved by a dread of punishment which hardens every heart it binds; but mercy preserves you by a grace that disarms the enemy before the sword is drawn.',
        plateImage: '/images/plates/plate-machiavelli-agape.webp',
      },
    ],
  }),

  buildCase({
    slug: 'butcher-brewer-baker',
    plateImage: '/images/plates/plate-smith-marx.webp',
    plateCaption: 'FIG. 03 — Invisible-hand exchange, routed through collective rationing machinery.',
    category: 'cross-pollination',
    issueNumber: 'CLASSIC 03',
    headline: 'Adam Smith’s exact sentence, turned into a Marxist manifesto',
    dek: 'Adam Smith argues that everyday provision runs on aligned self-interest rather than goodwill. Keep his exact "not from X, but from Y" machine and flip it to its polar opposite.',
    sourceLabel: 'Adam Smith · The Wealth of Nations (1776)',
    sourceAuthor: 'Adam Smith',
    provenanceNote: 'Public-domain text (Book I, Chapter II); rewritten as a Marxist Manifesto while preserving the paired contrast.',
    sourceText:
      'It is not from the benevolence of the butcher, the brewer, or the baker that we expect our dinner, but from their regard to their own interest. We address ourselves, not to their humanity but to their self-love, and never talk to them of our own necessities but of their advantages.',
    premiseQuestion: 'What actually moves the other side of the transaction?',
    premiseFrom: 'Aligned self-interest scales more reliably than voluntary goodwill',
    premiseTo: 'Organized labor leverage extracts concessions that employer conscience never will',
    seamNote:
      'Smith and Marx share the exact same unsentimental disbelief in voluntary charity—swap mutual trade for class leverage and the sentence turns 180 degrees without dropping a beat.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'DECOUPLE',
        originalPhrase: 'not from the benevolence of the butcher, the brewer, or the baker',
        rewritePhrase: 'not from the generosity of the landlord, the banker, or the shareholder',
        note: 'Swaps the three local tradesmen for three capital-owning roles in the exact same cadence.',
      },
      {
        id: 'p2',
        operator: 'DEPENDENCY_TRACE',
        originalPhrase: 'from their regard to their own interest',
        rewritePhrase: 'from their need to extract our surplus labor',
        note: 'Replaces benign self-interest with structural extraction as the hidden engine.',
      },
      {
        id: 'p3',
        operator: 'REVALUE',
        originalPhrase: 'not to their humanity but to their self-love',
        rewritePhrase: 'not to their conscience but to our collective strike',
        note: 'Flips which unsentimental lever actually produces results.',
      },
    ],
    rawIr: {
      title: 'The Butcher, the Brewer, and the Baker',
      summary: 'Argues that reliable daily provision comes from appealing to others’ self-interest rather than depending on their charity or sympathy.',
      verdict: 'Treats self-interest not as a moral flaw, but as a more dependable coordination mechanism than goodwill.',
      axioms: [
        {
          id: 'a1',
          claim: 'Daily provision depends on trading partners pursuing their own interest, not benevolence.',
          provenance: 'explicit_in_text',
          quote: 'It is not from the benevolence of the butcher, the brewer, or the baker that we expect our dinner, but from their regard to their own interest.',
        },
        {
          id: 'a2',
          claim: 'Persuasion works best by naming the other party’s advantage rather than your own need.',
          provenance: 'explicit_in_text',
          quote: 'never talk to them of our own necessities but of their advantages.',
        },
        {
          id: 'a3',
          claim: 'Voluntary altruism is too scarce or uneven to coordinate complex societies.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'autonomy', polarity: 'promote', weight: 0.85, quote: 'regard to their own interest' },
        { key: 'agency', polarity: 'promote', weight: 0.8, quote: 'of their advantages' },
        { key: 'growth', polarity: 'promote', weight: 0.7, quote: 'expect our dinner' },
        { key: 'mercy', polarity: 'subordinate', weight: 0.75, quote: 'not from the benevolence' },
        { key: 'solidarity', polarity: 'subordinate', weight: 0.65, quote: 'not to their humanity' },
      ],
      operators: [
        {
          op: 'DECOUPLE',
          target: 'good outcomes and noble motives',
          effect: 'Separates reliable provision from benevolent intention.',
          quote: 'not from the benevolence of the butcher, the brewer, or the baker',
        },
        {
          op: 'DEPENDENCY_TRACE',
          target: 'social cooperation',
          effect: 'Traces daily supply to aligned self-interest.',
          quote: 'from their regard to their own interest',
        },
        {
          op: 'REVALUE',
          target: 'self-love',
          effect: 'Rehabilitates self-interest as a practical social engine.',
          quote: 'not to their humanity but to their self-love',
        },
      ],
      constraints: ['reject(relying_on_charity)', 'reject(appealing_to_need_alone)'],
    },
    transform: {
      instruction: 'Rewrite as a Marxist Manifesto',
      targetLens: 'Marxist Manifesto',
      transformedText:
        'It is not from the generosity of the landlord, the banker, or the shareholder that we receive our wages, but from their need to extract our surplus labor. We appeal not to their conscience but to our collective strike, and never speak to them of our gratitude but of our leverage.',
      keptOperators: ['DECOUPLE', 'DEPENDENCY_TRACE', 'REVALUE'],
      axiomFlip: {
        from: 'Aligned self-interest scales more reliably than voluntary goodwill',
        to: 'Organized labor leverage extracts concessions that employer conscience never will',
      },
      fractureNote:
        'Both Adam Smith and Karl Marx dismiss appeals to goodwill—which is why Smith’s most famous capitalist sentence converts into class struggle almost effortlessly.',
      verdict: 'Polar opposite economics; identical contempt for relying on the other side’s kindness.',
    },
    altSwaps: [
      {
        targetLens: 'Civic Solidarity',
        premiseTo: 'Shared fate and mutual care sustain communities when market incentives fail',
        transformedText:
          'It is not from the profit motive of the neighbor, the nurse, or the teacher that a town survives its worst week, but from their regard for a shared fate. We address ourselves, not to their invoice but to their solidarity, and never talk to them of our leverage but of our mutual need.',
        plateImage: '/images/plates/plate-smith-solidarity.webp',
      },
    ],
  }),

  buildCase({
    slug: 'power-concedes-nothing',
    plateImage: '/images/plates/plate-douglass-leverage.webp',
    plateCaption: 'FIG. 04 — Structural leverage apparatus; polite petitions excluded from load path.',
    category: 'cross-pollination',
    issueNumber: 'CLASSIC 04',
    headline: 'Does leverage only apply to politics—or to the self?',
    dek: 'Frederick Douglass states an iron law of political power: silence sets the ceiling of injustice. Keep his exact cadence and turn the same law inward toward Stoic self-command.',
    sourceLabel: 'Frederick Douglass · West India Emancipation (1857)',
    sourceAuthor: 'Frederick Douglass',
    provenanceNote: 'Public-domain speech excerpt (Canandaigua, NY, August 3, 1857); rewritten under Stoicism while preserving the universal law and diagnostic rule.',
    sourceText:
      'Power concedes nothing without a demand. It never did and it never will. Find out just what any people will quietly submit to and you have found out the exact measure of injustice and wrong which will be imposed upon them.',
    premiseQuestion: 'Where does the decisive struggle happen?',
    premiseFrom: 'Injustice expands to fill whatever a people will tolerate without organized resistance',
    premiseTo: 'Unchecked impulse expands to govern whatever a person will indulge without inner discipline',
    seamNote:
      'Douglass’s argument is a structural law about boundary-setting. Turning it inward keeps the exact rigor, while revealing the huge gulf between collective liberation and private self-control.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'ABSTRACT',
        originalPhrase: 'Power concedes nothing without a demand.',
        rewritePhrase: 'Appetite concedes nothing without discipline.',
        note: 'States an invariant law in six words.',
      },
      {
        id: 'p2',
        operator: 'DEPENDENCY_TRACE',
        originalPhrase: 'what any people will quietly submit to',
        rewritePhrase: 'what impulse a person will quietly indulge',
        note: 'Ties the imposed outcome directly to the threshold of passive acceptance.',
      },
      {
        id: 'p3',
        operator: 'CONTEXTUALIZE',
        originalPhrase: 'exact measure of injustice and wrong which will be imposed upon them',
        rewritePhrase: 'exact measure of restlessness and dependence which will govern them',
        note: 'Shifts the domain from external tyranny to internal mastery.',
      },
    ],
    rawIr: {
      title: 'Power Concedes Nothing Without a Demand',
      summary: 'Argues that entrenched power never reforms itself voluntarily; the level of injustice a people endures is determined by what they quietly tolerate.',
      verdict: 'Refuses the comforting belief that moral persuasion alone moves entrenched authority.',
      axioms: [
        {
          id: 'a1',
          claim: 'Power never yields voluntarily without an active demand.',
          provenance: 'explicit_in_text',
          quote: 'Power concedes nothing without a demand. It never did and it never will.',
        },
        {
          id: 'a2',
          claim: 'Quiet submission sets the exact boundary of the injustice imposed.',
          provenance: 'explicit_in_text',
          quote: 'Find out just what any people will quietly submit to and you have found out the exact measure of injustice and wrong which will be imposed upon them.',
        },
        {
          id: 'a3',
          claim: 'Entrenched institutions do not self-correct out of conscience alone.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'justice', polarity: 'promote', weight: 0.95, quote: 'exact measure of injustice and wrong' },
        { key: 'agency', polarity: 'promote', weight: 0.9, quote: 'without a demand' },
        { key: 'solidarity', polarity: 'promote', weight: 0.8, quote: 'what any people will quietly submit to' },
        { key: 'autonomy', polarity: 'promote', weight: 0.75, quote: 'Power concedes nothing' },
        { key: 'order', polarity: 'subordinate', weight: 0.7, quote: 'quietly submit to' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.6, quote: 'quietly submit to' },
      ],
      operators: [
        {
          op: 'ABSTRACT',
          target: 'entrenched power',
          effect: 'States a universal historical law about how power behaves.',
          quote: 'Power concedes nothing without a demand. It never did and it never will.',
        },
        {
          op: 'DEPENDENCY_TRACE',
          target: 'imposed injustice',
          effect: 'Ties the scale of oppression directly to the threshold of quiet submission.',
          quote: 'Find out just what any people will quietly submit to and you have found out the exact measure of injustice and wrong',
        },
        {
          op: 'NEGATE',
          target: 'voluntary reform by power',
          effect: 'Rules out passive waiting as a viable path to justice.',
          quote: 'It never did and it never will.',
        },
      ],
      constraints: ['reject(passive_submission)', 'reject(waiting_for_voluntary_reform)'],
    },
    transform: {
      instruction: 'Rewrite through Stoicism',
      targetLens: 'Stoicism',
      transformedText:
        'Appetite concedes nothing without discipline. It never did and it never will. Find out just what impulse a person will quietly indulge and you have found out the exact measure of restlessness and dependence which will govern them.',
      keptOperators: ['ABSTRACT', 'DEPENDENCY_TRACE', 'NEGATE'],
      axiomFlip: {
        from: 'Injustice expands to fill whatever a people will tolerate without organized resistance',
        to: 'Unchecked impulse expands to govern whatever a person will indulge without inner discipline',
      },
      fractureNote:
        'The cadence fits Stoic self-command seamlessly—which also shows why turning political claims inward can quietly erase the external oppressor.',
      verdict: 'Identical law of boundaries; flipping the target from empire to ego changes the entire ethic.',
    },
    altSwaps: [
      {
        targetLens: 'Realpolitik',
        premiseTo: 'Geopolitical rivals expand into whatever vacuum a state leaves undefended',
        transformedText:
          'Rivals concede nothing without deterrence. They never did and they never will. Find out just what border a state will quietly leave undefended and you have found out the exact measure of territory which will be taken from them.',
        plateImage: '/images/plates/plate-douglass-realpolitik.webp',
      },
    ],
  }),

  buildCase({
    slug: 'time-is-money',
    plateImage: '/images/plates/plate-franklin-nap.webp',
    plateCaption: 'FIG. 05 — Hourly thrift ledger suspended indefinitely for afternoon rest.',
    category: 'cross-pollination',
    issueNumber: 'CLASSIC 05',
    headline: 'Benjamin Franklin’s thrift sermon, hijacked by a quiet quitter',
    dek: 'Franklin turns idle afternoon hours into thrown-away silver. Hand his exact ledger math to a burned-out quiet quitter and watch the lanyard catch fire.',
    sourceLabel: 'Benjamin Franklin · Advice to a Young Tradesman (1748)',
    sourceAuthor: 'Benjamin Franklin',
    provenanceNote: 'Public-domain essay excerpt; rewritten as a Quiet Quitter while preserving the equation and ledger proof.',
    sourceText:
      'Remember that time is money. He that can earn ten shillings a day by his labour, and goes abroad, or sits idle, one half of that day, has really spent, or rather thrown away, five shillings besides.',
    premiseQuestion: 'Who is actually getting robbed?',
    premiseFrom: 'Every waking hour has a wage value, so unmonetized rest is lost money',
    premiseTo: 'Trading sunlight for corporate theater is throwing away your actual life',
    seamNote:
      'Franklin’s move is pure re-accounting: rename leisure as theft. Flip who is doing the robbing and the exact same arithmetic mocks modern office life.',
    spanPairs: [
      {
        id: 'p1',
        operator: 'REVALUE',
        originalPhrase: 'time is money',
        rewritePhrase: 'a calendar invite is a mugging',
        note: 'Inverts the opening equation from thrift maxim into deadpan insult.',
      },
      {
        id: 'p2',
        operator: 'DEPENDENCY_TRACE',
        originalPhrase: 'earn ten shillings a day by his labour, and goes abroad, or sits idle, one half of that day',
        rewritePhrase: 'trades ten hours of sunlight to build someone else’s deck, and calls it a career',
        note: 'Runs the exact same worked-example proof with the opposite baseline.',
      },
      {
        id: 'p3',
        operator: 'REVALUE',
        originalPhrase: 'really spent, or rather thrown away, five shillings besides',
        rewritePhrase: 'not earned a living, or rather thrown away, half his pulse for a lanyard',
        note: 'Keeps the stinging "not just spent, but thrown away" punchline.',
      },
    ],
    rawIr: {
      title: 'Time Is Money (Benjamin Franklin)',
      summary: 'Equates time directly with forgone wages, framing half a day of leisure as literally throwing away five shillings.',
      verdict: 'Turns every unbilled hour into an overdraft against potential earnings.',
      axioms: [
        {
          id: 'a1',
          claim: 'Time is directly convertible to money.',
          provenance: 'explicit_in_text',
          quote: 'Remember that time is money.',
        },
        {
          id: 'a2',
          claim: 'Sitting idle for half a workday is equivalent to throwing away half a day’s wages.',
          provenance: 'explicit_in_text',
          quote: 'sits idle, one half of that day, has really spent, or rather thrown away, five shillings besides.',
        },
        {
          id: 'a3',
          claim: 'Paid work is continuously available and an hour’s worth is measured by its market wage.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'duty', polarity: 'promote', weight: 0.9, quote: 'by his labour' },
        { key: 'growth', polarity: 'promote', weight: 0.85, quote: 'time is money' },
        { key: 'agency', polarity: 'promote', weight: 0.8, quote: 'earn ten shillings a day' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.95, quote: 'sits idle, one half of that day, has really spent, or rather thrown away' },
      ],
      operators: [
        {
          op: 'REVALUE',
          target: 'leisure / idle time',
          effect: 'Reclassifies free rest as an active financial loss.',
          quote: 'really spent, or rather thrown away, five shillings besides.',
        },
        {
          op: 'DEPENDENCY_TRACE',
          target: 'cost of idleness',
          effect: 'Ties the value of an hour to the ten-shilling daily wage rate.',
          quote: 'He that can earn ten shillings a day by his labour',
        },
      ],
      constraints: ['reject(unmonetized_idleness)', 'reject(ignoring_opportunity_cost)'],
    },
    transform: {
      instruction: 'Rewrite as a Quiet Quitter',
      targetLens: 'Quiet Quitter',
      transformedText:
        'Remember that a calendar invite is a mugging. He that trades ten hours of sunlight to build someone else’s deck, and calls it a career, has not earned a living, or rather thrown away, half his pulse for a lanyard.',
      keptOperators: ['REVALUE', 'DEPENDENCY_TRACE'],
      axiomFlip: {
        from: 'Every waking hour has a wage value, so unmonetized rest is lost money',
        to: 'Trading sunlight for corporate theater is throwing away your actual life',
      },
      fractureNote:
        'Turns Franklin’s thrifty scolding back on the very hustle culture that quotes him.',
      verdict: 'Same opportunity-cost arithmetic; opposite verdict on who got scammed.',
    },
    altSwaps: [
      {
        targetLens: 'Epicureanism',
        premiseTo: 'Peaceful hours are the real wealth, so chasing unneeded wages is spent life',
        transformedText:
          'Remember that money is only borrowed time. He that trades ten hours of peace for wages he does not need, and calls it thrift, has not earned a surplus, but rather spent half his life to buy a smaller cage.',
      },
    ],
  }),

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

  // ── LIVE-COMPILED QUOTES & PREMISE SWAPS (Jev + Muse) ─────────────────────
  buildCase({
    "slug": "stand-out-of-my-sun",
    plateImage: '/images/plates/plate-diogenes-realestate.webp',
    plateCaption: 'FIG. 06 — Ascetic barrel upgraded to monetized rooftop solar equity.',
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 06",
    "headline": "Diogenes, rebranded as a luxury real-estate founder",
    "dek": "Diogenes tells Alexander that needing nothing beats conquering Asia. Keep the exact wealth-inversion grammar and hand it to a founder pitching asset ownership.",
    "sourceLabel": "Diogenes of Sinope · Lives of the Eminent Philosophers",
    "sourceAuthor": "Diogenes of Sinope (via Diogenes Laërtius)",
    "provenanceNote": "Public-domain paraphrase of Diogenes to Alexander the Great; rewritten as a luxury real-estate / founder pitch.",
    "sourceText": "Stand a little out of my sun. The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door.",
    "premiseQuestion": "What makes someone genuinely rich?",
    "premiseFrom": "True richness consists in needing nothing and being free from dependence",
    "premiseTo": "True richness consists in owning everything, maximizing assets, and eliminating dependence on others",
    "seamNote": "Diogenes’s ascetic mic-drop flips cleanly into founder-bro asset maximalism once \"needing nothing\" becomes \"owning the sun.\"",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "REVALUE",
        "originalPhrase": "The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door.",
        "rewritePhrase": "Step into your sun.",
        "note": "The aphoristic brevity clashes with the pitch's need for relentless benefit-stacking and valuation hype."
      }
    ],
    "rawIr": {
      "title": "Wanting Nothing Exceeds Imperial Riches",
      "summary": "The passage asserts that contentment without wants constitutes greater true richness than imperial conquest and power, assuming freedom from need is the measure of wealth.",
      "verdict": "A Diogenes-like inversion: needing nothing outranks conquering Asia and sleeping guarded.",
      "axioms": [
        {
          "id": "a1",
          "claim": "The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door.",
          "provenance": "explicit_in_text",
          "quote": "The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door."
        },
        {
          "id": "a2",
          "claim": "True richness consists in needing nothing and being free from dependence, rather than in possessing territory or power.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "ambition",
          "polarity": "subordinate",
          "weight": 0.99,
          "quote": null
        },
        {
          "key": "comfort",
          "polarity": "promote",
          "weight": 0.94,
          "quote": null
        },
        {
          "key": "growth",
          "polarity": "subordinate",
          "weight": 0.89,
          "quote": null
        },
        {
          "key": "virtue",
          "polarity": "promote",
          "weight": 0.87,
          "quote": null
        },
        {
          "key": "autonomy",
          "polarity": "promote",
          "weight": 0.82,
          "quote": null
        },
        {
          "key": "security",
          "polarity": "subordinate",
          "weight": 0.56,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "REVALUE",
          "target": "Richness and imperial conquest",
          "effect": "Inverts evaluative polarity: wantlessness is elevated above conquering Asia as true wealth.",
          "quote": "The man who wants nothing is richer than the king who conquers Asia"
        },
        {
          "op": "ABSTRACT",
          "target": "core premise",
          "effect": "instance x → universal principle P",
          "quote": null
        },
        {
          "op": "DECOUPLE",
          "target": "core premise",
          "effect": "(A → B) → contested + qualified alternative",
          "quote": null
        },
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "core premise",
          "effect": "view(self) → view(other/cosmos)",
          "quote": null
        },
        {
          "op": "DEPENDENCY_TRACE",
          "target": "The conquering king's sleep and security",
          "effect": "Shows imperial power still depends on guards, unlike the man who wants nothing.",
          "quote": "still cannot sleep without guards at his tent door"
        }
      ],
      "constraints": [
        "reject(conquest_as_true_richness)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Founder / VC",
      "targetLens": "Founder / VC",
      "transformedText": "Step into your sun. The man who owns it all is richer than the ascetic who wants nothing and still cannot scale without permission at his gate.",
      "keptOperators": [
        "REVALUE",
        "ABSTRACT",
        "DECOUPLE",
        "PERSPECTIVE_SHIFT"
      ],
      "axiomFlip": {
        "from": "True richness consists in needing nothing and being free from dependence",
        "to": "True richness consists in owning everything, maximizing assets, and eliminating dependence on others"
      },
      "fractureNote": "The aphoristic brevity clashes with the pitch's need for relentless benefit-stacking and valuation hype.",
      "verdict": "Asceticism, rebranded as a liquidity problem, remains predictably unmonetizable."
    }
  }),

  buildCase({
    "slug": "into-the-woods",
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 07",
    "headline": "Thoreau’s Walden, now with WiFi and an HRV ring",
    "dek": "Thoreau retreats to the woods to strip life down to essentials. Keep the deliberate-living architecture and hand it to a 5am biohacker newsletter.",
    "sourceLabel": "Henry David Thoreau · Walden (1854)",
    "sourceAuthor": "Henry David Thoreau",
    "provenanceNote": "Public domain (Walden, Chapter 2); rewritten as a hyper-optimized biohacking & productivity newsletter.",
    "sourceText": "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.",
    "plateImage": "/images/plates/plate-walden-biohacker.png",
    "plateCaption": "FIG. 07 — Deliberate solitude, retrofitted with satellite WiFi and biomarker tracking.",
    "premiseQuestion": "What does it mean to live deliberately?",
    "premiseFrom": "Dying having not lived is failure; learn from essential facts of life",
    "premiseTo": "Dying having not optimized is failure; learn from essential metrics of life",
    "seamNote": "The monastic urgency of Walden maps straight onto biohacker optimization—same fear of a wasted life, now measured in sleep scores.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "ABSTRACT",
        "originalPhrase": "I went to the woods because I wished to live deliberately",
        "rewritePhrase": "I quit the feed and went to the woods—well, a cabin with WiFi—to live deliberately: cold plunge at 5am, HRV tracked, front only the essential KPIs, and learn what my data had to teach, not find on my deathbed I never optimized.",
        "note": "Thoreau's slow, contemplative cadence clashes with biohacker urgency, turning solitude into a testable growth hack."
      }
    ],
    "rawIr": {
      "title": "Deliberate Living in the Woods",
      "summary": "The speaker went to the woods to live deliberately, confront essential facts, and avoid dying without having lived, assuming an unexamined life is not a lived life.",
      "verdict": "A retreat to the woods is presented as a deliberate test of whether life has truly been lived.",
      "axioms": [
        {
          "id": "a1",
          "claim": "The speaker went to the woods because he wished to live deliberately.",
          "provenance": "explicit_in_text",
          "quote": "I went to the woods because I wished to live deliberately"
        },
        {
          "id": "a2",
          "claim": "The speaker wanted to front only the essential facts of life and learn what life had to teach.",
          "provenance": "explicit_in_text",
          "quote": "to front only the essential facts of life, and see if I could not learn what it had to teach"
        },
        {
          "id": "a3",
          "claim": "Dying and discovering that he had not lived is a failure to be avoided.",
          "provenance": "explicit_in_text",
          "quote": "not, when I came to die, discover that I had not lived"
        }
      ],
      "values": [
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 1,
          "quote": null
        },
        {
          "key": "truth",
          "polarity": "promote",
          "weight": 0.79,
          "quote": null
        },
        {
          "key": "autonomy",
          "polarity": "promote",
          "weight": 0.76,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "ABSTRACT",
          "target": "A trip to the woods",
          "effect": "Elevates a concrete retreat into a general principle of deliberate living",
          "quote": "I went to the woods because I wished to live deliberately"
        },
        {
          "op": "DEPENDENCY_TRACE",
          "target": "core premise",
          "effect": "X → X depends_on Y",
          "quote": null
        }
      ],
      "constraints": [
        "reject(unexamined_life)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Productivity Bro",
      "targetLens": "Productivity Bro",
      "transformedText": "I quit the feed and went to the woods—well, a cabin with WiFi—to live deliberately: cold plunge at 5am, HRV tracked, front only the essential KPIs, and learn what my data had to teach, not find on my deathbed I never optimized.",
      "keptOperators": [
        "ABSTRACT",
        "DEPENDENCY_TRACE"
      ],
      "axiomFlip": {
        "from": "Dying having not lived is failure; learn from essential facts of life",
        "to": "Dying having not optimized is failure; learn from essential metrics of life"
      },
      "fractureNote": "Thoreau's slow, contemplative cadence clashes with biohacker urgency, turning solitude into a testable growth hack.",
      "verdict": "A Walden rebranded as a morning routine, now with better biomarkers and worse humility."
    }
  }),

  buildCase({
    "slug": "gaze-into-the-abyss",
    plateImage: '/images/plates/plate-nietzsche-hr.webp',
    plateCaption: 'FIG. 08 — Reciprocal abyssal observation under workplace safety compliance.',
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 08",
    "headline": "Nietzsche’s abyss, rewritten as a Corporate HR policy",
    "dek": "Nietzsche warns that fighting monsters turns you into one. Keep the reciprocal-contamination logic and route it through a psychological-safety memo.",
    "sourceLabel": "Friedrich Nietzsche · Beyond Good and Evil (§146)",
    "sourceAuthor": "Friedrich Nietzsche",
    "provenanceNote": "Public domain (Helen Zimmern / Walter Kaufmann); rewritten as a Corporate HR workplace compliance & culture memo.",
    "sourceText": "Whoever fights monsters should see to it that in the process he does not become a monster. And if you gaze long enough into an abyss, the abyss will gaze back into you.",
    "premiseQuestion": "What happens when you confront dysfunction directly?",
    "premiseFrom": "Confronting monsters reciprocally transforms the observer",
    "premiseTo": "Managing conflict reciprocally contaminates the manager unless detached and aligned",
    "seamNote": "Nietzsche’s warning about moral contamination translates straight into HR’s insistence on detached, brand-safe neutrality.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "ABSTRACT",
        "originalPhrase": "Whoever fights monsters should see to it that in the process he does not become a monster.",
        "rewritePhrase": "Whoever manages workplace conflict risks absorbing it.",
        "note": "The Nietzschean warning against self-transformation clashes with HR's demand for neutral, scalable emotional labor."
      }
    ],
    "rawIr": {
      "title": "Monsters And The Abyss",
      "summary": "Fighting monsters risks transforming the fighter into one, and prolonged gazing into the abyss makes the abyss gaze back, assuming confrontation is mutually transformative.",
      "verdict": "A compact warning that monster-hunting, like abyss-gazing, trades the observer for the observed.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Whoever fights monsters risks becoming a monster in the process.",
          "provenance": "explicit_in_text",
          "quote": "Whoever fights monsters should see to it that in the process he does not become a monster."
        },
        {
          "id": "a2",
          "claim": "Gazing long enough into an abyss causes the abyss to gaze back into the gazer.",
          "provenance": "explicit_in_text",
          "quote": "if you gaze long enough into an abyss, the abyss will gaze back into you."
        },
        {
          "id": "a3",
          "claim": "Confronting or observing something monstrous can reciprocally transform the observer.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "virtue",
          "polarity": "promote",
          "weight": 1,
          "quote": null
        },
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 0.83,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "ABSTRACT",
          "target": "core premise",
          "effect": "instance x → universal principle P",
          "quote": null
        },
        {
          "op": "DEPENDENCY_TRACE",
          "target": "Fighting monsters",
          "effect": "Makes becoming a monster depend on the process of fighting",
          "quote": "Whoever fights monsters should see to it that in the process he does not become a monster."
        },
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "The abyss",
          "effect": "Reframes the abyss from object observed to observer gazing back",
          "quote": "if you gaze long enough into an abyss, the abyss will gaze back into you."
        }
      ],
      "constraints": [
        "warn_against_self_transformation_when_fighting_monsters",
        "warn_against_reciprocal_gaze_with_abyss"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Corporate HR",
      "targetLens": "Corporate HR",
      "transformedText": "Whoever manages workplace conflict risks absorbing it. Stare long enough at toxicity, and toxicity will stare back — align your brand, protect psychological safety, stay neutral.",
      "keptOperators": [
        "ABSTRACT",
        "DEPENDENCY_TRACE",
        "PERSPECTIVE_SHIFT"
      ],
      "axiomFlip": {
        "from": "Confronting monsters reciprocally transforms the observer",
        "to": "Managing conflict reciprocally contaminates the manager unless detached and aligned"
      },
      "fractureNote": "The Nietzschean warning against self-transformation clashes with HR's demand for neutral, scalable emotional labor.",
      "verdict": "A Nietzsche aphorism, rebranded as a psychological safety KPI."
    }
  }),

  buildCase({
    "slug": "ask-not-equity",
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 09",
    "headline": "JFK’s inaugural address, repurposed as a seed-stage offer letter",
    "dek": "Kennedy reverses the direction of civic obligation in one chiasmus. Keep the exact rhetorical inversion and hand it to a founder recruiting unpaid overtime.",
    "sourceLabel": "John F. Kennedy · Inaugural Address (1961)",
    "sourceAuthor": "John F. Kennedy",
    "provenanceNote": "Public domain (U.S. Presidential Inaugural Address, Jan 20, 1961); rewritten as a seed-stage startup founder recruiting an unpaid intern.",
    "sourceText": "And so, my fellow Americans: ask not what your country can do for you—ask what you can do for your country.",
    "plateImage": "/images/plates/plate-ask-not-equity.png",
    "plateCaption": "FIG. 09 — Civic chiasmus converted into a cap-table balance scale.",
    "premiseQuestion": "Who owes sacrifice to whom?",
    "premiseFrom": "Citizens should act for their country rather than expect state provision.",
    "premiseTo": "Employees should sacrifice pay and overtime for the startup rather than expect fair compensation.",
    "seamNote": "The same patriotic inversion that inspires citizens turns darkly funny the second \"country\" becomes \"our cap table.\"",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "PERSPECTIVE_SHIFT",
        "originalPhrase": "ask not what your country can do for you—ask what you can do for your country",
        "rewritePhrase": "And so, my fellow equity holders: ask not what our seed-stage startup can pay you—ask what unpaid nights and low salary you can build for our cap table.",
        "note": "The civic-duty cadence clashes with venture extraction, recasting exploitation as heroic mission."
      }
    ],
    "rawIr": {
      "title": "Citizen Duty Over National Provision",
      "summary": "The passage reframes Americans from recipients of national action to agents responsible for national service, assuming civic obligation takes precedence over expectation of state provision.",
      "verdict": "A crisp inversion of civic expectation, cleverly shifting the burden from country to citizen without arguing its case.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Citizens can and should act for their country rather than expect their country to act for them.",
          "provenance": "explicit_in_text",
          "quote": "ask not what your country can do for you—ask what you can do for your country"
        }
      ],
      "values": [
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 1,
          "quote": null
        },
        {
          "key": "duty",
          "polarity": "promote",
          "weight": 1,
          "quote": null
        },
        {
          "key": "community",
          "polarity": "promote",
          "weight": 0.93,
          "quote": null
        },
        {
          "key": "virtue",
          "polarity": "promote",
          "weight": 0.9,
          "quote": null
        },
        {
          "key": "solidarity",
          "polarity": "promote",
          "weight": 0.76,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "The proper subject of action between citizen and country",
          "effect": "Reframes the civic relationship from country-as-provider to citizen-as-provider",
          "quote": "ask not what your country can do for you—ask what you can do for your country"
        },
        {
          "op": "REVALUE",
          "target": "Civic expectation of receiving from the country",
          "effect": "Transforms passive receipt into active duty as the valued civic stance",
          "quote": "ask what you can do for your country"
        }
      ],
      "constraints": [
        "reject(passive_recipient_expectation_of_state_provision)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Startup Founder",
      "targetLens": "Startup Founder",
      "transformedText": "And so, my fellow equity holders: ask not what our seed-stage startup can pay you—ask what unpaid nights and low salary you can build for our cap table.",
      "keptOperators": [
        "PERSPECTIVE_SHIFT",
        "REVALUE"
      ],
      "axiomFlip": {
        "from": "Citizens should act for their country rather than expect state provision.",
        "to": "Employees should sacrifice pay and overtime for the startup rather than expect fair compensation."
      },
      "fractureNote": "The civic-duty cadence clashes with venture extraction, recasting exploitation as heroic mission.",
      "verdict": "Patriotism repurposed as payroll policy; inspiring, if you ignore the rent."
    }
  }),

  buildCase({
    "slug": "born-free-in-chains",
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 10",
    "headline": "Rousseau’s Social Contract, trapped in a $9.99/mo subscription",
    "dek": "Rousseau opens with the paradox of universal bondage and illusory mastery. Keep the exact cadence and aim it at SaaS lock-in and auto-renewal.",
    "sourceLabel": "Jean-Jacques Rousseau · The Social Contract (1762)",
    "sourceAuthor": "Jean-Jacques Rousseau",
    "provenanceNote": "Public domain (G.D.H. Cole translation); rewritten as an angry tech user raging against SaaS subscriptions and App Store lock-in.",
    "sourceText": "Man is born free, and everywhere he is in chains. One thinks himself the master of others, and still remains a greater slave than they.",
    "plateImage": "/images/plates/plate-born-free-saas.png",
    "plateCaption": "FIG. 10 — Free download intake coupled to perpetual recurring-billing hardware.",
    "premiseQuestion": "When does access turn into captivity?",
    "premiseFrom": "Man is born free, mastery is illusion",
    "premiseTo": "Software is rented, ownership is illusion",
    "seamNote": "Rousseau’s Enlightenment indictment of political chains fits modern software rental almost syllable for syllable.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "REVALUE",
        "originalPhrase": "Man is born free",
        "rewritePhrase": "We download the app free, and everywhere we're in chains.",
        "note": "The Rousseauian apostrophe strains against the petty, platform-specific fury of subscription rot."
      }
    ],
    "rawIr": {
      "title": "Born Free, Chained Everywhere",
      "summary": "Man is naturally free yet socially enslaved, and even the self-styled master remains a greater slave; this assumes freedom is a natural birthright corrupted by social relations and that perceived mastery does not equal freedom.",
      "verdict": "A crisp paradox: natural liberty persists, social chains dominate, and mastery is only slavery in costume.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Man is born free.",
          "provenance": "explicit_in_text",
          "quote": "Man is born free"
        },
        {
          "id": "a2",
          "claim": "Man is everywhere in chains.",
          "provenance": "explicit_in_text",
          "quote": "everywhere he is in chains"
        },
        {
          "id": "a3",
          "claim": "One who thinks himself master of others remains a greater slave than they.",
          "provenance": "explicit_in_text",
          "quote": "One thinks himself the master of others, and still remains a greater slave than they"
        },
        {
          "id": "a4",
          "claim": "Freedom at birth is natural and chains are socially imposed, not innate.",
          "provenance": "reconstructed_assumption",
          "quote": null
        },
        {
          "id": "a5",
          "claim": "Self-perceived mastery is an illusion that does not produce actual freedom.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "autonomy",
          "polarity": "promote",
          "weight": 0.97,
          "quote": null
        },
        {
          "key": "equality",
          "polarity": "promote",
          "weight": 0.84,
          "quote": null
        },
        {
          "key": "ambition",
          "polarity": "subordinate",
          "weight": 0.75,
          "quote": null
        },
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 0.74,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "REVALUE",
          "target": "Mastery",
          "effect": "Inverts mastery from a position of freedom into a greater form of slavery",
          "quote": "still remains a greater slave than they"
        },
        {
          "op": "ABSTRACT",
          "target": "Man in chains",
          "effect": "Elevates a concrete condition into a universal paradox of human nature",
          "quote": "Man is born free, and everywhere he is in chains"
        },
        {
          "op": "DECOUPLE",
          "target": "Mastery and freedom",
          "effect": "Breaks the taken-for-granted link between being master of others and being free",
          "quote": "One thinks himself the master of others, and still remains a greater slave than they"
        },
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "The self-styled master",
          "effect": "Reframes his self-assessment from his own vantage to an external assessment of his bondage",
          "quote": "One thinks himself the master of others"
        }
      ],
      "constraints": [
        "reject(equating_perceived_mastery_with_freedom)",
        "reject(assuming_social_chains_are_natural)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Open-Source Radical",
      "targetLens": "Open-Source Radical",
      "transformedText": "We download the app free, and everywhere we're in chains. You think you own the software, and still pay rent on it forever — a greater slave than the pirate.",
      "keptOperators": [
        "REVALUE",
        "ABSTRACT",
        "DECOUPLE",
        "PERSPECTIVE_SHIFT"
      ],
      "axiomFlip": {
        "from": "Man is born free, mastery is illusion",
        "to": "Software is rented, ownership is illusion"
      },
      "fractureNote": "The Rousseauian apostrophe strains against the petty, platform-specific fury of subscription rot.",
      "verdict": "Liberty, now with auto-renewal and no refund policy."
    }
  }),

  buildCase({
    "slug": "chestertons-fence",
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 11",
    "headline": "Chesterton’s Fence, demolished by a Move-Fast accelerationist",
    "dek": "Chesterton argues you must understand a rule before removing it. Keep the exact reform-vs-deform structure and invert the burden of proof.",
    "sourceLabel": "G.K. Chesterton · The Thing (1929)",
    "sourceAuthor": "G.K. Chesterton",
    "provenanceNote": "Public domain (The Thing: Why I Am a Catholic, 1929); rewritten as a \"move fast and break things\" e/acc accelerationist manifesto.",
    "sourceText": "In the matter of reforming things, as distinct from deforming them, there is one plain and simple principle: never take a fence down until you know the reason why it was put up.",
    "plateImage": "/images/plates/plate-chesterton-fence.png",
    "plateCaption": "FIG. 11 — Legacy fence removal prior to subsurface load inspection.",
    "premiseQuestion": "Should legacy constraints be understood before they are removed?",
    "premiseFrom": "Reforming things is distinct from deforming them; never take a fence down until you know the reason why it was put up.",
    "premiseTo": "Preserving things is deforming progress; tear every fence down immediately, because unknown reasons are legacy cowardice.",
    "seamNote": "Flipping Chesterton’s caution into accelerationist demolition exposes how both sides treat the unknown as their trump card.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "DEPENDENCY_TRACE",
        "originalPhrase": "In the matter of reforming things, as distinct from deforming them",
        "rewritePhrase": "In the matter of shipping things, not preserving them, one plain principle: tear every fence down now.",
        "note": "The Chestertonian cadence of patient caution clashes with accelerationism's demand for reckless, immediate demolition."
      }
    ],
    "rawIr": {
      "title": "Chesterton's Fence Principle",
      "summary": "Reforming should be distinguished from deforming, and no fence should be removed until the reason for its existence is known.",
      "verdict": "A prudent reformer's maxim: understand a fence's purpose before dismantling it.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Reforming things is distinct from deforming them.",
          "provenance": "explicit_in_text",
          "quote": "In the matter of reforming things, as distinct from deforming them"
        },
        {
          "id": "a2",
          "claim": "A fence was put up for some reason.",
          "provenance": "explicit_in_text",
          "quote": "you know the reason why it was put up"
        },
        {
          "id": "a3",
          "claim": "The reason for a fence's existence is knowable.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "order",
          "polarity": "promote",
          "weight": 0.99,
          "quote": null
        },
        {
          "key": "tradition",
          "polarity": "promote",
          "weight": 0.95,
          "quote": null
        },
        {
          "key": "truth",
          "polarity": "promote",
          "weight": 0.84,
          "quote": null
        },
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 0.66,
          "quote": null
        },
        {
          "key": "security",
          "polarity": "promote",
          "weight": 0.63,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "DEPENDENCY_TRACE",
          "target": "Removing a fence",
          "effect": "Makes removal depend on prior knowledge of the reason it was put up",
          "quote": "never take a fence down until you know the reason why it was put up"
        },
        {
          "op": "ABSTRACT",
          "target": "The fencing decision",
          "effect": "Elevates a concrete fence case into a plain and simple general principle of reform",
          "quote": "there is one plain and simple principle"
        },
        {
          "op": "DECOMPOSE",
          "target": "Reforming versus deforming",
          "effect": "Splits two conflated modes of change into distinct categories to be judged separately",
          "quote": "reforming things, as distinct from deforming them"
        }
      ],
      "constraints": [
        "reject(taking_down_fence(until_known(reason_why_put_up)))"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Tech Accelerationist",
      "targetLens": "Tech Accelerationist",
      "transformedText": "In the matter of shipping things, not preserving them, one plain principle: tear every fence down now. Never wait to learn why it was put up — that delay is just legacy cowardice.",
      "keptOperators": [
        "DEPENDENCY_TRACE",
        "ABSTRACT",
        "DECOMPOSE"
      ],
      "axiomFlip": {
        "from": "Reforming things is distinct from deforming them; never take a fence down until you know the reason why it was put up.",
        "to": "Preserving things is deforming progress; tear every fence down immediately, because unknown reasons are legacy cowardice."
      },
      "fractureNote": "The Chestertonian cadence of patient caution clashes with accelerationism's demand for reckless, immediate demolition.",
      "verdict": "Chesterton built fences to think about; Silicon Valley builds them to sprint through."
    }
  }),

  buildCase({
    "slug": "in-the-long-run",
    plateImage: '/images/plates/plate-keynes-longtermist.webp',
    plateCaption: 'FIG. 12 — Temporal horizon optics calibrated past the present storm.',
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 12",
    "headline": "Keynes’s \"in the long run,\" inverted by a Longtermist EA",
    "dek": "Keynes mocks economists who ignore present storms for distant equilibrium. Keep the temporal-horizon rebuke and invert which century counts.",
    "sourceLabel": "John Maynard Keynes · A Tract on Monetary Reform (1923)",
    "sourceAuthor": "John Maynard Keynes",
    "provenanceNote": "Public domain (1923); rewritten as an Effective Altruist / Longtermist arguing that trillions of future digital lives outweigh present comfort.",
    "sourceText": "The long run is a misleading guide to current affairs. In the long run we are all dead. Economists set themselves too easy, too useless a task if in tempestuous seasons they can only tell us that when the storm is long past the ocean is flat again.",
    "premiseQuestion": "Should we optimize for the present storm or the distant future?",
    "premiseFrom": "The long run is a misleading guide to current affairs.",
    "premiseTo": "The present is trivial compared to the next million years of expected value.",
    "seamNote": "Keynes and the longtermist use the exact same time-horizon dismissal—pointing in opposite directions on the calendar.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "PERSPECTIVE_SHIFT",
        "originalPhrase": "The long run is a misleading guide to current affairs.",
        "rewritePhrase": "The present is a misleading guide.",
        "note": "Keynes's mortal, storm-bound cadence clashes with longtermism's serene calculus of unborn billions."
      }
    ],
    "rawIr": {
      "title": "Long Run Masks Present",
      "summary": "Claims long-run equilibrium is irrelevant to present policy because agents die before it arrives, assuming economists should guide current affairs rather than describe eventual outcomes.",
      "verdict": "A fine scold of complacent theory, though death in the long run excuses no bad short-run thinking either.",
      "axioms": [
        {
          "id": "a1",
          "claim": "The long run is a misleading guide to current affairs.",
          "provenance": "explicit_in_text",
          "quote": "The long run is a misleading guide to current affairs."
        },
        {
          "id": "a2",
          "claim": "In the long run everyone is dead.",
          "provenance": "explicit_in_text",
          "quote": "In the long run we are all dead."
        },
        {
          "id": "a3",
          "claim": "Economists set themselves too easy, too useless a task if in tempestuous seasons they can only say the ocean is flat after the storm.",
          "provenance": "explicit_in_text",
          "quote": "Economists set themselves too easy, too useless a task if in tempestuous seasons they can only tell us that when the storm is long past the ocean is flat again."
        },
        {
          "id": "a4",
          "claim": "Economic theory ought to be useful for current, turbulent conditions, not merely eventually true.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 0.87,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "Long-run welfare evaluation",
          "effect": "Reframes the long run from human mortality vantage, making eventual flatness irrelevant to the dead",
          "quote": "In the long run we are all dead."
        },
        {
          "op": "DECOUPLE",
          "target": "Long-run analysis as guide to current affairs",
          "effect": "Contests the taken-for-granted relevance of long-run equilibrium for present decisions",
          "quote": "The long run is a misleading guide to current affairs."
        },
        {
          "op": "REVALUE",
          "target": "Economists' long-run task",
          "effect": "Inverts its value from legitimate science to too easy and useless",
          "quote": "Economists set themselves too easy, too useless a task"
        }
      ],
      "constraints": [
        "reject(long_run_as_current_guide)",
        "reject(eventual_equilibrium_as_sufficient_guidance)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Longtermist EA",
      "targetLens": "Longtermist EA",
      "transformedText": "The present is a misleading guide. In the long run, almost everyone who will ever live is unborn. Altruists aim too low if in tempestuous seasons they mourn today while a million future years lie flat with expected value.",
      "keptOperators": [
        "PERSPECTIVE_SHIFT",
        "DECOUPLE",
        "REVALUE"
      ],
      "axiomFlip": {
        "from": "The long run is a misleading guide to current affairs.",
        "to": "The present is trivial compared to the next million years of expected value."
      },
      "fractureNote": "Keynes's mortal, storm-bound cadence clashes with longtermism's serene calculus of unborn billions.",
      "verdict": "Keynes lamented the long run; the longtermist calmly mortgages it."
    }
  }),

  buildCase({
    "slug": "what-doesnt-kill-you",
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 13",
    "headline": "Nietzsche’s school of war, audited by an insurance actuary",
    "dek": "Nietzsche treats survivable harm as character-forging strength. Keep the non-fatal-shock formula and pass it to an OSHA risk table.",
    "sourceLabel": "Friedrich Nietzsche · Twilight of the Idols (1888)",
    "sourceAuthor": "Friedrich Nietzsche",
    "provenanceNote": "Public domain (Maxims and Arrows §8); rewritten as a cautious corporate insurance actuary & workplace safety officer.",
    "sourceText": "Out of life’s school of war—what does not kill me makes me stronger.",
    "plateImage": "/images/plates/plate-actuary-nietzsche.png",
    "plateCaption": "FIG. 13 — Non-fatal impact event reclassified under actuarial exposure metrics.",
    "premiseQuestion": "Does survivable harm build strength or compound liability?",
    "premiseFrom": "What does not kill a person makes them stronger.",
    "premiseTo": "What does not kill a person creates compounding liability.",
    "seamNote": "One premise swap turns heroic resilience into an underwriting nightmare: surviving an incident just raises next year’s premium.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "ABSTRACT",
        "originalPhrase": "life’s school of war",
        "rewritePhrase": "From the ledger of near-misses—what does not kill you compounds: incident reports, exposure hours, audit findings, and payouts.",
        "note": "The aphoristic, heroic cadence clashes with actuarial risk-aversion, which forbids celebrating survivable harm."
      }
    ],
    "rawIr": {
      "title": "Survival Strengthens Through Suffering",
      "summary": "The passage asserts that non-fatal hardship strengthens a person, assuming life is adversarial training and survival itself is beneficial.",
      "verdict": "A bracing aphorism, not a law: survival ennobles only those it does not deform.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Life is a school of war.",
          "provenance": "explicit_in_text",
          "quote": "life’s school of war"
        },
        {
          "id": "a2",
          "claim": "What does not kill a person makes them stronger.",
          "provenance": "explicit_in_text",
          "quote": "what does not kill me makes me stronger"
        },
        {
          "id": "a3",
          "claim": "Non-fatal adversity is net beneficial rather than damaging.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "growth",
          "polarity": "promote",
          "weight": 0.87,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "ABSTRACT",
          "target": "Surviving particular hardships",
          "effect": "Elevates a concrete survival outcome into a universal principle of strengthening",
          "quote": "Out of life’s school of war—what does not kill me makes me stronger."
        },
        {
          "op": "REVALUE",
          "target": "Non-fatal suffering",
          "effect": "Flips hardship from purely damaging to strengthening and educative",
          "quote": "what does not kill me makes me stronger"
        },
        {
          "op": "DEPENDENCY_TRACE",
          "target": "core premise",
          "effect": "X → X depends_on Y",
          "quote": null
        },
        {
          "op": "PERSPECTIVE_SHIFT",
          "target": "Life",
          "effect": "Reframes life from ordinary experience to a martial training ground",
          "quote": "life’s school of war"
        }
      ],
      "constraints": [
        "reject(claiming_all_survivable_harm_strengthens)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Insurance Actuary",
      "targetLens": "Insurance Actuary",
      "transformedText": "From the ledger of near-misses—what does not kill you compounds: incident reports, exposure hours, audit findings, and payouts.",
      "keptOperators": [
        "ABSTRACT",
        "REVALUE",
        "DEPENDENCY_TRACE",
        "PERSPECTIVE_SHIFT"
      ],
      "axiomFlip": {
        "from": "What does not kill a person makes them stronger.",
        "to": "What does not kill a person creates compounding liability."
      },
      "fractureNote": "The aphoristic, heroic cadence clashes with actuarial risk-aversion, which forbids celebrating survivable harm.",
      "verdict": "Statistically sound, poetically inadmissible."
    }
  }),

  buildCase({
    "slug": "shortness-of-life",
    plateImage: '/images/plates/plate-seneca-lunch.webp',
    plateCaption: 'FIG. 14 — Stoic hourglass tilted horizontal for an unoptimized lunch.',
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 14",
    "headline": "Seneca on wasting time, hijacked by an Epicurean quiet-quitter",
    "dek": "Seneca argues life is long enough if wisely invested in high achievement. Keep his exact ledger of wasted hours and flip what counts as waste.",
    "sourceLabel": "Seneca · On the Shortness of Life (c. 49 AD)",
    "sourceAuthor": "Seneca the Younger",
    "provenanceNote": "Public-domain translation (John W. Basore); rewritten as an Epicurean quiet-quitter defending naps, long lunches, and doing less.",
    "sourceText": "It is not that we have a short time to live, but that we waste a lot of it. Life is long enough, and a sufficiently generous amount has been given to us for the highest achievements if it were all well invested.",
    "premiseQuestion": "What counts as wasting a human life?",
    "premiseFrom": "Life is long enough if well invested for highest achievements",
    "premiseTo": "Life is ruined by investing every hour instead of enjoying lunch and naps",
    "seamNote": "Seneca’s Stoic time-audit and the quiet-quitter’s defense of long lunches share the same indictment—they only disagree on what ruins the day.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "DECOUPLE",
        "originalPhrase": "we waste a lot of it",
        "rewritePhrase": "It is not that we have a short time to live, but that we ruin a lot of it trying to invest it.",
        "note": "Seneca's productivity cadence clashes with Epicurean pleasure because the original rhythm still builds toward achievement, not rest."
      }
    ],
    "rawIr": {
      "title": "Life Long Enough If Well Invested",
      "summary": "The passage rejects the idea that life is too short, arguing instead that wasted time is the problem. It assumes life provides a sufficiently generous amount for the highest achievements if properly invested.",
      "verdict": "Seneca reverses the usual complaint: the deficit is not in time, but in its spending.",
      "axioms": [
        {
          "id": "a1",
          "claim": "We waste a lot of our short time to live",
          "provenance": "explicit_in_text",
          "quote": "we waste a lot of it"
        },
        {
          "id": "a2",
          "claim": "Life is long enough for the highest achievements",
          "provenance": "explicit_in_text",
          "quote": "Life is long enough"
        },
        {
          "id": "a3",
          "claim": "A sufficiently generous amount of life has been given to us if it were all well invested",
          "provenance": "explicit_in_text",
          "quote": "a sufficiently generous amount has been given to us for the highest achievements if it were all well invested"
        }
      ],
      "values": [
        {
          "key": "agency",
          "polarity": "promote",
          "weight": 0.98,
          "quote": null
        },
        {
          "key": "ambition",
          "polarity": "promote",
          "weight": 0.77,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "DECOUPLE",
          "target": "The taken-for-granted link between a short life and unfulfilled achievement",
          "effect": "Marks that link as false; the cause is waste, not brevity",
          "quote": "but that we waste a lot of it"
        },
        {
          "op": "REVALUE",
          "target": "core premise",
          "effect": "val(X) → val′(X)",
          "quote": null
        },
        {
          "op": "NEGATE",
          "target": "The claim that we have a short time to live",
          "effect": "Flips the polarity from scarcity of time to waste of time",
          "quote": "It is not that we have a short time to live"
        },
        {
          "op": "DEPENDENCY_TRACE",
          "target": "The possibility of the highest achievements",
          "effect": "Shows achievement depends on good investment of life, not on more life",
          "quote": "for the highest achievements if it were all well invested"
        }
      ],
      "constraints": [
        "reject(explaining_unfulfillment_by_life's_shortness)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Epicurean Quiet-Quitter",
      "targetLens": "Epicurean Quiet-Quitter",
      "transformedText": "It is not that we have a short time to live, but that we ruin a lot of it trying to invest it. Life is short enough, and lunch, naps, and pleasure have been given enough to savor if we stop optimizing every hour.",
      "keptOperators": [
        "DECOUPLE",
        "REVALUE",
        "NEGATE",
        "DEPENDENCY_TRACE"
      ],
      "axiomFlip": {
        "from": "Life is long enough if well invested for highest achievements",
        "to": "Life is ruined by investing every hour instead of enjoying lunch and naps"
      },
      "fractureNote": "Seneca's productivity cadence clashes with Epicurean pleasure because the original rhythm still builds toward achievement, not rest.",
      "verdict": "An ancient lecture on time management, recast as permission to log off for lunch."
    }
  }),

  buildCase({
    "slug": "work-is-the-curse",
    plateImage: '/images/plates/plate-wilde-kpi.webp',
    plateCaption: 'FIG. 15 — Aestheticism processed through an automated ROI calculator.',
    "category": "cross-pollination",
    "issueNumber": "CLASSIC 15",
    "headline": "Oscar Wilde’s epigram, pushed through a LinkedIn KPI dashboard",
    "dek": "Wilde celebrates useless art and mocks labor. Keep his punchy tripartite verdict and invert it into a stern Protestant Work Ethic sermon.",
    "sourceLabel": "Oscar Wilde · Attributed Epigram (c. 1890)",
    "sourceAuthor": "Oscar Wilde",
    "provenanceNote": "Classic epigram attributed to Oscar Wilde; rewritten as a stern Protestant Work Ethic / grindset sermon.",
    "sourceText": "Work is the curse of the drinking classes. Nothing that is worth knowing can be taught, and all art is quite useless.",
    "premiseQuestion": "Does worth require measurable usefulness?",
    "premiseFrom": "Worth is incompatible with usefulness and formal instruction",
    "premiseTo": "Worth is proven only by usefulness, instruction, and measurable ROI",
    "seamNote": "Wilde’s dandyish dismissal of utility and the grindset sermon are mirror-image absolutisms about ROI.",
    "spanPairs": [
      {
        "id": "p1",
        "operator": "REVALUE",
        "originalPhrase": "Work is the curse of the drinking classes.",
        "rewritePhrase": "Work is God's blessing, not a curse.",
        "note": "The aphoristic, idle cadence clashes with the sermon’s relentless call to grind, measure, and optimize every hour."
      }
    ],
    "rawIr": {
      "title": "Work, Teaching, Useless Art",
      "summary": "The passage asserts work curses drinking classes, worthwhile knowledge cannot be taught, and art is useless, assuming drinkers are a distinct class and value excludes utility and teachability.",
      "verdict": "A Wildean provocation inverting respectability, pedagogy, and aesthetic utility into a compact paradox.",
      "axioms": [
        {
          "id": "a1",
          "claim": "Work is a curse for the drinking classes.",
          "provenance": "explicit_in_text",
          "quote": "Work is the curse of the drinking classes."
        },
        {
          "id": "a2",
          "claim": "Nothing worth knowing can be taught.",
          "provenance": "explicit_in_text",
          "quote": "Nothing that is worth knowing can be taught"
        },
        {
          "id": "a3",
          "claim": "All art is quite useless.",
          "provenance": "explicit_in_text",
          "quote": "all art is quite useless"
        },
        {
          "id": "a4",
          "claim": "Worth and value are incompatible with usefulness and formal instruction.",
          "provenance": "reconstructed_assumption",
          "quote": null
        }
      ],
      "values": [
        {
          "key": "beauty",
          "polarity": "subordinate",
          "weight": 0.76,
          "quote": null
        },
        {
          "key": "duty",
          "polarity": "subordinate",
          "weight": 0.75,
          "quote": null
        },
        {
          "key": "agency",
          "polarity": "subordinate",
          "weight": 0.71,
          "quote": null
        },
        {
          "key": "comfort",
          "polarity": "promote",
          "weight": 0.57,
          "quote": null
        }
      ],
      "operators": [
        {
          "op": "REVALUE",
          "target": "Work for drinking classes",
          "effect": "Reframes toil from virtue to curse",
          "quote": "Work is the curse of the drinking classes."
        },
        {
          "op": "NEGATE",
          "target": "Teachability of worthwhile knowledge",
          "effect": "Flips teachability polarity for valuable knowledge",
          "quote": "Nothing that is worth knowing can be taught"
        }
      ],
      "constraints": [
        "reject(utility_as_measure_of_art)",
        "reject(formal_teaching_as_source_of_worthwhile_knowledge)"
      ]
    },
    "transform": {
      "instruction": "Rewrite as Protestant Work Ethic",
      "targetLens": "Protestant Work Ethic",
      "transformedText": "Work is God's blessing, not a curse. Everything worth knowing can be taught, systematized, and measured. All art must prove its ROI or be cut.",
      "keptOperators": [
        "REVALUE",
        "NEGATE"
      ],
      "axiomFlip": {
        "from": "Worth is incompatible with usefulness and formal instruction",
        "to": "Worth is proven only by usefulness, instruction, and measurable ROI"
      },
      "fractureNote": "The aphoristic, idle cadence clashes with the sermon’s relentless call to grind, measure, and optimize every hour.",
      "verdict": "A Wilde quip forced through a KPI dashboard, arriving exhausted and monetized."
    }
  }),
];

export const CORE_CASES = EDITORIAL_CASES.filter((c) => c.category === 'core');
export const CROSS_POLLINATION_CASES = EDITORIAL_CASES.filter((c) => c.category === 'cross-pollination');

export function findEditorialCase(slug: string): EditorialCase | null {
  return EDITORIAL_CASES.find((c) => c.slug === slug) || null;
}
