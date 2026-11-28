from __future__ import annotations

import math
from typing import Any, Optional

from pydantic import Field

from philomath.graph import canonical_graph_hash
from philomath.runtime import execute
from philomath.schema import (
    ConflictPolicy,
    PhilosophicalConstitution,
    SemanticGraph,
    StrictModel,
)


class TransitionObservation(StrictModel):
    """A single (pre_graph, context) -> post_graph observation for MDL and recovery evaluation."""

    id: str = Field(min_length=1)
    pre_graph: SemanticGraph
    post_graph: SemanticGraph
    context: dict[str, Any] = Field(default_factory=dict)


class MDLCodebook(StrictModel):
    """
    Explicit, fixed codebook for corpus-level MDL: L(Phi, D) = L(Phi) + L(D | Phi).

    All costs are expressed in bits under documented structural assumptions so
    compression results are transparent, reproducible, and auditable.
    """

    codebook_version: str = "mdl_codebook_v1"
    bits_per_rule_base: float = 4.0
    bits_per_pattern_clause: float = 2.0
    bits_per_precondition: float = 2.5
    bits_per_parameter: float = 2.0
    bits_per_precedence_edge: float = 2.0
    bits_per_value_relation: float = 3.0
    bits_per_stopping_flag: float = 1.5
    bits_per_missing_or_extra_node: float = 8.0
    bits_per_node_attr_mismatch: float = 5.0
    bits_per_missing_or_extra_edge: float = 6.0
    bits_per_edge_attr_mismatch: float = 4.5


class ObservationResidual(StrictModel):
    observation_id: str
    exact_match: bool
    edit_distance: int
    residual_bits: float
    predicted_termination: str


class MDLEvaluationReport(StrictModel):
    codebook_version: str
    constitution_id: str
    num_observations: int
    model_bits: float
    residual_bits: float
    total_bits: float
    baseline_residual_bits: float
    bits_saved_vs_null: float
    exact_match_rate: float
    mean_edit_distance: float
    per_observation: list[ObservationResidual] = Field(default_factory=list)


def model_description_length(
    constitution: PhilosophicalConstitution,
    codebook: Optional[MDLCodebook] = None,
) -> float:
    """Compute L(Phi) in bits under the fixed MDLCodebook."""
    cb = codebook or MDLCodebook()
    bits = 0.0

    for rule in constitution.rewrite_rules:
        bits += cb.bits_per_rule_base
        pat = rule.trigger
        clause_count = 0
        for field_name in (
            "node_type",
            "epistemic_status",
            "polarity",
            "negated",
            "perspective",
            "edge_type",
            "source_node_type",
            "target_node_type",
        ):
            if getattr(pat, field_name) is not None:
                clause_count += 1
        clause_count += (
            len(pat.required_tags)
            + len(pat.excluded_tags)
            + len(pat.source_required_tags)
            + len(pat.target_required_tags)
        )
        bits += clause_count * cb.bits_per_pattern_clause
        bits += len(rule.preconditions) * cb.bits_per_precondition
        bits += len(rule.parameters) * cb.bits_per_parameter

    bits += len(constitution.rule_precedence) * cb.bits_per_precedence_edge
    bits += len(constitution.value_relations) * cb.bits_per_value_relation

    if constitution.stopping_policy.halt_on_suspension:
        bits += cb.bits_per_stopping_flag
    if constitution.stopping_policy.halt_when_no_status is not None:
        bits += cb.bits_per_stopping_flag

    return round(bits, 4)


