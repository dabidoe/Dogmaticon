# PHILOMATH — Human Annotation Protocol (v0.2 / PSA-10)

This protocol governs human annotation of philosophical passages for **Experiment 001** (Operator & Transition Extraction) and the **PSA-10** debugging probe.

## 1. Core Principle: Reliability Before Numbers

No construct is treated as an empirical measurement until independent human annotators can recognize it reliably.

- **Reliability stop-gate:** Per-operator nominal Krippendorff's $\alpha \ge 0.67$ across independent annotators.
- If an operator fails the gate, the default conclusion is **bad instructions or bad construct**—revise or drop the operator before running downstream modeling.

## 2. Passage Preparation & Sampling

Every passage in a corpus JSONL file (`CorpusPassage`) must record:
- `source`: full text, edition, translator, language, license, and `witness_type` (`original`, `translation`, `quotation_in_context`, `popular_quotation`, `synthetic`).
- `sampling_rule`: explicit description of how the passage was selected (famous quotations are debugging probes, not representative samples).
- `blind_id`: anonymized identifier used during blind annotation.
- `translation_group_id`: shared ID linking multiple translations of the same source passage so translation variance $V_T(o)$ can be measured.
- `is_falsification_control`: `true` for passages deliberately selected because competent readers expect target operators to be absent.

## 3. Blind vs. Contextual Protocol

Annotators are assigned to two conditions:
1. **Blind condition** (exported via `philomath blind-export`): `author`, `work`, `edition`, `translator`, `date`, `location`, and `context` are stripped.
2. **Contextual condition**: full `SourceRecord` metadata and surrounding context are visible.

Diagnostic metric:
$$\Delta_o = P(o \mid \text{context known}) - P(o \mid \text{context hidden})$$
Large $|\Delta_o|$ indicates that recognition of operator $o$ depends heavily on prior knowledge of the author or tradition rather than textual evidence alone.

## 4. Annotating a `PhilosophicalTransition`

For each passage:
1. **Rhetorical Frame first:** Before extracting propositions, annotate `speech_act`, `mode` (`literal`, `ironic`, `satire`, `parable`, `thought_experiment`, `paradox`, `apophatic`, `provocation`, `unknown`), and `endorsement`. Do not flatten irony or thought experiments into literal belief.
2. **Pre-graph ($G_{\text{pre}}$) with strict provenance:**
   - Tag every node/edge as `explicit_in_text`, `established_in_prior_passage`, or `annotator_reconstruction`.
   - Anchor all explicit nodes/edges with exact half-open Unicode codepoint `EvidenceSpan`s `[start, end)`.
   - Minimize `annotator_reconstruction` premises; if multiple pre-graphs are plausible, add separate `TransitionHypothesis` entries rather than picking one arbitrarily.
3. **Operator Trace ($T$) and Post-graph ($G_{\text{post}}$):**
   - Apply typed operators (`DOUBT`, `DECOUPLE`, `NEGATE`, `SUSPEND`, `REVALUE`, `PERSPECTIVE_SHIFT`, `DEPENDENCY_TRACE`, `DECOMPOSE`, `CONTEXTUALIZE`) only when the passage actually performs the corresponding state transition.
   - If no operator applies (common in falsification controls), leave `operator_trace` empty.
4. **Uncertainty:** Record contested points and missing context in `UncertaintyRecord`. Never invent a confidence score as a probability unless a documented `calibration_method` exists.
