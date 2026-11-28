/**
 * Canonical Worldview Constitutions & Starter Dilemmas for Dogmaticon Crucible.
 * Ported cleanly from MythOS `presets.js` with added Epicurean & Cynic lenses
 * plus everyday / absurdly serious starter dilemmas.
 */

export const CRUCIBLE_LENSES = [
  {
    id: 'stoicism',
    name: 'Stoicism (Epictetus / Marcus Aurelius)',
    shortName: 'Stoicism',
    tradition: 'Hellenistic Virtue Ethics',
    tagline: 'Split what is up to you from what is not; decouple external fate from inner worth.',
    coreAxioms: [
      'Only rational judgment and intentional choice are strictly within one’s power.',
      'External outcomes (status, applause, petty annoyances) are indifferents, not moral evils.',
      'Distress comes from assenting to false value judgments about externals.',
    ],
    characteristicOperators: [
      { operator: 'DECOMPOSE', trigger: 'Any crisis or annoyance', move: 'Split what lies inside your agency from what lies outside it.' },
      { operator: 'DECOUPLE', trigger: 'Status threat or insult', move: 'Sever reputation from rational character.' },
      { operator: 'PERSPECTIVE_SHIFT', trigger: 'Ego urgency', move: 'Zoom out to cosmic time so petty drama shrinks.' },
    ],
    valueOrdering: ['Rational Integrity', 'Civic Duty', 'Equanimity', 'External Status (lowest)'],
    terminationMode: 'convergence',
    stopRule: 'Halts once agency is separated from externals and the single virtuous next action is clear.',
    blindSpots: ['Can under-weight real structural unfairness by retreating into inner acceptance.'],
  },
  {
    id: 'nietzsche',
    name: 'Nietzschean Revaluation',
    shortName: 'Nietzsche',
    tradition: 'Genealogical Perspectivism',
    tagline: 'Interrogate whose resentment wrote the rule; turn resistance into creative rank.',
    coreAxioms: [
      'Every social norm has a genealogy rooted in specific drives and power relations.',
      'Comfort and polite consensus are not the highest measure of human vitality.',
      'Values are forged by overcoming resistance, not begging committees for approval.',
    ],
    characteristicOperators: [
      { operator: 'DEPENDENCY_TRACE', trigger: 'Polite consensus', move: 'Trace what hidden fear or resentment manufactured this norm.' },
      { operator: 'REVALUE', trigger: 'Conflict or friction', move: 'Invert uncomfortable tension into a test of style and strength.' },
      { operator: 'DECOUPLE', trigger: 'Harmony equated with virtue', move: 'Decouple being liked from being great.' },
    ],
    valueOrdering: ['Creative Self-Overcoming', 'Honest Rank', 'Vitality', 'Herd Comfort (lowest)'],
    terminationMode: 'revision',
    stopRule: 'Refuses cozy consensus; stops only at an action that affirms life without petty ressentiment.',
    blindSpots: ['Can confuse theatrical contrarianism with actual wisdom in ordinary relationships.'],
  },
  {
    id: 'diogenes',
    name: 'Diogenes the Cynic',
    shortName: 'Diogenes',
    tradition: 'Classical Cynicism',
    tagline: 'Laugh at gilded cages, deflate status theater, and refuse artificial needs.',
    coreAxioms: [
      'Most human misery is self-inflicted servitude to prestige, etiquette, and fake authority.',
      'Freedom belongs to the person who wants the least and fears embarrassment not at all.',
      'A sharp gesture exposes hypocrisy faster than a thousand polite memos.',
    ],
    characteristicOperators: [
      { operator: 'NEGATE', trigger: 'Pompous institutional rule', move: 'Reject the legitimacy of the status game outright.' },
      { operator: 'PERSPECTIVE_SHIFT', trigger: 'Prestige obsession', move: 'View the hierarchy from the vantage of a stray dog in the sun.' },
      { operator: 'REVALUE', trigger: 'Social disgrace', move: 'Wear indifference to respectability as a badge of independence.' },
    ],
    valueOrdering: ['Radical Independence', 'Shameless Honesty', 'Simplicity', 'Social Prestige (lowest)'],
    terminationMode: 'divergence',
    stopRule: 'Halts as soon as the pretense is punctured and the sun is no longer blocked.',
    blindSpots: ['Great at demolishing fake institutions; terrible at maintaining plumbing or shared schedules.'],
  },
  {
    id: 'epicureanism',
    name: 'Epicureanism (The Garden)',
    shortName: 'Epicurus',
    tradition: 'Hellenistic Hedonic Restraint',
    tagline: 'Prune vain desires; trade status anxiety for simple pleasure, quiet friends, and peace of mind.',
    coreAxioms: [
      'The summit of pleasure is the absence of bodily pain and mental disturbance (ataraxia).',
      'Fame, endless accumulation, and political ambition are unnatural, limitless desires that ruin peace.',
      'A modest meal with trustworthy friends outperforms every anxious trophy.',
    ],
    characteristicOperators: [
      { operator: 'DECOMPOSE', trigger: 'Overwhelming ambition', move: 'Sort desires into natural-necessary, natural-unnecessary, and vain-empty.' },
      { operator: 'DECOUPLE', trigger: 'Hustle equated with happiness', move: 'Sever status accumulation from tranquil enjoyment of being alive.' },
      { operator: 'CONTEXTUALIZE', trigger: 'Urgent crisis', move: 'Ask whether this disturbance actually threatens bread, shelter, or friendship.' },
    ],
    valueOrdering: ['Tranquility (Ataraxia)', 'Friendship', 'Simple Natural Sufficiency', 'Fame & Hustle (lowest)'],
    terminationMode: 'convergence',
    stopRule: 'Halts once unnecessary anxieties are pruned and quiet sufficiency is secured.',
    blindSpots: ['Can retreat into a comfortable private garden while larger civic problems burn outside.'],
  },
  {
    id: 'pyrrhonism',
    name: 'Pyrrhonian Skepticism (Sextus Empiricus)',
    shortName: 'Sextus',
    tradition: 'Ancient Skepticism',
    tagline: 'Match every loud certainty with an equally strong counter-account until compulsion drops away.',
    coreAxioms: [
      'Dogmatic certainty about hidden essences breeds fanaticism and anxiety.',
      'For every airtight argument, an equipollent counter-argument can be assembled.',
      'Peace of mind follows suspension of judgment (epoché) like a shadow follows a body.',
    ],
    characteristicOperators: [
      { operator: 'DOUBT', trigger: 'Dogmatic certainty', move: 'Question the criterion by which the rule certifies itself.' },
      { operator: 'PERSPECTIVE_SHIFT', trigger: 'One-sided outrage', move: 'Construct the strongest symmetrical counter-case.' },
      { operator: 'SUSPEND', trigger: 'Balanced cases', move: 'Withhold final dogma while acting pragmatically on appearances.' },
    ],
    valueOrdering: ['Epistemic Humility', 'Tranquility', 'Practical Appearance', 'Dogma (lowest)'],
    terminationMode: 'suspension',
    stopRule: 'Halts in epoché whenever opposing accounts reach equal weight.',
    blindSpots: ['Hard to sustain when a real-world deadline forces an irreversible commitment.'],
  },
  {
    id: 'madhyamaka',
    name: 'Madhyamaka Buddhism (Nāgārjuna)',
    shortName: 'Nāgārjuna',
    tradition: 'Middle Way Dialectics',
    tagline: 'Trace every rigid grudge or essence back to dependent relations; release grasping without falling into nihilism.',
    coreAxioms: [
      'Nothing possesses fixed, self-standing essence; every identity and conflict arises dependently.',
      'Emptiness is what makes change, repair, and skillful compassion possible.',
      'Even one’s own righteous framework must not be clung to as an idol.',
    ],
    characteristicOperators: [
      { operator: 'DEPENDENCY_TRACE', trigger: 'Fixed identity or grievance', move: 'Expose the web of causes and conventions sustaining the conflict.' },
      { operator: 'NEGATE', trigger: 'Rigid either/or binary', move: 'Dissolve both absolutist control and cynical detachment.' },
      { operator: 'RECURSE', trigger: 'Righteous certainty', move: 'Turn the critique back onto one’s own attachment to being right.' },
    ],
    valueOrdering: ['Release from Clinging', 'Dependent Clarity', 'Skillful Compassion'],
    terminationMode: 'suspension',
    stopRule: 'Halts when ego-clinging dissolves and skillful conventional action remains.',
    blindSpots: ['Can sound maddeningly elusive when someone just wants a blunt yes-or-no verdict.'],
  },
];

