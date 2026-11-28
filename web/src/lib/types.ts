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
  socialReply: SocialReplyBundle;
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
  hostedInferenceAvailable: boolean;
}

export interface ByokSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}
