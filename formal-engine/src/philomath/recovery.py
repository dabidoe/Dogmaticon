from __future__ import annotations

import itertools
import random
from collections import Counter, defaultdict
from typing import Any, Optional

from pydantic import Field

from philomath.graph import canonical_graph_hash
from philomath.mdl import (
    MDLCodebook,
    MDLEvaluationReport,
    TransitionObservation,
    evaluate_mdl,
    shannon_entropy_bits,
)
from philomath.runtime import execute
from philomath.schema import (
    ConflictPolicy,
    GraphEdge,
    GraphNode,
    PhilosophicalConstitution,
    RewriteRule,
    RulePrecedence,
    SemanticGraph,
    StrictModel,
)


class CandidateScore(StrictModel):
    constitution_id: str
    train_mdl_bits: float
    train_model_bits: float
    train_residual_bits: float
    train_exact_match_rate: float
    test_exact_match_rate: Optional[float] = None
    test_mean_edit_distance: Optional[float] = None
    behavior_signature: str


class EquivalenceClass(StrictModel):
    """Group of candidate constitutions that are observationally identical on training data."""

    signature: str
    constitution_ids: list[str]
    train_exact_match_rate: float
    min_mdl_bits: float
    splits_on_test: Optional[bool] = None


class RecoveryReport(StrictModel):
    seed: int
    num_train: int
    num_test: int
    num_candidates: int
    best_constitution_ids: list[str]
    equivalence_classes: list[EquivalenceClass]
    candidates: list[CandidateScore]


class DiscriminatingProbeResult(StrictModel):
    scenario_id: str
    expected_information_gain_bits: float
    distinct_outcomes: int
    outcome_groups: dict[str, list[str]]


def generate_synthetic_scenarios(
    *,
    num_scenarios: int = 12,
    seed: int = 42,
) -> list[tuple[str, SemanticGraph, dict[str, Any]]]:
    """
    Generate diverse synthetic (scenario_id, SemanticGraph, context) inputs spanning
    sensory claims, hedonic implications, social conventions, and varying cognitive load.
    """
    rng = random.Random(seed)
    cognitive_loads = ["calm", "calm", "overwhelmed"]
    scenarios: list[tuple[str, SemanticGraph, dict[str, Any]]] = []

    for i in range(num_scenarios):
        kind = i % 3
        ctx = {"cognitive_load": rng.choice(cognitive_loads)}
        if kind == 0:
            # Hedonic implication scenario
            g = SemanticGraph(
                id=f"g_syn_hedonic_{i}",
                provenance="annotator_reconstruction",
                nodes=[
                    GraphNode(
                        id="n_exp",
                        type="experience",
                        content=f"Pleasure episode {i}",
                        epistemic_status="asserted",
                        polarity="positive",
                        domain_tags=["hedonic", "sensation"],
                    ),
                    GraphNode(
                        id="n_val",
                        type="value",
                        content=f"Existential worth {i}",
                        epistemic_status="asserted",
                        polarity="positive",
                        domain_tags=["existential_value"],
                    ),
                ],
                edges=[
                    GraphEdge(
                        id="e_imp",
                        source="n_exp",
                        target="n_val",
                        type="implies",
                        epistemic_status="asserted",
                        domain_tags=["hedonic_equivalence"],
                    )
                ],
            )
        elif kind == 1:
            # Sensory epistemic claim scenario
            g = SemanticGraph(
                id=f"g_syn_sensory_{i}",
                provenance="explicit_in_text",
                nodes=[
                    GraphNode(
                        id="n_sens",
                        type="proposition",
                        content=f"Sensory claim {i}",
                        epistemic_status="asserted",
                        domain_tags=["sensory", "epistemic_claim"],
                    ),
                    GraphNode(
                        id="n_found",
                        type="proposition",
                        content=f"Self-reflexive awareness {i}",
                        epistemic_status="asserted",
                        domain_tags=["indubitable_candidate"],
                    ),
                ],
                edges=[],
            )
        else:
            # Neutral / non-triggering control scenario
            g = SemanticGraph(
                id=f"g_syn_neutral_{i}",
                provenance="explicit_in_text",
                nodes=[
                    GraphNode(
                        id="n_fact",
                        type="event",
                        content=f"Neutral observation {i}",
                        epistemic_status="asserted",
                        domain_tags=["factual_control"],
                    )
                ],
                edges=[],
            )
        scenarios.append((f"scen_{i:02d}", g, ctx))

    return scenarios


