# Deterministic Worldview Scoring & Verification Spec

Dogmaticon **never** asks an LLM to invent percentages like *"78% Stoic, 22% Marxist."* Instead, percentages are computed deterministically from the verified **Belief IR v1** (`web/shared/beliefIr.js`).

## 1. Deterministic Worldview Mix (`scoreWorldviewMix`)

1. The LLM parser (`tier: 'fast'`) extracts:
   - **Canonical Values** from the 18-value coordinate system (`web/shared/worldviews.js`), each with a polarity (`promote` = `+weight`, `subordinate` = `-weight`, `weight ∈ [0.1, 1.0]`).
   - **Cognitive Operators** actually performed by the passage from the [12-operator taxonomy](operators.md).
2. For each editable worldview model $W$ in `web/shared/worldviews.js`:
   $$\text{score}(\text{IR}, W) = 0.80 \cdot \max\bigl(0, \cos(\text{IR.values}, W.\text{values})\bigr) + 0.20 \cdot \text{overlap}(\text{IR.operators}, W.\text{operators})$$
   *(Operator overlap only counts when value cosine similarity is $> -0.05$ so opposing worldviews never get spurious credit.)*
3. The top 3 worldviews with strictly positive scores (`rawScore > 0.05`) are normalized to integer percentages summing to 100%, and every bar displays the exact `matchedValues` that contributed to its score.

## 2. Deterministic Quote-Span Verification

Every `explicit_in_text` axiom, value, or operator quote is checked against the raw source text via `verifyQuoteSpan` (`web/shared/schema.js`):
- **Verified:** Exact or normalized Unicode substring match → keeps `explicit_in_text` provenance and character offsets.
- **Unverified / Fabricated:** Automatically downgraded to `reconstructed_assumption` so the UI never presents an LLM paraphrase as a verbatim quote.

## 3. Legacy 1–5 Rubric Scales (`web/shared/spectrum.js`)

The v1 `/api/xray` endpoint retains the 1–5 integer rubric scales (`Epistemic Rigidity`, `Rhetorical Heat`, `Axiom Visibility`) for compatibility with `formal-engine/` JSONL exports (`/api/export.jsonl`).
