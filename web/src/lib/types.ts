export interface VerifiedSpan {
  quote: string;
  verified: boolean;
  exact: boolean;
  start: number | null;
  end: number | null;
  matchedText: string | null;
}

export interface OperatorDef {
  id: string;
  family: string;
  label: string;
  shortDesc: string;
  effect: string;
  color: string;
}

export interface RubricDimensionScore {
  id: string;
  label: string;
  score: number | null;
  max: number;
  levelLabel: string | null;
  levelCriterion: string | null;
  evidenceNote: string | null;
}

export interface SocialReplyBundle {
  handle: string;
  compact: string;
  compactChars: number;
  detailed: string;
}

export interface SwapMove {
  operator: string;
  originalQuote: string;
  howItFlips: string;
  span: VerifiedSpan | null;
}

export interface SwapPayload {
  parodyDisclaimer: string;
  source: {
    text: string;
    author: string;
    title: string | null;
    kind: string;
    url: string | null;
  };
  targetFramework: string;
  originalStance: string;
  cadenceNotes: string;
  preservedMoves: SwapMove[];
  verification: {
    totalSpans: number;
    verifiedSpans: number;
  };
  axiomFlips: Array<{ original: string; swapped: string }>;
  fractureNote: string;
  dogmaticonVerdict: string;
  parodyIdentity: {
    archetypeTitle: string;
    displayName: string;
    handle: string;
    bio: string;
    visualConcept: string;
  };
  swappedTake: string;
  art: {
    imageDataUrl: string | null;
    model: string | null;
    note: string | null;
    palette?: { bg: string; accent: string; ink: string; motif?: string };
  };
  modelUsed: string | null;
}

export interface XrayAnalysis {
  schemaVersion: string;
  title: string;
  source: {
    text: string;
    author: string | null;
    work: string | null;
    context: string | null;
  };
  summary: string | null;
  rhetoricalFrame: {
    stance: string | null;
    audience: string | null;
    ironyOrRegister: string | null;
  };
  before: Array<{
    id: string;
    claim: string;
    nodeType: string;
    provenance: 'explicit_in_text' | 'reconstructed_assumption';
    epistemicStatus: string;
    span: VerifiedSpan | null;
  }>;
  steps: Array<{
    order: number;
    operator: string;
    target: string;
    transformation: string;
    rationale: string | null;
    span: VerifiedSpan | null;
  }>;
  after: Array<{
    id: string;
    claim: string;
    nodeType: string;
    provenance: 'explicit_in_text' | 'reconstructed_assumption';
    epistemicStatus: string;
    span: VerifiedSpan | null;
  }>;
  stoppingCondition: {
    mode: string | null;
    rule: string | null;
    bedrock: string | null;
  };
  competingReading: {
    summary: string;
    alternativeOperators: string[];
    whyUncertain: string | null;
  } | null;
  verification: {
    totalSpans: number;
    verifiedSpans: number;
    unverifiedCount: number;
    unverifiedQuotes: string[];
  };
}

export interface SpectrumPayload {
  rubricVersion: string;
  archetypeTag: string;
  deterministicMetrics: {
    evidenceGrounding: { verified: number; total: number; ratio: number | null };
    premiseExplicitness: { explicit: number; total: number; ratio: number | null };
    operatorChain: string[];
    operatorFamilies: Record<string, number>;
    stoppingMode: string | null;
  };
  rubricScores: {
    epistemicRigidity: RubricDimensionScore;
    rhetoricalHeat: RubricDimensionScore;
    axiomVisibility: RubricDimensionScore;
  };
  verifiedTextualSignals: {
    explicitPremises: Array<{ claim: string; quote: string | null; start: number | null; end: number | null }>;
    verifiedMoves: Array<{ operator: string; label: string; quote: string; transformation: string }>;
    explicitConclusions: Array<{ claim: string; quote: string }>;
  };
  inferredInterpretations: {
    philosophicalAffinities: string[];
    valuePriorities: string[];
    rhetoricalMoves: string[];
    hiddenAxioms: string[];
    competingInterpretations: string[];
  };
  verdict: string;
}

export interface CrucibleRun {
  lensId: string;
  lensName: string;
  tradition: string;
  initialDiagnosis: string;
  operatorMoves: Array<{ operator: string; step: string }>;
  transformedJudgment: string;
  concreteAction: string;
  stoppingPoint: string;
  blindSpotOnThisCase: string;
}

export interface CruciblePayload {
  title: string;
  dilemma: string;
  contrastSummary: string;
  dogmaticonVerdict: string;
  runs: CrucibleRun[];
  modelUsed?: string | null;
}

export interface DogmaticonRecord {
  slug: string;
  kind: 'swap' | 'xray' | 'crucible';
  curated: boolean;
  visibility: 'private' | 'public';
  title: string;
  category: string;
  createdAt: string;
  swap?: SwapPayload;
  analysis?: XrayAnalysis;
  spectrum?: SpectrumPayload;
  crucible?: CruciblePayload;
  ir?: BeliefIr | null;
  worldviewMix?: WorldviewMix | null;
  transform?: TransformResult | null;
  compactReply?: string | null;
  socialReply?: SocialReplyBundle;
  modelUsed?: string | null;
}

