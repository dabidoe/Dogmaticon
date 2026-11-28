# Dogmaticon

**Remix the architecture of belief.**

Dogmaticon is an open-source analytical and editorial instrument for dissecting how arguments actually work:

1. **Perspective Swap:** Paste a tweet, article, or classical quote → hold the speaker's cognitive moves and rhetorical cadence constant → flip only the axioms (*Marcus Aurelius → Silicon Valley VC*, *Diogenes → LinkedIn Thought Leader*, *Napoleon → Marxist-Leninist*, *Red ⇄ Blue*).
2. **Take X-Ray + Rubric Spectrum:** Deconstruct any passage into verified reasoning moves, strictly separating **explicit textual evidence** (with deterministic Unicode character-offset verification) from **inferred assumptions**, and score it on a published 1–5 rubric — zero arbitrary LLM percentages.
3. **`@dogmaticon` Compact Social Replies:** Every analysis renders a ready-to-copy ≤280-character reply card with a dry, memorable, occasionally satirical verdict and a link to the full receipts — designed for manual testing and publishing before any social platform bot integration.

## Core Principles

- **Verified receipts over hand-waving:** Every claimed quote span is checked deterministically against the raw text. Unverified quotes are automatically downgraded from `explicit_in_text` to `reconstructed_assumption`.
- **No arbitrary LLM percentages:** Numerical scores are either exact deterministic counts/ratios or integers `1..5` anchored to written rubric criteria.
- **Unmistakable satire, never forged screenshots:** Perspective Swap editorial cards carry an unremovable parody masthead and stylized risograph illustration art — never fake social-network screenshots or photorealistic deepfakes.
- **Private by default + hard global spend limit:** User runs default to `private` with creator-only visibility toggles, and hosted inference enforces hard daily & monthly global spending caps (with BYOK bypass).
