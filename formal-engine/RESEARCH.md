# PHILOMATH — Research Proposal v0.2

## 1. Objective

Investigate whether characteristic transformations of experience into belief, value, judgment, and action can be represented, learned, composed, and transferred across artificial agents.

**Central hypothesis (v0.2):** *A philosophical constitution is a conditional system of transformations operating on representations of reality.*

PHILOMATH is an interpretive and computational framework; MBSHIN is an optional, separate personhood representation. Neither establishes consciousness, clinical diagnosis, or access to a metaphysical soul.

## 2. Architectural Shift (0.1 → 0.2)

- **Original MBSHIN:** What characteristics does this person possess?
- **PHILOMATH 0.1:** What intellectual operations does this person employ?
- **PHILOMATH 0.2:** Under what conditions does this person apply particular intellectual operations, what prior representation do those operations transform, and under what conditions is the transformation considered complete?

Accordingly, the primitive analytical object is no longer a static graph with operator labels, but a **philosophical transition** over candidate interpretations:

$$\Phi(x) = \langle \{ H_1, \dots, H_k \}, \Theta, \Gamma \rangle$$

where each `TransitionHypothesis` $H_i$ bundles:
- `pre_graph` ($G_{\text{pre}}$) with explicit provenance (`explicit_in_text`, `established_in_prior_passage`, `annotator_reconstruction`) to guard against reverse-engineering an input solely to justify a favored operator;
- `operator_trace` ($T = [o_1, \dots, o_m]$): an ordered sequence of typed, state-mutating graph transformations;
- `post_graph` ($G_{\text{post}}$): the resulting semantic-argument graph;
- `rhetorical_frame`: separating literal content, speech act, rhetorical framing (`literal`, `ironic`, `satire`, `parable`, `thought_experiment`, `paradox`, `apophatic`, `provocation`, `unknown`), and endorsement/commitment;
- `evidence` (`EvidenceSpan`s using half-open Unicode codepoint offsets).

## 3. Formal Model & Compiler/Runtime Split

PHILOMATH separates three technical problems:
1. **Compiler (M2+):** Natural-language corpus $\to$ semantic parsing (propositions, framing, evidence) $\to$ candidate transition extraction $(G_{\text{pre}} \to T \to G_{\text{post}})$.
2. **Runtime (M1 — implemented):** Deterministic graph-rewriting engine executing a `PhilosophicalConstitution` ($\Phi$) on a typed `SemanticGraph` ($G_0$) under optional situational activation context ($S_t$):
   $$J_t = F(G_t, \Phi, S_t)$$
3. **Learner (M3–M4):** Recovering $\Phi$ from transitions and observations via corpus-level compression and held-out predictive evaluation.

### Typed Operator Taxonomy

Operators are typed by their computational contract rather than informal English names. Algebraic properties (idempotence, involution, commutativity $O_1 \circ O_2 \stackrel{?}{=} O_2 \circ O_1$) are established via formal definitions and executable tests, never assumed.

| Category | Candidate Operators | Mutates |
|---|---|---|
| **Logical** | `NEGATE` | Propositional content (distinct from epistemic doubt or suspension) |
| **Epistemic** | `DOUBT`, `SUSPEND` | Epistemic status (`asserted`, `questioned`, `contested`, `suspended`, `rejected`, `unknown`) |
| **Structural** | `DECOMPOSE`, `DEPENDENCY_TRACE`, `ABSTRACT` | Graph topology (nodes, parts, hidden `depends_on`/`presupposes` ancestors) |
| **Relational** | `DECOUPLE`, `CONTEXTUALIZE`, `RECONCILE` | Edge status, scope conditions, synthesis nodes |
| **Evaluative** | `REVALUE` | Valuation polarity and `ValueRelation` (`prefers`, `conflicts_with`) |
| **Perspectival** | `PERSPECTIVE_SHIFT` | Observer/agent frame attached to a judgment |
| **Higher-Order** | Execution-engine recursion & composition | Managed by the runtime, not conflated with primitive graph operators |

### Constitutions, Precedence, and Fixed Points

