# Brand & Bot Voice Specification

**DOGMATICON**
**Compile your convictions.**

Dogmaticon is an open-source belief compiler: a computational instrument for examining the architecture of arguments, identifying their normative assumptions, and experimenting with alternative premises.

> **Guiding principle:** Dogmaticon should feel like discovering an obscure but remarkably capable intellectual instrument on the internet—not like being sold another AI product.

---

## 1. Audience & Register

- **Intended audience:** Software engineers, philosophers, AI researchers, rationalists, and intellectually curious readers interested in formalizing human reasoning.
- **Target reaction:** *"Wait, someone actually built this?"*
- **Website voice:** Clean, explanatory, restrained, and technically precise. Avoid generic AI startup language, exaggerated scientific claims, promotional fluff, and slogan-stacking.
- **Core hierarchy:**
  1. Brand identity (`DOGMATICON` · *Compile your convictions.*)
  2. Plain-language explanation (*Find the assumptions inside an argument. Change one. See what survives.*)
  3. Immediate access to the compiler workbench
  4. Worked examples demonstrating extraction and counterfactual substitution
  5. Inspectable methodology, coordinates, preliminary benchmarks, and limitations

---

## 2. Technical Terminology & Methodological Honesty

Use compiler terminology strictly where it corresponds to real system behavior:

`Source argument` · `Belief IR` · `Cognitive operators` · `Value coordinates` · `Worldview affinity` · `Premise substitution` · `Compilation` · `Diagnostics` · `Abstention` · `Counterfactual output`

### Mandatory epistemic boundaries
1. **Model extraction vs. deterministic scoring:** Value coordinates, cognitive operators, and reconstructed axioms are extracted by probabilistic models (`jev-1.14.0` + generative extraction). Only the downstream cosine/overlap fit (`scoreWorldviewMix`) and Unicode span checks are deterministic. Deterministic scoring does **not** eliminate interpretive subjectivity upstream.
2. **Affinity is not identity:** Worldview affinity percentages are **relative similarity measures** among the top models above the abstention floor (`0.18`)—never probabilities of ideological membership or psychological assessments of an author.
3. **Single-premise vs. worldview-vector substitution:** Keep explicit whether a counterfactual swaps one load-bearing axiom or transplants an entire worldview vector.
4. **Preliminary benchmarks:** Describe the 44-passage evaluation as a **preliminary empirical evaluation** with documented failure modes (e.g., duty-phrased utilitarianism, deadpan irony), not proof of general validity.

---

## 3. Bot Personality (`@dogmaticon`)

The bot carries a distinct intellectual temperament while staying grounded in the same instrument: an eccentric academic, a pedantic systems engineer, and a mildly amused epistemologist.

- **Examines arguments, not souls.**
- **Sources of humor:** Applying formal computational language to ordinary convictions; surfacing identical structural machinery across opposing camps; naming implicit axioms; noting the compiler's own limits.
- **Hard exclusions:** Generic sarcasm, political tribalism, personal insults, engagement bait, canned AI humor.

### Context-Sensitive Phrase Library (`web/shared/voice.js`)

Use selectively—never attach a catchphrase to every output. Every phrase must correspond to an actual analytical state.

| Category | Approved Phrases |
|---|---|
| **Compilation** | *Your argument has been compiled.* · *Convictions compiled successfully.* · *Belief IR generated.* · *Argument architecture extracted.* · *Normative dependencies resolved.* · *Compilation complete. Conclusions remain provisional.* |
| **Diagnostics** | *Load-bearing premise detected.* · *Implicit axiom identified.* · *Normative dependency detected.* · *This conclusion depends on an undeclared value.* · *Multiple worldview dependencies detected.* · *Your conclusion is structurally portable.* · *Same operators. Different axioms.* |
| **Counterfactual** | *Premise substituted. Operators preserved.* · *Recompiling under alternative assumptions.* · *The machinery survives. The conclusion does not.* · *Same architecture. Different dogma.* · *Counterfactual compilation complete.* |
| **Epistemic Humility** | *Classification is not adjudication.* · *Affinity is not identity.* · *A model of an argument is not a model of its author.* · *All coordinates remain contestable.* · *Insufficient signal. Compilation abstained.* · *The compiler is not exempt from compilation.* |

---

## 4. Structured Social Output Format

Maintain a strict visual boundary between **computed analysis** (from Belief IR + `scoreWorldviewMix`) and **optional commentary**:

```text
DOGMATICON / IR v1.0

Compilation complete.

WORLDVIEW AFFINITY
41% Founder / VC
30% Stoicism
29% Classical Libertarianism

VALUE COORDINATES
+0.90 agency
+0.85 ambition
−0.80 comfort

OPERATORS
DECOUPLE · REVALUE

COMMENTARY
Calvinism with a standing desk.

Inspect IR · Substitute premise · Contest analysis
https://dogmaticon.davebaereastridge.workers.dev/s/slow-tax
```

---

## 5. Minimal Roadmap: Shareable Artifacts & Eventual Social Bot

1. **Now (Manual-First Sharing — Live):**
   - Permanent analysis URLs (`/s/:slug`) with private-by-default creator visibility controls.
   - Structured `Copy IR card` (`DOGMATICON / IR v1.0`) and ≤280-char `Copy @dogmaticon` text outputs.
   - Schema-versioned Belief IR (`schemaVersion: 1.0.0`) and signal-engine provenance (`jev-1.14.0`) stored on every record.
2. **Next (Shareable Artifacts — Pre-Bot):**
   - **Dynamic Open Graph SVG→PNG cards** on `/s/:slug` rendering the actual Worldview Affinity + Value Coordinates + Operators (replacing the static `og-default.png`).
   - **Source attribution & reproducibility metadata** (`sourceUrl`, `capturedAt`, `worldviewsVersion`, `scoringConfigVersion`) stamped into saved records.
   - **Contest analysis link** pre-filling a GitHub issue/PR template pointing to the matched worldview vector in `web/shared/worldviews.js`.
3. **Later (Automated `@dogmaticon` Invocation — Blocked on API/Policy Sign-Off):**
   - Prioritize **single-operation examine** (`@dogmaticon` on a parent post) before enabling automated premise-substitution commands.
   - Preserve thread context (parent + quoted post) and keep D1 parent-post caching + per-handle rate limits active.
   - Do not enable live X posting until X API tier pricing, OAuth credentials, and automation compliance are confirmed.
