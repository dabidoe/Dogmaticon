/**
 * Dogmaticon Curated Gallery ($0 instant showcase) + Target Frameworks + Starter Passages.
 *
 * Includes nonpolitical, historical, literary, philosophical, and balanced Red ⇄ Blue
 * examples. Every curated item runs its spans through the real deterministic
 * `verifyQuoteSpan` / `normalizeAndVerifyAnalysis` / `buildSpectrumFromAnalysis` pipeline
 * so gallery receipts are 100% genuine.
 */
import { normalizeAndVerifyAnalysis, verifyQuoteSpan } from './schema.js';
import { buildSpectrumFromAnalysis, formatDogmaticonReply } from './spectrum.js';

export const TARGET_FRAMEWORKS = [
  { id: 'demsoc', label: 'Democratic Socialist (Worker Ownership & Anti-Extraction)', group: 'political' },
  { id: 'marxist', label: 'Marxist-Leninist (Central Vanguard Collectivism)', group: 'political' },
  { id: 'blue-prog', label: 'Blue · Progressive Left (Solidarity & Structural Equity)', group: 'political' },
  { id: 'red-pop', label: 'Red · Populist Right (Sovereignty & Anti-Establishment)', group: 'political' },
  { id: 'sv-vc', label: 'Silicon Valley Venture Capitalist (Asymmetric Upside & Power Laws)', group: 'culture' },
  { id: 'linkedin', label: 'LinkedIn Thought Leader (Personal Brand & Vulnerable Hustle)', group: 'culture' },
  { id: 'corporate-hr', label: 'Corporate HR Business Partner (Psychological Safety & Alignment)', group: 'culture' },
  { id: 'epicurean', label: 'Epicureanism (Garden Tranquility & Anti-Hustle)', group: 'philosophical' },
  { id: 'amish', label: 'Amish Traditionalism (Ordnung, Craft & Community Restraint)', group: 'culture' },
  { id: 'anarchist', label: 'Philosophical Anarchism (Voluntary Mutual Aid & Anti-Hierarchy)', group: 'political' },
  { id: 'stoic', label: 'Classical Stoic (Virtue, Restraint & Dichotomy of Control)', group: 'philosophical' },
  { id: 'diogenes', label: 'Diogenes the Cynic (Radical Anti-Status Satire)', group: 'philosophical' },
  { id: 'nietzsche', label: 'Nietzschean Revaluation (Creative Overcoming & Rank)', group: 'philosophical' },
];

export const STARTER_PASSAGES = [
  {
    id: 'marcus-vc-source',
    label: 'Marcus Aurelius · Meditations (II.1)',
    author: 'Marcus Aurelius',
    work: 'Meditations (Book II.1)',
    category: 'historical',
    text: 'Begin the morning by saying to yourself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil. I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.',
  },
  {
    id: 'diogenes-lantern',
    label: 'Diogenes · Sun & Alexander',
    author: 'Diogenes of Sinope (via Diogenes Laërtius)',
    work: 'Lives of the Eminent Philosophers (VI)',
    category: 'historical',
    text: 'Stand a little out of my sun. The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door. Call me a dog if you like — at least I wag my tail at those who give me nothing, and bark only at men who mistake gilded cages for freedom.',
  },
  {
    id: 'achilles-honor',
    label: 'Achilles · Honor Above Gifts',
    author: 'Achilles (Homer)',
    work: 'Iliad (Book IX)',
    category: 'historical',
    text: 'Hateful to me as the gates of Hades is that man who hides one thing in his heart and speaks another. A man wins the same share whether he hangs back or fights his hardest; coward and brave man are held in a single honor, and death comes alike to the idle and the bold.',
  },
  {
    id: 'nietzsche-suffering',
    label: 'Nietzsche · Revaluing Comfort',
    author: 'Friedrich Nietzsche',
    work: 'Beyond Good and Evil (§225)',
    category: 'philosophical',
    text: 'Well-being as you understand it—that is no goal, that seems to us an end! A state that soon makes man ridiculous and contemptible. The discipline of suffering, of great suffering—do you not know that only this discipline has created all enhancements of man so far?',
  },
  {
    id: 'sextus-epoche',
    label: 'Sextus Empiricus · Pyrrhonian Suspension',
    author: 'Sextus Empiricus',
    work: 'Outlines of Pyrrhonism (I.4)',
    category: 'philosophical',
    text: 'Skepticism is an ability to set out oppositions among things which appear and are thought of in any way at all, an ability by which, because of the equipollence in the opposed objects and accounts, we come first to suspension of judgment and afterwards to tranquility.',
  },
  {
    id: 'chamath-unit-econ',
    label: 'Tech Capital Allocator · Government Cartels',
    author: 'Chamath Palihapitiya (archetype)',
    work: 'Podcast / Social Take Archetype',
    category: 'contemporary',
    text: 'Look, let’s be totally honest for a second. When you look at the actual unit economics of government-run programs, it is an insolvent cartel with zero accountability and terrible capital allocation. The people defending it aren’t defending outcomes — they are defending their own bureaucratic moat while productive builders foot the bill.',
  },
];

function buildCuratedSwap({
  slug,
  category,
  palette,
  title,
  source,
  targetFramework,
  originalStance,
  cadenceNotes,
  moves,
  axiomFlips,
  fractureNote,
  dogmaticonVerdict,
  parodyIdentity,
  swappedTake,
}) {
  const preservedMoves = moves.map((m) => ({
    operator: m.operator,
    originalQuote: m.originalQuote,
    howItFlips: m.howItFlips,
    span: verifyQuoteSpan(source.text, m.originalQuote),
  }));
  const verifiedSpans = preservedMoves.filter((m) => m.span?.verified).length;
  const swap = {
    parodyDisclaimer: 'DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)',
    source,
    targetFramework,
    originalStance,
    cadenceNotes,
    preservedMoves,
    verification: {
      totalSpans: preservedMoves.length,
      verifiedSpans,
    },
    axiomFlips,
    fractureNote,
    dogmaticonVerdict,
    parodyIdentity,
    swappedTake,
    art: { imageDataUrl: null, model: null, note: null, palette },
    modelUsed: 'curated-v1',
  };

  return {
    slug,
    kind: 'swap',
    curated: true,
    visibility: 'public',
    category,
    title,
    createdAt: '2026-11-28T00:00:00Z',
    swap,
    socialReply: formatDogmaticonReply({ kind: 'swap', swap, slug }),
  };
}