A `PhilosophicalConstitution` ($\Phi$) specifies:
- `commitments`: ontological/epistemic commitments with evidence provenance;
- `value_relations`: context-dependent `prefers(v1, v2, context)` and `conflicts_with(v1, v2)` relations (not isolated scalar tags);
- `rewrite_rules`: deterministic `GraphPattern` triggers (matching node/edge types, epistemic status, and controlled domain tags), activation `preconditions`, and typed operator actions;
- `rule_precedence`: an explicit partial order (DAG) over rules rather than arbitrary floating-point priorities;
- `stopping_policy` and `revision_policy`.

Execution reports explicit termination reasons:
- **CONVERGED**: fixed point $F_\Phi(G^*) = G^*$ reached;
- **SUSPENDED**: stopping policy triggered suspension of judgment;
- **CYCLE_DETECTED**: canonical semantic graph state revisited (oscillation);
- **CONFLICT**: incomparable rules matched under `halt_as_conflict` (or forked trajectories under `branch`);
- **EXHAUSTED_RULES**: no applicable rules remain;
- **STEP_LIMIT_REACHED**: bounded execution budget exhausted (also models bounded rationality / activation limits).

## 4. MBSHIN Compatibility & Philosophical Activation

Person state ($S_t$, optionally represented via MBSHIN layers) is kept strictly separate from philosophical constitution ($\Phi$). Rather than multiplying arbitrary weights, $S_t$ modulates execution mechanistically via:
1. Context predicates in `RewriteRule.preconditions` (modeling *akrasia* and situational activation);
2. Execution budget / stopping constraints (`max_steps` under stress or time pressure).

No proprietary MythOS MBSHIN JavaScript is imported into this repository.

## 5. Research Roadmap & Evaluation Gates

- **Experiment 001 (Operator & Transition Extraction):** Human-annotated passages (PSA-10 probe: Plato, Diogenes, Laozi, Zhuangzi, Nagarjuna, Kafka, Nietzsche, Descartes, Poe), measuring Krippendorff's alpha, blind-vs-contextual delta ($\Delta_o$), translation variance ($V_T$), and falsification corpora. Stop and revise constructs if competent humans cannot reliably recognize them.
- **Experiment 002 (Corpus-Level Compression):** Evaluate MDL $\mathcal{L}(\Phi, D) = L(\Phi) + L(D \mid \Phi)$ under explicit codebooks *alongside* independent held-out predictive evaluation.
- **Experiment 003 (Synthetic Constitution Recovery):** Recover known conditional rewrite policies from synthetic agents; report observational equivalence classes rather than forcing uniqueness.
- **Experiment 004 (Historical Prediction & Controls):** Four-tier evaluation: famous historical figures (Poe, Napoleon) with within-author contrastive pairs, obscure historical figures, newly authored synthetic individuals, and consenting contemporary participants.
- **Experiment 005 (Embodiment & Recombination):** Test cross-genre philosophical invariants, $do(V=v)$ formal counterfactual interventions, and $\Phi_A \oplus \Phi_B$ non-averaging composition with static conflict detection.
- **Experiment 006 (The Mirror):** Voluntary adaptive interview using Expected Information Gain to split competing constitution hypotheses; strict consent, data minimization, and no clinical diagnosis or essence claims.

## 6. Unresolved Mathematical Assumptions (Documented Before M2)

1. **Codebook dependence of MDL:** $L(\Phi) + L(D \mid \Phi)$ depends on the chosen encoding scheme; M1 does not claim a canonical compression metric.
2. **Graph alignment for inter-annotator agreement:** Span-overlap alignment via `EvidenceSpan` helps align extracted nodes, but paraphrased or implicit `annotator_reconstruction` nodes require an explicit alignment protocol in M2.
3. **Model-internal counterfactuals:** $do(V=v)$ measures causal consequences *inside the formal model $\Phi$*, not empirical causal truth about a historical author.
4. **Controlled tag vocabulary:** M1's `GraphPattern` matches deterministically over explicit tags; designing an empirically validated tag ontology is an M2 research task.

## 7. Implementation Sequence

- **M1 (Implemented):** Pydantic v2 schemas, graph validation, canonical semantic hashing, deterministic typed operators, rewrite-policy runtime, static conflict & composition checks, counterfactual intervention helper, CLI, synthetic fixtures, offline `pytest` suite.
- **M2 (Proposed):** Source corpus, annotation protocol, inter-annotator agreement tooling, structured-output LLM extraction adapter.
- **M3–M7 (Proposed):** PSA-10 evaluation & MDL baselines, synthetic policy learning, MBSHIN schema adapter, historical evaluation, opt-in Mirror prototype.