def generate_synthetic_dataset(
    ground_truth: PhilosophicalConstitution,
    *,
    num_train: int = 9,
    num_test: int = 6,
    seed: int = 42,
    conflict_policy: ConflictPolicy = "deterministic_tiebreak",
) -> tuple[list[TransitionObservation], list[TransitionObservation]]:
    """
    Generate controlled train/test TransitionObservations by executing a known
    ground-truth PhilosophicalConstitution on synthetic scenarios.
    """
    scenarios = generate_synthetic_scenarios(num_scenarios=num_train + num_test, seed=seed)
    observations: list[TransitionObservation] = []
    for scen_id, pre_graph, ctx in scenarios:
        res = execute(pre_graph, ground_truth, context=ctx, conflict_policy=conflict_policy)
        post_graph = res.branches[0].final_graph
        observations.append(
            TransitionObservation(
                id=scen_id,
                pre_graph=pre_graph,
                post_graph=post_graph,
                context=ctx,
            )
        )
    return observations[:num_train], observations[num_train:]


def build_rule_subset_candidates(
    rule_pool: list[RewriteRule],
    *,
    precedence_pool: Optional[list[RulePrecedence]] = None,
    base_name: str = "cand",
    max_rules: Optional[int] = None,
) -> list[PhilosophicalConstitution]:
    """Build a finite lattice of candidate constitutions from subsets of a rule pool."""
    precs = list(precedence_pool or [])
    upper = len(rule_pool) if max_rules is None else min(len(rule_pool), max_rules)
    candidates: list[PhilosophicalConstitution] = []

    for r in range(0, upper + 1):
        for subset in itertools.combinations(rule_pool, r):
            subset_ids = {rule.id for rule in subset}
            valid_precs = [
                p
                for p in precs
                if p.higher_rule_id in subset_ids and p.lower_rule_id in subset_ids
            ]
            label = "__".join(sorted(subset_ids)) if subset_ids else "null"
            candidates.append(
                PhilosophicalConstitution(
                    id=f"{base_name}__{label}",
                    name=f"Candidate ({label})",
                    rewrite_rules=[rule.model_copy(deep=True) for rule in subset],
                    rule_precedence=valid_precs,
                )
            )
    return candidates


def _behavior_signature(
    constitution: PhilosophicalConstitution,
    observations: list[TransitionObservation],
    conflict_policy: ConflictPolicy,
) -> str:
    parts: list[str] = []
    for obs in observations:
        res = execute(
            obs.pre_graph,
            constitution,
            context=obs.context,
            conflict_policy=conflict_policy,
        )
        b = res.branches[0]
        parts.append(f"{obs.id}:{canonical_graph_hash(b.final_graph)}:{b.termination}")
    return "|".join(parts)