function buildCuratedXray({ slug, category, title, meta, rawAnalysis, rawSpectrum }) {
  const analysis = normalizeAndVerifyAnalysis(rawAnalysis, meta.text, {
    title,
    author: meta.author,
    work: meta.work,
    context: meta.context,
  });
  const spectrum = buildSpectrumFromAnalysis(analysis, rawSpectrum);
  return {
    slug,
    kind: 'xray',
    curated: true,
    visibility: 'public',
    category,
    title,
    createdAt: '2026-11-28T00:00:00Z',
    analysis,
    spectrum,
    socialReply: formatDogmaticonReply({ kind: 'xray', spectrum, slug }),
  };
}

function buildCuratedCrucible({ slug, category, title, crucible }) {
  return {
    slug,
    kind: 'crucible',
    curated: true,
    visibility: 'public',
    category,
    title,
    createdAt: '2026-11-28T00:00:00Z',
    crucible,
    socialReply: formatDogmaticonReply({ kind: 'crucible', crucible, slug }),
  };
}

export const CURATED_GALLERY = [
  buildCuratedSwap({
    slug: 'linkedin-hustle-to-epicureanism',
    category: 'nonpolitical',
    palette: { bg: '#14532d', accent: '#fbbf24', ink: '#f0fdf4', motif: 'olive-cup' },
    title: 'LinkedIn Hustle Culture → Epicureanism',
    source: {
      text: 'While your competitors were sleeping in on Sunday, I woke up at 4:15am, ran a cold plunge, optimized my Q4 pipeline, and fired two low-energy habits. Most people want the yacht without the discipline. If you aren’t obsessed with compounding your output every single waking hour, you are choosing mediocrity.',
      author: 'LinkedIn Hustle Founder (archetype)',
      title: 'Viral Productivity Post Archetype',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Epicureanism (Garden Tranquility & Anti-Hustle)',
    originalStance: 'Calvinist Grindset Optimization',
    cadenceNotes: 'Smug dawn-routine braggadocio, binary shaming of lazy peers, and an all-or-nothing imperative about how to spend waking hours.',
    moves: [
      {
        operator: 'REVALUE',
        originalQuote: 'woke up at 4:15am, ran a cold plunge, optimized my Q4 pipeline',
        howItFlips: 'Replaces punishing dawn optimization with unhurried afternoon naps, figs, and quiet garden conversation.',
      },
      {
        operator: 'DECOUPLE',
        originalQuote: 'Most people want the yacht without the discipline',
        howItFlips: 'Severs genuine happiness from yachts entirely — diagnosing the yacht itself as the source of anxiety.',
      },
      {
        operator: 'NEGATE',
        originalQuote: 'obsessed with compounding your output every single waking hour',
        howItFlips: 'Indicts obsessive output-compounding as the exact mediocrity that ruins a short mortal life.',
      },
    ],
    axiomFlips: [
      { original: 'Unrelenting productive output is moral election.', swapped: 'Tranquility (ataraxia) and trustworthy friends are the summit of human good.' },
      { original: 'Luxury trophies justify suffering.', swapped: 'Vain luxuries multiply fear; simple bread and shade suffice.' },
    ],
    fractureNote: 'Even while preaching serene Epicurean leisure, the founder voice cannot resist bragging about how hard it is optimizing its afternoon nap.',
    dogmaticonVerdict: 'Your dogma has been examined. Calvinism with a standing desk, successfully baptized into olive trees and mild cheese. Go forth and nap.',
    parodyIdentity: {
      archetypeTitle: 'The Garden Optimizer',
      displayName: 'Epicurus of Samos | Quiet Sufficiency',
      handle: '@garden_ataraxia_alt',
      bio: 'Retired at 35 to a modest courtyard outside Athens. Auditing vain desires. DM "FIGS" for my 0-step anti-hustle protocol.',
      visualConcept: 'Risograph portrait of a relaxed bearded Greek philosopher in a linen shirt holding a ceramic bowl of olives and figs beside a crossed-out alarm clock set to 4:15am.',
    },
    swappedTake: 'While your anxious rivals were grinding at 4:15am on Sunday, I slept until the sun warmed the courtyard, shared bread and sharp cheese with three old friends, and pruned two vain ambitions from my calendar. Most people want peace of mind without the discipline to stop chasing yachts. If you aren’t ruthlessly pruning unnecessary desires every single week, you are volunteering for gilded misery.',
  }),

  buildCuratedSwap({
    slug: 'ai-manifesto-to-amish-traditionalism',
    category: 'nonpolitical',
    palette: { bg: '#292524', accent: '#d97706', ink: '#fafaf9', motif: 'barn-circuit' },
    title: 'Silicon Valley AI Manifesto → Amish Traditionalism',
    source: {
      text: 'We refuse to apologize for building at maximum velocity. Every transformative leap in human civilization looked reckless to timid gatekeepers clinging to obsolete habits. Intelligence is about to become too cheap to meter — and the only real moral failure is slowing down before the future arrives.',
      author: 'Techno-Accelerationist Manifesto (archetype)',
      title: 'Tech Essay Archetype',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Amish Traditionalism (Ordnung, Craft & Community Restraint)',
    originalStance: 'Effective Accelerationism (e/acc)',
    cadenceNotes: 'Unapologetic collective "we", contempt for critics clinging to the wrong habits, and a single supreme moral failure framed around tempo.',
    moves: [
      {
        operator: 'NEGATE',
        originalQuote: 'We refuse to apologize for building at maximum velocity',
        howItFlips: 'Keeps the unapologetic spine, redirecting it to deliberate refusal of destabilizing machines.',
      },
      {
        operator: 'PERSPECTIVE_SHIFT',
        originalQuote: 'looked reckless to timid gatekeepers clinging to obsolete habits',
        howItFlips: 'Flips the accusation: Silicon Valley’s compulsive novelty is the fragile habit; generational community is the serious discipline.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'the only real moral failure is slowing down before the future arrives',
        howItFlips: 'Inverts speed from supreme virtue into the exact failure that hollows out a congregation.',
      },
    ],
    axiomFlips: [
      { original: 'Maximum technological velocity is a moral imperative.', swapped: 'Every tool is judged solely by whether it binds or fractures the local congregation.' },
      { original: 'Cheap infinite intelligence unlocks human flourishing.', swapped: 'Unhurried shared labor and neighborly dependence sustain human dignity.' },
    ],
    fractureNote: 'Turns out an unapologetic manifesto voice sounds downright formidable when defending a barn-raising instead of a GPU cluster.',
    dogmaticonVerdict: 'Your accelerationist creed has been audited. Identical prophetic cadence, inverted century. The Ordnung accepts your resignation from Twitter.',
    parodyIdentity: {
      archetypeTitle: 'The Ordnung Technologist',
      displayName: 'Bishop Jakob (Lancaster Spec)',
      handle: '@ordnung_restraint_alt',
      bio: 'Testing every invention against a 200-year community rubric. Unapologetically slow. Built to outlast the power grid.',
      visualConcept: 'Bold editorial woodcut-risograph illustration of a serene craftsman in a broad-brimmed black hat inspecting a glowing circuit board with wooden calipers inside a timber barn.',
    },
    swappedTake: 'We refuse to apologize for testing every machine at the pace of a human congregation. Every enduring bond in human civilization looked stubborn to restless merchants chasing shiny novelties that scatter families apart. Convenience is about to become too cheap to notice what it costs — and the only real moral failure is welcoming a tool into the household before you know what it will break.',
  }),

  buildCuratedSwap({
    slug: 'hoa-regulations-to-anarchism',
    category: 'nonpolitical',
    palette: { bg: '#18181b', accent: '#ef4444', ink: '#fafafa', motif: 'mower-flag' },
    title: 'HOA Lawn Regulations → Philosophical Anarchism',
    source: {
      text: 'Notice of Covenant Violation: Turf grass height on Lot 14 exceeds the permissible 3.5-inch standard set forth in Article IV. Uniform aesthetic compliance protects neighborhood harmony and preserves property values for all residents. Failure to remediate within 72 hours will incur a mandatory $75 administrative assessment.',
      author: 'Suburban HOA Board (archetype)',
      title: 'Official Compliance Notice',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Philosophical Anarchism (Voluntary Mutual Aid & Anti-Hierarchy)',
    originalStance: 'Petty Suburban Bureaucratic Legalism',
    cadenceNotes: 'Stiff bureaucratic notice register ("Notice of...", "Article IV", "72 hours") paired with a solemn appeal to neighborhood harmony.',
    moves: [
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'Uniform aesthetic compliance protects neighborhood harmony',
        howItFlips: 'Exposes forced lawn uniformity as coercive hierarchy masquerading as neighborliness.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'exceeds the permissible 3.5-inch standard',
        howItFlips: 'Revalues untamed clover and wildflowers as a liberated commons defying suburban rulers.',
      },
      {
        operator: 'NEGATE',
        originalQuote: 'incur a mandatory $75 administrative assessment',
        howItFlips: 'Declares unilateral fines illegitimate extortion and substitutes voluntary potluck assemblies.',
      },
    ],
    axiomFlips: [
      { original: 'Centralized covenants and fines create neighborhood harmony.', swapped: 'Only voluntary free association without petty rulers creates genuine solidarity.' },
      { original: 'Standardized turf protects property value.', swapped: 'Wild clover belongs to the bees and neighbors, not a spreadsheet.' },
    ],
    fractureNote: 'Using formal bureaucratic sub-clauses to abolish all bylaws still betrays an unshakeable suburban fondness for posting stern notices on mailboxes.',
    dogmaticonVerdict: 'Your bylaw has been weighed. Same passive-aggressive cul-de-sac notice, now quoting Kropotkin about dandelions. Go forth and cease mowing.',
    parodyIdentity: {
      archetypeTitle: 'The Bakunin of Cul-de-Sac B',
      displayName: 'Free Commune of Maple Court (No Chair)',
      handle: '@maple_court_commune_alt',
      bio: 'Abolishing Article IV since Tuesday. Pollinator lawns, shared ladders, zero clipboard tyrants.',
      visualConcept: 'Risograph editorial poster of a rebellious dandelion bursting through a neatly measured ruler beside a suburban mailbox draped in a diagonal black-and-red scarf.',
    },
    swappedTake: 'Notice of Illegitimate Sovereignty: The self-appointed lawn magistrates of Maple Court have once again presumed to dictate blade-height to free neighbors under Article IV. True neighborhood harmony springs from voluntary mutual aid and shared garden tools — never from clipboard coercion masquerading as property value. Lot 14 hereby rejects your $75 tribute and invites all residents to a dandelion potluck within 72 hours.',
  }),

  buildCuratedCrucible({
    slug: 'crucible-reply-all-error',
    category: 'nonpolitical',
    title: 'Crucible · The Reply-All Factual Error',
    crucible: {
      title: 'The Reply-All Factual Error',
      dilemma: 'A smug colleague just emailed the entire 200-person company with a confidently wrong statistic that quietly takes credit for your team’s work. Do you hit Reply-All with receipts, message them privately, or let the circus burn?',
      contrastSummary: 'Stoicism strips away wounded pride to protect shared truth cleanly; Nietzsche smells an arena for testing rank without petty ressentiment; Diogenes mocks the entire 200-person status theater as a kennel fighting over plastic trophies.',
      dogmaticonVerdict: 'Your office grievance has been weighed. Three ancient schools examined a Slack-era insult; none recommended "per my last email." Go forth and reconsider.',
      runs: [
        {
          lensId: 'stoicism',
          lensName: 'Stoicism (Epictetus / Marcus Aurelius)',
          tradition: 'Hellenistic Virtue Ethics',
          initialDiagnosis: 'You are confusing two distinct things: an inaccurate number that hurts the common enterprise, and a bruised ego craving public applause.',
          operatorMoves: [
            { operator: 'DECOMPOSE', step: 'Separate the factual error (civic duty) from the colleague’s smugness (external indifferent).' },
            { operator: 'DECOUPLE', step: 'Sever your self-worth from whether 200 spectators applaud your team this afternoon.' },
          ],
          transformedJudgment: 'Correct the record concisely without malice, solely because accurate data serves the shared work.',
          concreteAction: 'Send a calm, two-line Reply-All attaching the verified metric and crediting the team neutrally — zero snark, then close your inbox.',
          stoppingPoint: 'Halts once the factual record is repaired and anger has been denied assent.',
          blindSpotOnThisCase: 'Underestimates how chronically polite corrections get steamrolled by shameless corporate credit-thieves.',
        },
        {
          lensId: 'nietzsche',
          lensName: 'Nietzschean Revaluation',
          tradition: 'Genealogical Perspectivism',
          initialDiagnosis: 'Back-channel whispering is slave morality disguised as professionalism; the colleague issued a public claim of rank and expects you to blink.',
          operatorMoves: [
            { operator: 'DEPENDENCY_TRACE', step: 'Expose how "take it offline" etiquette protects confident mediocrity from daylight.' },
            { operator: 'REVALUE', step: 'Turn the awkward ambush into an effortless demonstration of superior mastery.' },
          ],
          transformedJudgment: 'Meet public audacity in public — not out of whining victimhood, but with unmistakable, amused command of the facts.',
          concreteAction: 'Reply-All with a crisp three-bullet breakdown so clearly superior that everyone recognizes who actually built the work, without ever complaining about credit.',
          stoppingPoint: 'Stops once mastery is visible in daylight and zero petty whining escaped your mouth.',
          blindSpotOnThisCase: 'Can escalate routine bureaucratic misunderstandings into exhausting gladiatorial theater.',
        },
        {
          lensId: 'diogenes',
          lensName: 'Diogenes the Cynic',
          tradition: 'Classical Cynicism',
          initialDiagnosis: 'Two hundred salaried primates are watching an inbox to decide who gets the shinier collar inside a glass cage.',
          operatorMoves: [
            { operator: 'PERSPECTIVE_SHIFT', step: 'View the all-hands credit war from the vantage of a stray dog napping in the sun.' },
            { operator: 'NEGATE', step: 'Refuse the premise that winning corporate prestige is worth a single elevated heartbeat.' },
          ],
          transformedJudgment: 'The joke is not that he stole the metric; the joke is thinking the metric makes either of you free.',
          concreteAction: 'Reply-All: "Fascinating numbers — let’s discuss over lunch in the park, I’m stepping outside while the sun is good." Then leave early.',
          stoppingPoint: 'Halts the instant the room’s solemn status theater looks faintly ridiculous.',
          blindSpotOnThisCase: 'Produces legendary screenshots and a surprisingly swift meeting with Human Resources.',
        },
      ],
      modelUsed: 'curated-v1',
    },
  }),

  buildCuratedSwap({
    slug: 'marcus-aurelius-silicon-valley-vc',
    category: 'nonpolitical',
    palette: { bg: '#1e293b', accent: '#f59e0b', ink: '#f8fafc', motif: 'laurel-chart' },
    title: 'Marcus Aurelius → Silicon Valley VC',
    source: {
      text: 'Begin the morning by saying to yourself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil. I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.',
      author: 'Marcus Aurelius',
      title: 'Meditations (Book II.1)',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Silicon Valley Venture Capitalist (Asymmetric Upside & Power Laws)',
    originalStance: 'Imperial Stoic Virtue Ethics',
    cadenceNotes: 'Calm, pre-emptive morning self-talk that catalogs human flaws clinically, diagnoses them as ignorance of true incentives, and detaches emotional reaction.',
    moves: [
      {
        operator: 'DECOMPOSE',
        originalQuote: 'the busybody, the ungrateful, arrogant, deceitful, envious, unsocial',
        howItFlips: 'Catalogs the exact taxonomy of bad startup stakeholders before opening Slack.',
      },
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'by reason of their ignorance of what is good and evil',
        howItFlips: 'Traces annoying behavior not to malice, but to linear-thinking ignorance of compounding power laws.',
      },
      {
        operator: 'DECOUPLE',
        originalQuote: 'I can neither be injured by any of them, for no one can fix on me what is ugly',
        howItFlips: 'Decouples founder drama and Twitter snark from fund DPI and generational equity.',
      },
    ],
    axiomFlips: [
      { original: 'Moral virtue is the sole true good; externals are indifferent.', swapped: '100x compounding equity is the sole true good; quarterly noise is indifferent.' },
      { original: 'Human beings share one rational cosmos (kinsmen).', swapped: 'Founders and LPs share one innovation ecosystem (co-investors).' },
      { original: 'Serenity comes from aligning with Logos.', swapped: 'Serenity comes from a 10-year fund horizon and non-consensus conviction.' },
    ],
    fractureNote: 'An emperor who privately begs himself not to get annoyed by courtiers still sounds suspiciously passive-aggressive when explaining why he is "not mad" about a down-round.',
    dogmaticonVerdict: 'Turns imperial stoicism into Sand Hill Road zen: still refusing to get mad online, just measuring inner peace in fund DPI.',
    parodyIdentity: {
      archetypeTitle: 'The Stoic General Partner',
      displayName: 'Marcus Aurelius (Seed to Series B)',
      handle: '@marcus_a16z_alt',
      bio: 'GP @ Logos Ventures. Writing private Substack memos to myself at 5am before board meetings. Long civilization, short noise.',
      visualConcept: 'Risograph portrait of a Roman marble emperor bust wearing a Patagonia fleece vest, minimalist tortoiseshell glasses, and holding an espresso cup beside a glowing hockey-stick chart.',
    },
    swappedTake: 'Begin the morning standup by saying to yourself: today I shall meet with the mid-wit tourist, the ungrateful co-founder, the arrogant pundit, the deck-padding hustler, the envious journalist, and the zero-sum regulator. All of this happens to them simply from ignorance of compounding power laws. None of them can actually impair my thesis, because no one can force a bad term sheet onto my cap table — nor is there any alpha in hating fellow builders in the same ecosystem.',
  }),

  buildCuratedSwap({
    slug: 'diogenes-linkedin-thought-leader',
    category: 'nonpolitical',
    palette: { bg: '#0f172a', accent: '#38bdf8', ink: '#f8fafc', motif: 'lantern-badge' },
    title: 'Diogenes the Cynic → LinkedIn Thought Leader',
    source: {
      text: 'Stand a little out of my sun. The man who wants nothing is richer than the king who conquers Asia and still cannot sleep without guards at his tent door. Call me a dog if you like — at least I wag my tail at those who give me nothing, and bark only at men who mistake gilded cages for freedom.',
      author: 'Diogenes of Sinope',
      title: 'Lives of the Eminent Philosophers (paraphrase)',
      kind: 'text',
      url: null,
    },
    targetFramework: 'LinkedIn Thought Leader (Personal Brand & Vulnerable Hustle)',
    originalStance: 'Classical Cynic Anti-Status Asceticism',
    cadenceNotes: 'Punchy opening imperative, inverted wealth paradox, and defiant embrace of an insulting label turned into a badge of authenticity.',
    moves: [
      {
        operator: 'REVALUE',
        originalQuote: 'The man who wants nothing is richer than the king who conquers Asia',
        howItFlips: 'Inverts traditional corporate status into "radical minimalism as high-leverage founder wealth."',
      },
      {
        operator: 'PERSPECTIVE_SHIFT',
        originalQuote: 'cannot sleep without guards at his tent door',
        howItFlips: 'Reframes the billionaire CEO as a burned-out executive trapped by calendar bloat.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'Call me a dog if you like',
        howItFlips: 'Turns a derogatory label into a vulnerable personal-brand hook with line breaks.',
      },
    ],
    axiomFlips: [
      { original: 'Public reputation and social status are corrupt illusions.', swapped: 'Authentic contrarian positioning is the highest-converting personal brand.' },
      { original: 'Living in a ceramic jar mocks ambition itself.', swapped: 'Living in a ceramic jar is a masterclass in low-burn bootstrapping.' },
    ],
    fractureNote: 'Diogenes genuinely wants Alexander to leave him alone; a LinkedIn poster secretly hopes Alexander drops a "So true 🙌" comment to boost reach.',
    dogmaticonVerdict: 'Same anti-status sneer, completely hijacked by the engagement algorithm: turns living in a barrel into a 3-step leadership lesson.',
    parodyIdentity: {
      archetypeTitle: 'The Lantern Founder',
      displayName: 'Diogenes of Sinope | Minimalism & B2B Truth',
      handle: '@diogenes_growth_alt',
      bio: 'Ex-Corinthian Barrel Resident. Helping 7-figure founders unmask fake alignment. DM "SUNLIGHT" for my free austerity framework.',
      visualConcept: 'Editorial magazine caricature of a bearded ancient Greek philosopher in a linen blazer sitting inside a sleek minimalist wooden barrel, holding a brass lantern and a ring-light tripod.',
    },
    swappedTake: 'Kindly step out of my morning sunlight. Yesterday a Fortune 500 conqueror asked what he could offer me — and it reminded me of an uncomfortable truth about leadership. The bootstrapped solopreneur with zero overhead is wealthier than the Series D CEO who acquires three continents and still wakes up at 3am refreshing Slack. Call me "unhireable" if you want. At least I build authentic relationships with people who owe me nothing, and push back only on leaders who mistake golden handcuffs for culture. Agree? 👇',
  }),

  buildCuratedSwap({
    slug: 'achilles-corporate-hr',
    category: 'nonpolitical',
    palette: { bg: '#3b0764', accent: '#f472b6', ink: '#fdf4ff', motif: 'shield-orgchart' },
    title: 'Achilles (Iliad IX) → Corporate HR Partner',
    source: {
      text: 'Hateful to me as the gates of Hades is that man who hides one thing in his heart and speaks another. A man wins the same share whether he hangs back or fights his hardest; coward and brave man are held in a single honor, and death comes alike to the idle and the bold.',
      author: 'Achilles (Homer)',
      title: 'The Iliad (Book IX)',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Corporate HR Business Partner (Psychological Safety & Total Rewards)',
    originalStance: 'Homeric Heroic Honor Code',
    cadenceNotes: 'Blunt condemnation of two-faced leadership followed by a bitter indictment of flat reward structures that treat top performers and coasting peers identically.',
    moves: [
      {
        operator: 'NEGATE',
        originalQuote: 'hides one thing in his heart and speaks another',
        howItFlips: 'Targets executive dishonesty as a toxic breakdown of psychological safety and transparent comms.',
      },
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'wins the same share whether he hangs back or fights his hardest',
        howItFlips: 'Traces quiet quitting directly to broken performance-calibration bands.',
      },
      {
        operator: 'DECOUPLE',
        originalQuote: 'coward and brave man are held in a single honor',
        howItFlips: 'Exposes how flat 3% merit pools decouple individual impact from total-rewards recognition.',
      },
    ],
    axiomFlips: [
      { original: 'Immortal glory (kleos) won in battle is the measure of a life.', swapped: 'Equitable performance calibration and values-aligned recognition drive retention.' },
      { original: 'A betrayed warrior withdraws to his ships and lets the Greeks burn.', swapped: 'A disengaged top-quartile IC updates LinkedIn and declines the Q3 offsite.' },
    ],
    fractureNote: 'Even wrapped in polite People-Ops vocabulary, Achilles is still furiously threatening to burn down the entire Q4 roadmap because his VP stole his bonus.',
    dogmaticonVerdict: 'Proves the Iliad Book IX was basically an exit interview over a botched calibration cycle.',
    parodyIdentity: {
      archetypeTitle: 'The Pelian People-Ops Lead',
      displayName: 'Achilles, SHRM-SCP (Alt-Timeline)',
      handle: '@achilles_peopleops_alt',
      bio: 'Principal HRBP @ Achaean Beachhead Inc. Championing radical candor, pay-for-performance equity, and healthy boundaries around tent time.',
      visualConcept: 'Risograph caricature of a fierce Greek warrior with a bronze plumed helmet wearing a crisp lanyard badge and holding a clipboard marked "Q3 Calibration" while glaring sideways.',
    },
    swappedTake: 'Nothing erodes organizational trust faster than a senior leader who models one set of values in the town hall and another behind closed doors. Right now our compensation framework delivers the exact same merit band whether an IC quietly coasts or carries the entire Q3 launch on their back. When high-impact contributors and low-accountability peers receive identical recognition, burnout and attrition come for everyone alike — and I will not be opting back into the sprint until leadership restores transparency.',
  }),

  buildCuratedSwap({
    slug: 'napoleon-marxist-leninist',
    category: 'historical',
    palette: { bg: '#7f1d1d', accent: '#facc15', ink: '#fefce8', motif: 'star-cannon' },
    title: 'Napoleon Bonaparte → Marxist-Leninist',
    source: {
      text: 'An army marches on its stomach, and a state survives on speed, merit, and unified command. Give me an ambitious corporal who executes at dawn over ten noblemen debating committee rules while the enemy crosses the river. Order without decisive energy is simply slow defeat.',
      author: 'Napoleon Bonaparte',
      title: 'Imperial Command Maxim (composite)',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Marxist-Leninist Communism (Vanguard Industrial Collectivism)',
    originalStance: 'Bonapartist Imperial Meritocracy',
    cadenceNotes: 'Clipped, impatient, logistical realism paired with contempt for aristocratic committee delay and reverence for decisive execution.',
    moves: [
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'An army marches on its stomach',
        howItFlips: 'Grounds revolutionary survival in material logistics — grain, steel, and rail capacity — before slogans.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'ambitious corporal who executes at dawn over ten noblemen debating committee rules',
        howItFlips: 'Elevates the disciplined factory shock-brigadier over salon intellectuals debating theory.',
      },
      {
        operator: 'DECOUPLE',
        originalQuote: 'Order without decisive energy is simply slow defeat',
        howItFlips: 'Decouples procedural parliamentary stability from real revolutionary momentum.',
      },
    ],
    axiomFlips: [
      { original: 'State unity serves imperial glory and personal command.', swapped: 'Centralized vanguard discipline serves the dictatorship of the proletariat.' },
      { original: 'Aristocratic birthright is dead weight.', swapped: 'Bourgeois parliamentarism and Menshevik hesitation are dead weight.' },
    ],
    fractureNote: 'Napoleon adopts the Five-Year Plan with suspicious enthusiasm — mostly because he already plans to promote himself to General Secretary by Tuesday.',
    dogmaticonVerdict: 'Swap the tricorn for a peaked cap and nothing changes: still an impatient artillery logistician who hates committees.',
    parodyIdentity: {
      archetypeTitle: 'The Artillery Commissar',
      displayName: 'Comrade Bonaparte (1799 Vanguard)',
      handle: '@commissar_napoleon_alt',
      bio: 'People’s Commissar for Rapid Logistics & Heavy Industry. Every factory floor has a marshal’s baton in its toolbox. Quotas by dawn.',
      visualConcept: 'Constructivist risograph editorial portrait of Napoleon in a dark wool commissar overcoat with a red star lapel pin, holding rolled industrial blueprints in front of geometric gears.',
    },
    swappedTake: 'A workers’ republic marches on its grain quotas, and the revolution survives on rail speed, proletarian discipline, and democratic centralism. Give me one factory shock-brigadier who delivers the steel shipment at dawn over ten bourgeois parliamentarians debating procedural bylaws while counter-revolution crosses the river. Socialism without decisive vanguard energy is simply slow capitulation.',
  }),

  buildCuratedSwap({
    slug: 'chamath-democratic-socialist',
    category: 'contemporary',
    palette: { bg: '#064e3b', accent: '#f43f5e', ink: '#f0fdf4', motif: 'rose-ledger' },
    title: 'Chamath → Democratic Socialist',
    source: {
      text: 'Look, let’s be totally honest for a second. When you look at the actual unit economics of government-run programs, it is an insolvent cartel with zero accountability and terrible capital allocation. The people defending it aren’t defending outcomes — they are defending their own bureaucratic moat while productive builders foot the bill.',
      author: 'Chamath Palihapitiya (archetype)',
      title: 'Podcast / Social Take Archetype',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Democratic Socialism (Worker Ownership & Anti-Extraction)',
    originalStance: 'Silicon Valley Free-Market Capital Allocator',
    cadenceNotes: 'Blunt "let’s be totally honest" throat-clear, clinical financial vocabulary (unit economics, capital allocation, moat), and cynical motive-exposure.',
    moves: [
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'the actual unit economics of government-run programs',
        howItFlips: 'Audits billionaire-owned private monopolies with the exact same brutal P&L lens.',
      },
      {
        operator: 'DECOUPLE',
        originalQuote: 'aren’t defending outcomes — they are defending their own bureaucratic moat',
        howItFlips: 'Decouples Wall Street rhetoric about "innovation" from rent-seeking share-buyback moats.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'while productive builders foot the bill',
        howItFlips: 'Redefines "productive builders" as the actual salaried workers and nurses generating surplus value.',
      },
    ],
    axiomFlips: [
      { original: 'State bureaucracy is the primary rent-extracting cartel.', swapped: 'Private equity and concentrated shareholder monopolies are the primary rent-extracting cartels.' },
      { original: 'Capital allocators drive accountability.', swapped: 'Democratic worker ownership drives real accountability.' },
    ],
    fractureNote: 'Even while demanding worker-owned cooperatives, he still instinctively talks about the proletariat like an underperforming Q4 SaaS balance sheet.',
    dogmaticonVerdict: 'Turns out "insolvent cartel defending its moat" is an ideology-neutral sledgehammer — aim it left or right and the cadence never blinks.',
    parodyIdentity: {
      archetypeTitle: 'The Cap-Table Socialist',
      displayName: 'Comrade Chamath (Alt-Timeline) 🌹',
      handle: '@comrade_chamath_alt',
      bio: 'Auditing the P&L of late-stage extraction. Former billionaire, current democratic-socialist co-op allocator. Show me the worker-owned unit economics.',
      visualConcept: 'Bold New Yorker / risograph editorial caricature of a charismatic tech podcaster with electric blue-tinted hair streak, wearing a crisp dark jacket with a stylized red rose lapel pin, pointing at a balance sheet.',
    },
    swappedTake: 'Look, let’s be totally honest for a second. When you look at the actual unit economics of private-equity healthcare and billionaire monopolies, it is an insolvent extraction cartel with zero worker accountability and terrible capital allocation. The people defending it aren’t defending human outcomes — they are defending their own shareholder moat while the actual workers producing every dollar of value foot the bill.',
  }),

  buildCuratedSwap({
    slug: 'populist-right-to-progressive-left',
    category: 'contemporary',
    palette: { bg: '#1e3a8a', accent: '#fb923c', ink: '#eff6ff', motif: 'arrows-left' },
    title: 'Populist Right → Progressive Left (Red → Blue)',
    source: {
      text: 'Working families did everything right and got sold out by coastal elites who treat national borders and traditional communities like spreadsheet line items. Until we put local citizens ahead of globalist corporations and stop apologizing for our own dignity, nothing in Washington is going to change.',
      author: 'Populist Columnist',
      title: 'Editorial Archetype',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Progressive Left (Solidarity & Structural Equity)',
    originalStance: 'Nationalist Economic Populism (Red)',
    cadenceNotes: 'Moral contrast between virtuous working families and detached spreadsheet elites, closing on an urgent anti-apology demand for structural change.',
    moves: [
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'treat national borders and traditional communities like spreadsheet line items',
        howItFlips: 'Preserves the anti-spreadsheet indictment, targeting billionaire landlords and union-busting conglomerates.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'put local citizens ahead of globalist corporations',
        howItFlips: 'Flips national-border solidarity into multiracial working-class solidarity against corporate capture.',
      },
      {
        operator: 'NEGATE',
        originalQuote: 'stop apologizing for our own dignity',
        howItFlips: 'Rejects timid technocratic incrementalism in favor of unapologetic universal public rights.',
      },
    ],
    axiomFlips: [
      { original: 'The fault line is national community vs. coastal globalists.', swapped: 'The fault line is multiracial working families vs. entrenched billionaire monopolies.' },
      { original: 'Traditional localism is the shield of dignity.', swapped: 'Universal public goods and strong labor unions are the shield of dignity.' },
    ],
    fractureNote: 'Both versions run the exact same populist grievance engine — only the villain’s zip code and the borders of "us" get swapped out.',
    dogmaticonVerdict: 'Same populist chassis, different bumper sticker: the spreadsheet-elite villain survives the transplant completely unscathed.',
    parodyIdentity: {
      archetypeTitle: 'The Solidarity Firebrand',
      displayName: 'Blue-Collar Tribune (Alt-Timeline)',
      handle: '@solidarity_desk_alt',
      bio: 'Covering corporate extraction, union halls, and why bipartisan austerity always lands on working families.',
      visualConcept: 'Editorial risograph print of a megaphone projecting bold cobalt and orange geometric soundwaves over a stylized factory skyline and notebook.',
    },
    swappedTake: 'Working families did everything right and got sold out by corporate executives who treat public schools, clinic beds, and union neighborhoods like spreadsheet line items. Until we put everyday workers ahead of Wall Street monopolies and stop apologizing for demanding universal healthcare and housing as basic human dignity, nothing in Washington is going to change.',
  }),

  buildCuratedSwap({
    slug: 'progressive-left-to-free-market-populist',
    category: 'contemporary',
    palette: { bg: '#7c2d12', accent: '#60a5fa', ink: '#fff7ed', motif: 'arrows-right' },
    title: 'Progressive Left → Free-Market Populist (Blue → Red)',
    source: {
      text: 'Stop calling systemic failure a personal flaw. When housing, healthcare, and education are captured by entrenched monopolies extracting rent from ordinary people, telling families to just work harder is gaslighting dressed up as common sense.',
      author: 'Progressive Essayist',
      title: 'Editorial Archetype',
      kind: 'text',
      url: null,
    },
    targetFramework: 'Free-Market Populist Right (Self-Reliance & Anti-Bureaucracy)',
    originalStance: 'Structural Progressive Critique (Blue)',
    cadenceNotes: 'Sharp opening command rejecting victim-blaming, three-item institutional list, and a punchy final unmasking of official "common sense."',
    moves: [
      {
        operator: 'DECOUPLE',
        originalQuote: 'Stop calling systemic failure a personal flaw',
        howItFlips: 'Keeps the systemic-failure frame, redirecting it at state licensing, zoning cartels, and federal debt inflation.',
      },
      {
        operator: 'DEPENDENCY_TRACE',
        originalQuote: 'captured by entrenched monopolies extracting rent from ordinary people',
        howItFlips: 'Traces the exact same rent extraction to credentialist bureaucracies and crony regulators.',
      },
      {
        operator: 'REVALUE',
        originalQuote: 'gaslighting dressed up as common sense',
        howItFlips: 'Unmasks technocratic "trust the experts" lectures with the exact same rhetorical sting.',
      },
    ],
    axiomFlips: [
      { original: 'Unregulated private monopolies capture essential goods.', swapped: 'Government licensing cartels, zoning boards, and inflationary agencies capture essential goods.' },
      { original: 'Remedy: public provisioning and stronger regulation.', swapped: 'Remedy: deregulation, school choice, sound money, and local competition.' },
    ],
    fractureNote: 'Both versions agree ordinary families are being fleeced by rigged institutions — they simply point opposite fingers at who rigged the permit office.',
    dogmaticonVerdict: 'Swap "private monopoly" for "regulatory cartel" and the exact same anti-gaslighting sermon jumps across the aisle without missing a beat.',
    parodyIdentity: {
      archetypeTitle: 'The Anti-Cartel Deregulator',
      displayName: 'Main Street Ledger (Alt-Timeline)',
      handle: '@mainstreet_ledger_alt',
      bio: 'Auditing zoning boards, credential cartels, and Washington bureaucracies that tax families out of ownership.',
      visualConcept: 'Editorial risograph illustration of heavy crimson rubber stamps shattering against a clean drafting compass and house blueprint.',
    },
    swappedTake: 'Stop calling bureaucratic sabotage a failure of free people. When housing permits, medical care, and local schools are captured by entrenched regulatory cartels and credential monopolies taxing ordinary families out of ownership, telling citizens to just trust Washington’s next agency is gaslighting dressed up as expertise.',
  }),

  buildCuratedXray({
    slug: 'xray-nietzsche-comfort-spectrum',
    category: 'philosophical',
    title: 'Nietzsche · Revaluing Comfort (X-Ray + Spectrum)',
    meta: {
      author: 'Friedrich Nietzsche',
      work: 'Beyond Good and Evil (§225)',
      context: 'Critiquing utilitarian hedonism for treating the abolition of suffering as the highest goal.',
      text: 'Well-being as you understand it—that is no goal, that seems to us an end! A state that soon makes man ridiculous and contemptible. The discipline of suffering, of great suffering—do you not know that only this discipline has created all enhancements of man so far?',
    },
    rawAnalysis: {
      title: 'Nietzsche · Revaluing Comfort',
      summary: 'Inverts the utilitarian equation of happiness with human flourishing, reframing great suffering as the necessary forge of human enhancement.',
      rhetoricalFrame: {
        stance: 'Polemical genealogical inversion',
        audience: 'Utilitarians, hedonists, and egalitarian moralists ("as you understand it")',
        ironyOrRegister: 'Mocking exclamation and rhetorical question aimed at shaming comfort-worship.',
      },
      before: [
        {
          id: 'b1',
          claim: 'The opponent treats comfort and absence of suffering ("well-being") as the supreme human goal.',
          nodeType: 'value',
          provenance: 'explicit_in_text',
          epistemicStatus: 'contested',
          quote: 'Well-being as you understand it—that is no goal',
        },
        {
          id: 'b2',
          claim: 'Human worth is measured by heroic "enhancement" and rank rather than aggregate contentment.',
          nodeType: 'assumption',
          provenance: 'reconstructed_assumption',
          epistemicStatus: 'presupposed',
          quote: null,
        },
      ],
      steps: [
        {
          operator: 'NEGATE',
          target: 'Comfort as a worthy telos',
          transformation: 'Demotes comfort from an aspirational "goal" to a degenerate terminal "end."',
          rationale: 'Wordplay ("no goal ... an end") flips teleological triumph into civilizational expiration.',
          quote: 'that is no goal, that seems to us an end!',
        },
        {
          operator: 'REVALUE',
          target: 'Comfort / well-being',
          transformation: 'Inverts safety and ease from positive virtues into objects of aesthetic contempt.',
          rationale: 'Attacks the moral prestige of hedonism through shame rather than neutral refutation.',
          quote: 'A state that soon makes man ridiculous and contemptible.',
        },
        {
          operator: 'DEPENDENCY_TRACE',
          target: 'All historical human enhancement',
          transformation: 'Claims every major leap in human greatness causally depends on the discipline of severe suffering.',
          rationale: 'Re-anchors suffering from pure waste to an indispensable causal engine.',
          quote: 'only this discipline has created all enhancements of man so far?',
        },
      ],
      after: [
        {
          id: 'a1',
          claim: 'Abolishing suffering would abolish the forge that elevates humanity.',
          nodeType: 'judgment',
          epistemicStatus: 'asserted',
          quote: 'only this discipline has created all enhancements of man so far?',
        },
      ],
      stoppingCondition: {
        mode: 'convergence',
        rule: 'Halts once human "enhancement" (creative elevation) is installed as the non-negotiable yardstick.',
        bedrock: 'Creative greatness forged through resistance outweighs universal comfort.',
      },
      competingReading: {
        summary: 'Could be read less as celebrating gratuitous cruelty and more as a psychological warning against eliminating productive friction and challenge.',
        alternativeOperators: ['DECOUPLE', 'CONTEXTUALIZE'],
        whyUncertain: 'Nietzsche leaves "great suffering" undefined — spanning artistic discipline, tragic loss, or harsh social hierarchy.',
      },
    },
    rawSpectrum: {
      archetypeTag: 'Aristocratic Anti-Utilitarian',
      philosophicalAffinities: ['Nietzschean Perfectionism', 'Heroic Virtue Ethics', 'Anti-Utilitarianism'],
      valuePriorities: ['Creative Elevation / Greatness', 'Disciplined Resistance', 'Aesthetic Nobility', 'Universal Comfort (rejected)'],
      rhetoricalMoves: ['Teleological pun (goal → end)', 'Status shaming ("ridiculous and contemptible")', 'Sweeping causal monopoly ("only this discipline")'],
      hiddenAxioms: [
        'Human greatness is worth arbitrary amounts of suffering to produce.',
        'Ordinary contentment has zero intrinsic moral weight compared to peak achievement.',
      ],
      competingInterpretations: [
        'Generous reading: an early warning against frictionless hedonic stagnation.',
        'Hostile reading: an aestheticized apology for avoidable cruelty and elitism.',
      ],
      rubricScores: {
        epistemicRigidity: {
          score: 4,
          evidenceNote: 'Asserts an absolute historical monopoly ("only this discipline") via rhetorical question without testing counter-examples.',
        },
        rhetoricalHeat: {
          score: 4,
          evidenceNote: 'Explicitly deploys scorn ("ridiculous and contemptible") and exclamatory polemic.',
        },
        axiomVisibility: {
          score: 3,
          evidenceNote: 'Openly attacks comfort and champions "enhancement," but leaves the criterion of enhancement itself unargued.',
        },
      },
      verdict: 'Turns "no pain, no gain" into aristocratic metaphysics — devastating against couch-potato utilitarianism, suspiciously vague about who gets to do the suffering.',
    },
  }),
];

export function findCuratedBySlug(slug) {
  return CURATED_GALLERY.find((item) => item.slug === slug) || null;
}
