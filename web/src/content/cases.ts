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
    altSwaps: input.altSwaps,
    compactReply,
  };
}

export const EDITORIAL_CASES: EditorialCase[] = [
  // ── HISTORICAL BENCHMARKS: Famous arguments under premise swap ──────────────
  buildCase({
    slug: 'unexamined-life',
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
      },
      {
        targetLens: 'Corporate HR',
        premiseTo: 'Documented alignment and daily KPI reviews define a worthwhile contributor',
        transformedText:
          'The undocumented workflow is not worth scaling. To sync every day about alignment and the other OKRs you hear me cascading and auditing myself and others is the greatest value-add to the org.',
      },
    ],
  }),

  buildCase({
    slug: 'feared-than-loved',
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
      },
      {
        targetLens: 'Agape',
        premiseTo: 'Unconditional mercy breaks cycles of retaliation that coercion only deepens',
        transformedText:
          'It is far braver to love than to intimidate, even when one must be risked. For fear is preserved by a dread of punishment which hardens every heart it binds; but mercy preserves you by a grace that disarms the enemy before the sword is drawn.',
      },
    ],
  }),

  buildCase({
    slug: 'butcher-brewer-baker',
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
      },
    ],
  }),

  buildCase({
    slug: 'power-concedes-nothing',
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
      },
    ],
  }),

  buildCase({
    slug: 'time-is-money',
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
];

export const CORE_CASES = EDITORIAL_CASES.filter((c) => c.category === 'core');
export const CROSS_POLLINATION_CASES = EDITORIAL_CASES.filter((c) => c.category === 'cross-pollination');

export function findEditorialCase(slug: string): EditorialCase | null {
  return EDITORIAL_CASES.find((c) => c.slug === slug) || null;
}