def recover_constitutions(
    candidates: list[PhilosophicalConstitution],
    train_observations: list[TransitionObservation],
    *,
    test_observations: Optional[list[TransitionObservation]] = None,
    codebook: Optional[MDLCodebook] = None,
    seed: int = 0,
    conflict_policy: ConflictPolicy = "deterministic_tiebreak",
) -> RecoveryReport:
    """
    Score candidate constitutions by corpus-level MDL on train_observations, evaluate on
    held-out test_observations, and explicitly report observational equivalence classes.
    """
    cb = codebook or MDLCodebook()
    scored: list[CandidateScore] = []
    by_train_sig: dict[str, list[CandidateScore]] = defaultdict(list)
    test_sigs: dict[str, str] = {}

    for cand in candidates:
        train_rep: MDLEvaluationReport = evaluate_mdl(
            cand,
            train_observations,
            codebook=cb,
            conflict_policy=conflict_policy,
        )
        train_sig = _behavior_signature(cand, train_observations, conflict_policy)

        test_exact: Optional[float] = None
        test_edit: Optional[float] = None
        if test_observations:
            test_rep = evaluate_mdl(
                cand,
                test_observations,
                codebook=cb,
                conflict_policy=conflict_policy,
            )
            test_exact = test_rep.exact_match_rate
            test_edit = test_rep.mean_edit_distance
            test_sigs[cand.id] = _behavior_signature(cand, test_observations, conflict_policy)

        score = CandidateScore(
            constitution_id=cand.id,
            train_mdl_bits=train_rep.total_bits,
            train_model_bits=train_rep.model_bits,
            train_residual_bits=train_rep.residual_bits,
            train_exact_match_rate=train_rep.exact_match_rate,
            test_exact_match_rate=test_exact,
            test_mean_edit_distance=test_edit,
            behavior_signature=train_sig,
        )
        scored.append(score)
        by_train_sig[train_sig].append(score)

    scored.sort(key=lambda s: (s.train_mdl_bits, s.constitution_id))
    min_mdl = scored[0].train_mdl_bits if scored else 0.0
    best_ids = [s.constitution_id for s in scored if s.train_mdl_bits == min_mdl]

    eq_classes: list[EquivalenceClass] = []
    for sig, members in by_train_sig.items():
        member_ids = sorted(m.constitution_id for m in members)
        splits_on_test: Optional[bool] = None
        if test_observations and len(member_ids) > 1:
            distinct_test = {test_sigs[cid] for cid in member_ids}
            splits_on_test = len(distinct_test) > 1
        eq_classes.append(
            EquivalenceClass(
                signature=sig,
                constitution_ids=member_ids,
                train_exact_match_rate=members[0].train_exact_match_rate,
                min_mdl_bits=min(m.train_mdl_bits for m in members),
                splits_on_test=splits_on_test,
            )
        )
    eq_classes.sort(key=lambda c: (c.min_mdl_bits, c.constitution_ids))

    return RecoveryReport(
        seed=seed,
        num_train=len(train_observations),
        num_test=len(test_observations or []),
        num_candidates=len(candidates),
        best_constitution_ids=best_ids,
        equivalence_classes=eq_classes,
        candidates=scored,
    )


def select_discriminating_scenario(
    competing_constitutions: list[PhilosophicalConstitution],
    probe_scenarios: list[tuple[str, SemanticGraph, dict[str, Any]]],
    *,
    conflict_policy: ConflictPolicy = "deterministic_tiebreak",
) -> DiscriminatingProbeResult:
    """
    Expected Information Gain (EIG) selector for splitting an observational equivalence class
    of competing constitutions (uniform prior over competing models).

    Given a pool of candidate (scenario_id, SemanticGraph, context) probes, returns the probe
    whose predicted outcome distribution maximizes Shannon entropy across the competing models.
    """
    if not competing_constitutions:
        raise ValueError("competing_constitutions must be non-empty.")
    if not probe_scenarios:
        raise ValueError("probe_scenarios must be non-empty.")

    best_result: Optional[DiscriminatingProbeResult] = None
    for scen_id, pre_graph, ctx in probe_scenarios:
        groups: dict[str, list[str]] = defaultdict(list)
        for const in competing_constitutions:
            res = execute(pre_graph, const, context=ctx, conflict_policy=conflict_policy)
            b = res.branches[0]
            outcome_key = f"{canonical_graph_hash(b.final_graph)}:{b.termination}"
            groups[outcome_key].append(const.id)

        counts = [len(ids) for ids in groups.values()]
        eig = round(shannon_entropy_bits(counts), 4)
        candidate = DiscriminatingProbeResult(
            scenario_id=scen_id,
            expected_information_gain_bits=eig,
            distinct_outcomes=len(groups),
            outcome_groups={k: sorted(v) for k, v in sorted(groups.items())},
        )
        if best_result is None or (
            candidate.expected_information_gain_bits,
            candidate.distinct_outcomes,
        ) > (
            best_result.expected_information_gain_bits,
            best_result.distinct_outcomes,
        ):
            best_result = candidate

    assert best_result is not None
    return best_result
