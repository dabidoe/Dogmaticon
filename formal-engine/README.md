# philomath-lab

**PHILOMATH (v0.2)** is a research library for representing, executing, comparing, and testing philosophical transformations as typed semantic-graph rewriting systems.

> **Scope notice:** This is an experimental formal research library, not a persona chatbot, psychometric instrument, or metaphysical claim about consciousness or souls.

## What Is Implemented (Milestones 1–3) vs. Proposed

| Component | Status | Notes |
|---|---|---|
| Typed Pydantic v2 schemas (`SourceRecord`, `EvidenceSpan`, `SemanticGraph`, `RhetoricalFrame`, `TransitionHypothesis`, `PhilosophicalTransition`, `PhilosophicalConstitution`) | **Implemented (M1)** | Offline, strict validation, preserves `null` unknowns and competing hypotheses |
| Graph validation & canonical semantic hashing (`philomath.graph`) | **Implemented (M1)** | Rejects dangling edges, verifies half-open Unicode codepoint `EvidenceSpan`s against source text, NetworkX export, ID-independent state hashing |
| Deterministic typed operators (`philomath.operators`) | **Implemented (M1)** | `NEGATE` (logical), `DOUBT` & `SUSPEND` (epistemic), `DECOMPOSE` & `DEPENDENCY_TRACE` (structural), `DECOUPLE` & `CONTEXTUALIZE` (relational), `REVALUE` (evaluative), `PERSPECTIVE_SHIFT` (perspectival); pure functions with trace records |
| Deterministic rewrite-policy runtime (`philomath.runtime`) | **Implemented (M1)** | `GraphPattern` matcher, partial-order rule precedence, `halt_as_conflict` / `branch` / `deterministic_tiebreak`, canonical cycle detection, activation preconditions, `do(V=v)` formal intervention, and $\Phi_A \oplus \Phi_B$ static conflict detection |
| Corpus schema, blind export & annotation protocol (`philomath.corpus`, `docs/ANNOTATION_PROTOCOL.md`) | **Implemented (M2)** | JSONL corpus loader/validator, sampling provenance, translation groups, falsification controls, blind-export stripping author/work/context |
| Inter-annotator agreement & diagnostics (`philomath.metrics`) | **Implemented (M2)** | Exact nominal Krippendorff's $\alpha$, span-overlap node/edge graph F1, blind-vs-contextual $\Delta_o$, translation variance $V_T(o)$, falsification FP rate, common-support Jensen-Shannon distance |
| Strict structured-output extraction adapter & offline baseline (`philomath.extract`) | **Implemented (M2)** | Provider-agnostic `ExtractionBackend` protocol, deterministic `RuleBasedBaselineBackend`, strict Pydantic/offset validation with reproducible `ExtractionRunRecord` |
| Corpus-level MDL codebook & held-out evaluation (`philomath.mdl`) | **Implemented (M3)** | Explicit `MDLCodebook` ($L(\Phi) + L(D \mid \Phi)$ in bits), exact graph residual edit cost, null-baseline comparison, and independent held-out exact-match/edit evaluation |
| Synthetic constitution recovery, equivalence classes & EIG probe selector (`philomath.recovery`) | **Implemented (M3)** | Seeded synthetic agent generator, candidate lattice recovery, explicit `EquivalenceClass` reporting, and Expected Information Gain (`select_discriminating_scenario`) for splitting competing constitutions |
| CLI & synthetic fixtures (`philomath.cli`, `fixtures/`) | **Implemented (M1–M3)** | `validate`, `transform`, `execute`, `check-constitution`, `blind-export`, `evaluate-agreement`, `extract`, `evaluate-mdl`, `recover-demo` |
| Offline `pytest` test suite (`tests/`) | **Implemented (M1–M3)** | Zero network or external API calls |
| Human-annotated PSA-10 dataset & external LLM provider adapters | **Proposed (M2b+)** | Requires human annotation runs and passing Krippendorff's $\alpha \ge 0.67$ gate first |
| MBSHIN schema adapter, historical benchmarks, Mirror prototype | **Proposed (M5–M7)** | Strictly decoupled from M1–M3 core; no proprietary MBSHIN code included |

## Quickstart

```bash
cd philomath-lab
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# Run the offline test suite
pytest
```

## CLI Usage

```bash
# Validate a PhilosophicalTransition fixture (including EvidenceSpan offsets & graph integrity)
philomath validate fixtures/transitions/pleasure_decouple_revalue.json

# Apply a deterministic operator to a fixture graph
philomath transform fixtures/transitions/cogito_doubt.json --operator DOUBT --target n_sensory --hypothesis h1

# Execute a PhilosophicalConstitution against a fixture's pre-graph
philomath execute fixtures/transitions/pleasure_decouple_revalue.json fixtures/constitutions/revaluator_policy.json --hypothesis h1

# Run static conflict analysis on a constitution (or compose two constitutions)
philomath check-constitution fixtures/constitutions/conflicting_policy.json
philomath check-constitution fixtures/constitutions/skeptic_doubt_suspend.json --compose fixtures/constitutions/revaluator_policy.json
```

## Unresolved Mathematical Assumptions

See [RESEARCH.md](./RESEARCH.md) §6 for the full list. In brief:
1. MDL compression scores depend on the chosen codebook; M1 implements deterministic transitions and execution, not a canonical MDL encoder.
2. Graph alignment across independent annotators (especially for reconstructed premises) requires an explicit M2 protocol.
3. Value interventions (`intervene_value`, modeling $do(V=v)$) measure formal consequences *within the constitution model $\Phi$*, not empirical causal truth about a historical author.
4. `GraphPattern` in M1 matches deterministically over typed nodes, edges, epistemic attributes, and controlled domain tags; raw prose parsing is deferred to the M2 compiler layer.
