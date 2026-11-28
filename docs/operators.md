# The 12 Cognitive Operators

Dogmaticon inherits its 12-operator reasoning taxonomy directly from the PHILOMATH / MBSHIN framework (`web/shared/schema.js`):

| Operator | Family | Formal Effect | Plain-English Move |
|---|---|---|---|
| `DOUBT` | Epistemic | `asserted → questioned` | Suspends certainty without asserting the negation. |
| `SUSPEND` | Epistemic | `asserted/questioned → suspended` | Withholds judgment entirely (*epoché*) under balanced evidence. |
| `RECURSE` | Epistemic | `Op(X) → Op(Op(X))` | Turns a critique or criterion back onto itself. |
| `NEGATE` | Logical | `P → ¬P` | Flips the truth polarity of a proposition directly. |
| `DECOMPOSE` | Structural | `X → {X₁, X₂, …}` | Splits a conflated concept into distinct constituent parts. |
| `DEPENDENCY_TRACE` | Structural | `X → X depends_on Y` | Exposes hidden preconditions or causal chains a claim silently relies on. |
| `ABSTRACT` | Structural | `instance x → universal P` | Elevates a concrete case into a general law or principle. |
| `DECOUPLE` | Relational | `(A → B) → contested` | Breaks a taken-for-granted implication without claiming logical impossibility. |
| `CONTEXTUALIZE` | Relational | `∀x P(x) → P(x) within C` | Restricts a universal claim to its historical or situational domain. |
| `REVALUE` | Evaluative | `val(X) → val′(X)` | Inverts or transforms the moral/aesthetic polarity of a value. |
| `PERSPECTIVE_SHIFT` | Perspectival | `view(self) → view(other)` | Reframes a claim from another observer, scale, or vantage point. |
| `RECONCILE` | Synthetic | `A ⊥ B → conditional scope` | Resolves tension by explicit conditional scoping rather than mushy averaging. |