def graph_residual_cost(
    predicted: SemanticGraph,
    target: SemanticGraph,
    codebook: Optional[MDLCodebook] = None,
) -> tuple[int, float]:
    """
    Compute exact structural/attribute edit residual between predicted and target graphs.
    Returns (edit_count, residual_bits).
    """
    cb = codebook or MDLCodebook()
    if canonical_graph_hash(predicted) == canonical_graph_hash(target):
        return 0, 0.0

    edits = 0
    bits = 0.0

    pred_by_key = {(n.type, n.content): n for n in predicted.nodes}
    targ_by_key = {(n.type, n.content): n for n in target.nodes}

    all_node_keys = set(pred_by_key.keys()) | set(targ_by_key.keys())
    for key in all_node_keys:
        pn = pred_by_key.get(key)
        tn = targ_by_key.get(key)
        if pn is None or tn is None:
            edits += 1
            bits += cb.bits_per_missing_or_extra_node
            continue
        for attr in ("epistemic_status", "polarity", "negated", "perspective"):
            if getattr(pn, attr) != getattr(tn, attr):
                edits += 1
                bits += cb.bits_per_node_attr_mismatch

    # Compare edges by (source_content, target_content, edge_type)
    pred_node_content = {n.id: n.content for n in predicted.nodes}
    targ_node_content = {n.id: n.content for n in target.nodes}

    pred_edges = {
        (pred_node_content[e.source], pred_node_content[e.target], e.type): e
        for e in predicted.edges
    }
    targ_edges = {
        (targ_node_content[e.source], targ_node_content[e.target], e.type): e
        for e in target.edges
    }

    all_edge_keys = set(pred_edges.keys()) | set(targ_edges.keys())
    for key in all_edge_keys:
        pe = pred_edges.get(key)
        te = targ_edges.get(key)
        if pe is None or te is None:
            edits += 1
            bits += cb.bits_per_missing_or_extra_edge
            continue
        if pe.epistemic_status != te.epistemic_status:
            edits += 1
            bits += cb.bits_per_edge_attr_mismatch

    return edits, round(bits, 4)


def evaluate_mdl(
    constitution: PhilosophicalConstitution,
    observations: list[TransitionObservation],
    *,
    codebook: Optional[MDLCodebook] = None,
    conflict_policy: ConflictPolicy = "deterministic_tiebreak",
) -> MDLEvaluationReport:
    """
    Evaluate corpus-level MDL L(Phi, D) = L(Phi) + L(D | Phi) alongside exact-match
    predictive accuracy and comparison against the zero-rule null baseline.
    """
    cb = codebook or MDLCodebook()
    m_bits = model_description_length(constitution, cb)

    per_obs: list[ObservationResidual] = []
    total_residual_bits = 0.0
    baseline_residual_bits = 0.0
    total_edits = 0
    exact_matches = 0

    for obs in observations:
        res = execute(
            obs.pre_graph,
            constitution,
            context=obs.context,
            conflict_policy=conflict_policy,
        )
        # If multiple branches exist, pick the branch with lowest residual cost
        best_branch = min(
            res.branches,
            key=lambda b: graph_residual_cost(b.final_graph, obs.post_graph, cb)[1],
        )
        edits, r_bits = graph_residual_cost(best_branch.final_graph, obs.post_graph, cb)
        _, base_bits = graph_residual_cost(obs.pre_graph, obs.post_graph, cb)

        is_exact = edits == 0
        if is_exact:
            exact_matches += 1
        total_edits += edits
        total_residual_bits += r_bits
        baseline_residual_bits += base_bits
        per_obs.append(
            ObservationResidual(
                observation_id=obs.id,
                exact_match=is_exact,
                edit_distance=edits,
                residual_bits=r_bits,
                predicted_termination=best_branch.termination,
            )
        )

    n = len(observations)
    total_bits = round(m_bits + total_residual_bits, 4)
    bits_saved = round(baseline_residual_bits - total_bits, 4)
    return MDLEvaluationReport(
        codebook_version=cb.codebook_version,
        constitution_id=constitution.id,
        num_observations=n,
        model_bits=m_bits,
        residual_bits=round(total_residual_bits, 4),
        total_bits=total_bits,
        baseline_residual_bits=round(baseline_residual_bits, 4),
        bits_saved_vs_null=bits_saved,
        exact_match_rate=round(exact_matches / n, 4) if n > 0 else 0.0,
        mean_edit_distance=round(total_edits / n, 4) if n > 0 else 0.0,
        per_observation=per_obs,
    )


def shannon_entropy_bits(counts: list[int]) -> float:
    """Compute Shannon entropy in bits for a list of non-negative outcome counts."""
    total = sum(counts)
    if total == 0:
        return 0.0
    entropy = 0.0
    for c in counts:
        if c > 0:
            p = c / total
            entropy -= p * math.log2(p)
    return entropy
