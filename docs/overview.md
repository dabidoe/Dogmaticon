# Dogmaticon

**What if belief systems were programmable?**

Dogmaticon is an open-source belief compiler and ideological X-ray. Drop in any post, quote, link, or screenshot and Dogmaticon compiles it into a structured **Belief Intermediate Representation (IR)**, computes a deterministic worldview breakdown, and lets you transform its axioms while keeping the speaker's exact logic and cadence intact.

## Two Core Primitives (Web & `@dogmaticon` Bot)

1. **ANALYZE (default):** Paste a post/link/screenshot (or reply `@dogmaticon`) → extract verified explicit axioms, unspoken assumptions, canonical values, and cognitive operators → compute a deterministic worldview mix (*"55% Founder-VC · 30% Stoic · 15% Work Ethic"*) + a ≤280-character verdict with a `/s/:slug` receipts link.
2. **TRANSFORM (`@dogmaticon make this into a communist manifesto`):** Hold the passage's cognitive operators and rhetorical cadence constant while transplanting its axioms into **any** target worldview or genre (*Communist Manifesto*, *Corporate HR Email*, *Medieval Papal Bull*, *Stoic Meditation*, *Agape Lens*).

## Core Principles

- **No LLM-invented percentages:** The `"This post is..."` breakdown is computed deterministically (`scoreWorldviewMix` in `web/shared/beliefIr.js`) from canonical value cosine similarity (80%) and cognitive operator overlap (20%) against editable worldview models.
- **Verified receipts over hand-waving:** Every explicit quote span is checked deterministically against the raw text via `verifyQuoteSpan`. Unverified quotes are automatically downgraded from `explicit_in_text` to `reconstructed_assumption`.
- **Tiered low-cost inference + hard spend caps:** Fast structured Belief IR parsing routes to a cheap/free tier (`JEV_*`), while creative transforms route to Meta Muse (`muse-ember-1.0` / `muse-spark-1.0`), protected by daily/monthly spend limits, a Firebase login gate, and BYOK bypass.
- **Private by default:** User runs default to `private` with creator-only visibility toggles before public `/s/:slug` sharing.
