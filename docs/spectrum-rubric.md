# Spectrum & Scoring Rubric

Dogmaticon refuses arbitrary LLM-generated percentages (such as *"78% Stoic, 22% Marxist"*). Every number displayed in a Spectrum card is either a **deterministic formula** computed from verified data or an **explicit 1–5 integer** anchored to a published criterion.

## 1. Deterministic Metrics

| Metric | Formula | Notes |
|---|---|---|
| **Evidence Grounding** | `verifiedSpans / totalClaimedSpans` | Exact/normalized Unicode substring check against raw source text. `null` if zero spans claimed. |
| **Premise Explicitness** | `explicitPremises / totalPremises` | Fraction of entering premises backed by verified verbatim text rather than inferred reconstruction. |
| **Operator Family Profile** | Exact count per family | Tallied across `epistemic`, `structural`, `relational`, `evaluative`, `perspectival`, `logical`, `synthetic`. |

## 2. Anchored 1–5 Rubric Scales

Any out-of-range value, float, or percentage returned by a model is **rejected and stored as `null`** (`web/shared/spectrum.js`).

### Epistemic Rigidity (`1`–`5`)
- **1 (Open / Suspended):** Explicitly withholds final judgment, names ambiguity, or invites falsification.
- **2 (Qualified):** Takes a stance while explicitly scoping conditions or acknowledging exceptions.
- **3 (Assertive):** Argues firmly from a clear frame without pretending rival views are unthinkable.
- **4 (Hard-Edged):** Treats a contested moral or causal premise as self-evident and dismisses dissent.
- **5 (Dogmatic):** Closes off counter-evidence completely; frames disagreement as moral or epistemic defect.

### Rhetorical Heat (`1`–`5`)
- **1 (Clinical):** Cool, neutral, definitional prose with minimal emotional charge.
- **2 (Measured):** Controlled emphasis or calm contrast without personal attack.
- **3 (Pointed):** Deliberate irony, crisp metaphor, or sharp rhetorical contrast.
- **4 (Polemical):** Strong moral urgency, scorn, or combative framing aimed at an opponent.
- **5 (Incendiary):** High-heat outrage, contempt, or tribal alarm dominating the register.

### Axiom Visibility (`1`–`5`)
- **1 (Smuggled):** Key value judgments or causal premises are hidden entirely behind rhetoric.
- **2 (Mostly Implied):** States surface conclusions while leaving its true bedrock standard unstated.
- **3 (Mixed):** Names part of its standard explicitly, but relies on at least one major unstated premise.
- **4 (Mostly Explicit):** Clearly lays out its core value hierarchy with minor background assumptions.
- **5 (Transparent):** Explicitly declares its bedrock principle, trade-off, and stopping rule.

## 3. Verified Text vs. Inferred Interpretations

Every Spectrum card enforces a hard visual and structural boundary:
- **Verified Textual Evidence:** Only `explicit_in_text` premises and operator steps whose quotes pass `verifyQuoteSpan`.
- **Inferred Interpretations:** Philosophical affinities, implied value priority ordering, hidden axioms (`reconstructed_assumption`), stopping rule, and competing interpretations.