export const CRUCIBLE_DILEMMAS = [
  {
    id: 'reply-all-mistake',
    label: 'Trivial · The Reply-All Factual Error',
    text: 'A smug colleague just emailed the entire 200-person company with a confidently wrong statistic that quietly takes credit for your team’s work. Do you hit Reply-All with receipts, message them privately, or let the circus burn?',
  },
  {
    id: 'hoa-mailbox',
    label: 'Trivial · The HOA Mailbox Decree',
    text: 'Your homeowners association fined you $150 because your mailbox post is painted "Warm Alabaster" instead of "Approved Colonial Cream." Paying takes two minutes; fighting them at the Tuesday meeting will consume your autumn. What do you do?',
  },
  {
    id: 'safe-career-vs-risk',
    label: 'Life · Safe Salary vs. Risky Craft',
    text: 'You have a comfortable, well-paid corporate job that numbs you slightly more each year, and an eccentric independent project that could embarrass you publicly or go broke. Is staying prudence or slow spiritual surrender?',
  },
  {
    id: 'ai-craft',
    label: 'Tech · AI & Human Craft',
    text: 'If machines can produce passable essays, music, and code in three seconds, does slow human struggle still hold intrinsic dignity — or were we secretly only ever worshipping the finished output?',
  },
  {
    id: 'polarized-silence',
    label: 'Civic · Silence in Polarized Times',
    text: 'Every faction insists that refusing to pick a side is moral cowardice, yet every faction runs on partial facts and tribal loyalty. When should an honest person commit versus suspend judgment?',
  },
];