export interface BudgetStatus {
  dayKey: string;
  monthKey: string;
  dailySpentCents: number;
  dailyBudgetCents: number;
  dailyRemainingCents: number;
  dailyRequests: number;
  monthlySpentCents: number;
  monthlyBudgetCents: number;
  monthlyRemainingCents: number;
  monthlyRequests: number;
  ipDailyLimit: number;
  ipRemaining: number | null;
  hostedInferenceAvailable: boolean;
}

export interface ByokSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface BeliefAxiom {
  id: string;
  claim: string;
  provenance: 'explicit_in_text' | 'reconstructed_assumption';
  evidenceTier?: 'verbatim' | 'explicit' | 'inferred';
  quote: string | null;
  span: VerifiedSpan | null;
}

export interface BeliefValue {
  key: string;
  label: string;
  weight: number;
  polarity: 'promote' | 'subordinate';
  quote: string | null;
  span: VerifiedSpan | null;
}

export interface BeliefOperator {
  order: number;
  op: string;
  label: string;
  family: string;
  target: string;
  effect: string;
  quote: string | null;
  span: VerifiedSpan | null;
}

export interface BeliefIr {
  schemaVersion: string;
  title: string;
  summary: string | null;
  verdict: string | null;
  source: {
    text: string;
    author: string | null;
    url: string | null;
    hadImage: boolean;
  };
  axioms: BeliefAxiom[];
  values: BeliefValue[];
  operators: BeliefOperator[];
  constraints: string[];
  verification: {
    totalSpans: number;
    verifiedSpans: number;
    groundingRatio: number | null;
  };
}

export interface WorldviewClash {
  key: string;
  label: string;
  passagePolarity: 'promote' | 'subordinate';
  traditionPolarity: 'promote' | 'subordinate';
  conflict: number;
}

export interface WorldviewOpposite {
  id: string;
  name: string;
  shortName: string;
  color: string;
  tagline: string;
  oppositionScore: number;
  clashingValues: WorldviewClash[];
}

export interface WorldviewMatch {
  id: string;
  name: string;
  shortName: string;
  color: string;
  tagline: string;
  percent: number;
  rawScore: number;
  matchedValues: Array<{
    key: string;
    label: string;
    polarity: 'promote' | 'subordinate';
    contribution: number;
  }>;
  clashingValues?: WorldviewClash[];
  matchedOperators: string[];
}

export interface WorldviewComposition {
  baseId: string;
  baseName: string;
  secondaryId: string | null;
  secondaryName: string | null;
  extraTraits: Array<{
    key: string;
    label: string;
    polarity: 'promote' | 'subordinate';
  }>;
  divergentTraits: WorldviewClash[];
  summary: string;
}

export interface WorldviewMix {
  method: string;
  fitStrength?: 'strong' | 'moderate' | 'weak' | 'none';
  isWeakMatch?: boolean;
  diagnosticNote?: string | null;
  signalEngine?: string;
  ironyFlag?: boolean;
  ironyProb?: number;
  composition?: WorldviewComposition | null;
  matches: WorldviewMatch[];
  opposites?: WorldviewOpposite[];
  note: string;
}

export interface QuotaStatus {
  mode: 'anonymous' | 'user';
  limit: number;
  used: number;
  remaining: number;
  anonFreeLimit?: number;
  userDailyLimit?: number;
  requiresLogin: boolean;
}

export interface MeStatus {
  user: {
    uid: string;
    email: string | null;
    name: string | null;
    picture: string | null;
  } | null;
  isAdmin: boolean;
  quotas?: {
    anonFreeLimit: number;
    userDailyLimit: number;
  };
  authEnabled: boolean;
  quota: QuotaStatus;
}

export interface TransformResult {
  instruction: string;
  targetLens: string;
  transformedText: string;
  keptOperators: string[];
  axiomFlip: {
    from: string;
    to: string;
  } | null;
  fractureNote: string | null;
  verdict: string | null;
}

export interface ChatResponse {
  mode: 'parse' | 'transform' | 'followup';
  reply: string;
  ir: BeliefIr | null;
  worldviewMix: WorldviewMix | null;
  transform?: TransformResult | null;
  compactReply: string | null;
  slug?: string | null;
  accessToken?: string | null;
  visibility?: 'private' | 'public' | null;
  shareUrl?: string | null;
  suggestedFollowups: string[];
  model: string | null;
  usage: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
  quota: QuotaStatus;
}

export interface UsageBucket {
  requests: number;
  errors: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCents: number;
  signedInRequests: number;
  anonymousRequests: number;
  byokRequests: number;
}

export interface AdminOverview {
  totals: {
    today: UsageBucket;
    last7d: UsageBucket;
    last30d: UsageBucket;
    allTime: UsageBucket;
  };
  userCount: number;
  models: Array<{
    model: string;
    requests: number;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens: number;
    estimatedCents: number;
  }>;
  users: Array<{
    uid: string;
    email: string | null;
    display_name: string | null;
    role: string;
    run_count: number;
    prompt_tokens: number;
    completion_tokens: number;
    estimated_cents: number;
    created_at: string;
    last_seen_at: string;
  }>;
  recentEvents: Array<{
    id: number;
    uid: string | null;
    email: string | null;
    endpoint: string;
    model: string | null;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    estimated_cents: number;
    is_byok: number;
    status: number;
    error_message: string | null;
    created_at: string;
  }>;
  budget: BudgetStatus;
  quotas?: {
    anonFreeLimit: number;
    userDailyLimit: number;
  };
  authEnabled: boolean;
}
