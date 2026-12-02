/**
 * Plain-English labels and everyday explainers for Dogmaticon's UI.
 *
 * Keep formal ontology IDs (`REVALUE`, `DEPENDENCY_TRACE`, etc.) in the
 * underlying Belief IR and `/method`, while presenting clear, jargon-free
 * explanations to readers in `?` hover/tap overlays.
 */

export interface PlainTermInfo {
  label: string;
  formalLabel: string;
  explainer: string;
}

export const PLAIN_OPERATORS: Record<string, PlainTermInfo> = {
  DOUBT: {
    label: 'Questions certainty',
    formalLabel: 'Doubt',
    explainer: 'Casts doubt on a claim without saying it is outright false.',
  },
  SUSPEND: {
    label: 'Holds off judgment',
    formalLabel: 'Suspend',
    explainer: 'Refuses to pick a side when the case is not settled.',
  },
  NEGATE: {
    label: 'Reverses the claim',
    formalLabel: 'Negate',
    explainer: 'Flips a statement into its direct opposite.',
  },
  DECOMPOSE: {
    label: 'Splits a bundle apart',
    formalLabel: 'Decompose',
    explainer: 'Breaks one bundled idea into separate pieces so each can be judged on its own.',
  },
  DEPENDENCY_TRACE: {
    label: 'Ties claim to a cause',
    formalLabel: 'Dependency Trace',
    explainer: 'Points to a condition or cause the conclusion relies on to hold up.',
  },
  DECOUPLE: {
    label: 'Breaks a link',
    formalLabel: 'Decouple',
    explainer: 'Argues that two things people treat as inseparable do not actually have to go together.',
  },
  CONTEXTUALIZE: {
    label: 'Limits the scope',
    formalLabel: 'Contextualize',
    explainer: 'Says a sweeping rule only really applies in a specific time, place, or situation.',
  },
  REVALUE: {
    label: 'Flips what counts as good',
    formalLabel: 'Revalue',
    explainer: 'Turns something usually seen as good into a flaw, or a flaw into a virtue (like calling comfort a tax).',
  },
  PERSPECTIVE_SHIFT: {
    label: 'Changes the vantage point',
    formalLabel: 'Perspective Shift',
    explainer: 'Looks at the same situation through someone else’s eyes or from a wider scale.',
  },
  ABSTRACT: {
    label: 'Turns a case into a rule',
    formalLabel: 'Abstract',
    explainer: 'Zooms out from one example to state a general law.',
  },
  RECURSE: {
    label: 'Turns the rule on itself',
    formalLabel: 'Recurse',
    explainer: 'Applies an argument’s own standard back onto itself to see if it holds up.',
  },
  RECONCILE: {
    label: 'Resolves a clash by scope',
    formalLabel: 'Reconcile',
    explainer: 'Shows how two clashing ideas can both hold true under different conditions.',
  },
};

export const PLAIN_VALUES: Record<string, string> = {
  agency: 'Taking ownership and acting to shape your own outcomes.',
  ambition: 'Pushing for greatness, mastery, or outsized achievement.',
  autonomy: 'Being free from outside control, rules, or needing permission.',
  beauty: 'Craft, elegance, harmony, and aesthetic care.',
  comfort: 'Ease, peace of mind, and avoiding needless pain or toil.',
  community: 'Belonging, local ties, and shared life with others.',
  duty: 'Sticking to your obligations, role, or moral responsibilities.',
  equality: 'Fairness, equal standing, and narrowing gaps between people.',
  growth: 'Expansion, progress, and building more over time.',
  honor: 'Reputation, courage, and living up to a proud standard.',
  justice: 'Righting wrongs, accountability, and giving people their due.',
  mercy: 'Compassion, forgiveness, and softening harsh judgment.',
  order: 'Stability, clear rules, and predictable structure.',
  security: 'Safety from ruin, loss, chaos, or sudden shocks.',
  solidarity: 'Standing together and sharing risk with the vulnerable.',
  tradition: 'Inherited wisdom, continuity, and what has stood the test of time.',
  truth: 'Facing reality honestly and rejecting comforting illusions.',
  virtue: 'Good character, self-restraint, and doing right for its own sake.',
};

export const PLAIN_EVIDENCE_TIERS = {
  verbatim: {
    label: 'Quoted',
    explainer: 'Pulled word-for-word from the passage.',
    color: 'border border-[#d4d4d8] bg-[#f4f4f5] text-[#0a0a0a]',
  },
  explicit: {
    label: 'Stated',
    explainer: 'Said directly in the passage and summarized here in plain words.',
    color: 'border border-[#e4e4e7] bg-white text-[#3f3f46]',
  },
  inferred: {
    label: 'Unstated',
    explainer: 'Never said out loud, but the argument quietly depends on it.',
    color: 'border border-[#e4e4e7] bg-[#fafafa] text-[#52525b]',
  },
} as const;

export function getPlainOperator(opId: string, fallbackLabel?: string, fallbackDesc?: string): PlainTermInfo {
  const key = String(opId || '').trim().toUpperCase();
  if (PLAIN_OPERATORS[key]) return PLAIN_OPERATORS[key];
  return {
    label: fallbackLabel || key || 'Reasoning move',
    formalLabel: fallbackLabel || key || 'Move',
    explainer: fallbackDesc || 'A structural move the passage uses to make its point.',
  };
}

export function getPlainValueExplainer(key: string, fallbackDesc?: string): string {
  const k = String(key || '').trim().toLowerCase();
  return PLAIN_VALUES[k] || fallbackDesc || 'A value the passage elevates or pushes down.';
}

export function formatFitBand(rawScore: number): { label: string; tone: string } {
  if (rawScore >= 0.48) return { label: 'Strong echo', tone: 'text-[#0a0a0a]' };
  if (rawScore >= 0.28) return { label: 'Moderate echo', tone: 'text-[#3f3f46]' };
  return { label: 'Loose echo', tone: 'text-[#71717a]' };
}
