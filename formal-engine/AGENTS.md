# PHILOMATH — Coding Agent Instructions (v0.2)

Build a research library, not a persona chatbot. Read `RESEARCH.md` before implementation. Any external MBSHIN JavaScript is reference material only, not a validated psychological model; do not copy it into this repository without explicit authorization and licensing confirmation.

## Architectural Foundation (v0.2)

1. **Transition-based representation:** A philosophical passage is representable as a transformation between semantic graphs (`PhilosophicalTransition`), not merely a static graph with operator labels. Preserve multiple competing `TransitionHypothesis` candidates, each bundling its own `(pre_graph, operator_trace, post_graph, rhetorical_frame)`. Distinguish `explicit_in_text`, `established_in_prior_passage`, and `annotator_reconstruction` premises.
2. **Constitution as conditional rewrite policy:** Represent a `PhilosophicalConstitution` with ontological/epistemic commitments, context-dependent `ValueRelation`s (`prefers`, `conflicts_with`), typed `RewriteRule`s with deterministic `GraphPattern` triggers and activation `preconditions`, an explicit partial-order `rule_precedence` (never arbitrary priority floats), `stopping_policy`, and `revision_policy`.
3. **Typed operator algebra:** Separate logical, epistemic, structural, relational, evaluative, perspectival, and higher-order operations. Do not assume algebraic properties from English names; establish them through formal definitions and executable tests.
4. **Rhetorical framing:** Separate propositional content, epistemic status, speech act, and rhetorical framing (`literal`, `ironic`, `satire`, `parable`, `thought_experiment`, `paradox`, `apophatic`, `provocation`, `unknown`).
5. **Deterministic execution engine:** Implement deterministic graph rewriting with explicit execution traces, canonical-hash cycle detection, partial-order precedence, explicit conflict policies (`halt_as_conflict`, `branch`, `deterministic_tiebreak`), and clear termination reasons (`CONVERGED`, `SUSPENDED`, `CYCLE_DETECTED`, `CONFLICT`, `EXHAUSTED_RULES`, `STEP_LIMIT_REACHED`).

## Standing Rules

- Unknown is `null` (`None`), never an invented midpoint. Separate authored, observed, inferred, contested, and unknown information.
- Preserve source text, edition, translation, context, attribution, Unicode codepoint evidence offsets (half-open `[start, end)`), and provenance. Separate source claims from interpretations.
- No uncalibrated confidence presented as probability. No arbitrary composite philosophical greatness score.
- Operators must change typed state, not merely label text. Log inputs, outputs, and changes; never silently mutate input graphs or source evidence.
- Separate person state ($S_t$), philosophy ($\Phi$), experience ($X$), judgment ($J$), action ($A$), and language rendering.
- Historical reconstruction must distinguish known facts from counterfactual simulation. Never claim to recover a soul or diagnose a person.
- Use synthetic fixtures first; real personal data requires consent, deletion/export controls, and private storage.
- Record seeds, versions, splits, prompts, cost, and evaluation results when running experiments. Compare against simple baselines; report failures.

## Milestone 1 Acceptance Criteria

1. `pytest` passes completely offline (no external API calls).
2. Schema round-trip preserves `None` unknowns, provenance, rhetorical framing, and competing hypotheses.
3. Invalid graph edges (dangling references) and invalid evidence offsets (bounds or excerpt mismatch) are explicitly rejected.
4. `DOUBT`, `DECOUPLE`, and the M1 typed operator set produce explicit, reproducible state changes with trace records and without mutating inputs.
5. Deterministic rewrite runtime executes constitutions, detects cycles/conflicts/convergence/suspension, supports activation preconditions, $do(V=v)$ interventions, and $\Phi_A \oplus \Phi_B$ static conflict checks.
6. CLI validates, transforms, and executes fixtures.
7. `README.md` clearly explains what is implemented versus proposed and documents unresolved mathematical assumptions.
