# Belief IR & Empirical Worldview Calibration

Dogmaticon compiles natural-language posts, quotes, links, and screenshots into an inspectable **Belief Intermediate Representation (IR v1)** (`web/shared/beliefIr.js`) rather than relying on opaque LLM "vibes."

## 1. Belief IR v1 Schema

Every analyzed passage produces a typed JSON payload:

- **`axioms[]`** — Foundational premises. Every `explicit_in_text` axiom must pass deterministic Unicode substring verification (`verifyQuoteSpan` in `web/shared/schema.js`); unverified quotes are automatically downgraded to `reconstructed_assumption`.
- **`values[]`** — Signed weights across the **18 canonical values** (`agency`, `ambition`, `autonomy`, `beauty`, `comfort`, `community`, `duty`, `equality`, `growth`, `honor`, `justice`, `mercy`, `order`, `security`, `solidarity`, `tradition`, `truth`, `virtue`), each marked `promote` (`+w`) or `subordinate` (`-w`).
- **`operators[]`** — Active reasoning moves from the [12-operator taxonomy](operators.md).
- **`constraints[]`** — Conclusions or postures explicitly ruled out (e.g. `reject(waiting_for_permission)`).

## 2. 13 Empirically Calibrated Worldviews

Worldview models live in `web/shared/worldviews.js` and are open to community PRs. Rather than guessing weights by hand, Dogmaticon calibrates and audits them using a **44-passage primary-source corpus** (`web/tests/fixtures/worldview-corpus.json`) split into calibration, held-out, and non-ideological negative controls.

### Latest Benchmark (`jev-1.14.0`, offline harness `web/tests/eval-worldviews.mjs`)

| Metric | Score |
|---|---|
| **Held-Out Top-1 Accuracy** (real verbatim primary sources) | **85%** (11/13) |
| **Calibration Top-1 / Top-2** | **81%** / **96%** |
| **Negative-Control False Positive Rate** (grocery list, weather, recipe, logs) | **0%** (0/5) |
| **Max Pairwise Worldview Cosine** (separability across all 13 models) | **0.786** (0 collinear pairs > 0.80) |
| **Counterfactual Flip** (Software EULA → Communist Manifesto) | `100% Institutional Legalism` → `43% Marxism / Class Struggle` |

Re-run the entire evaluation offline for `$0` anytime:

```bash
node web/tests/eval-worldviews.mjs
```
