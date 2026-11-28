from __future__ import annotations

import json
from pathlib import Path

from philomath.runtime import (
    check_constitution_conflicts,
    compose_constitutions,
    execute,
    intervene_value,
)
from philomath.schema import (
    GraphNode,
    GraphPattern,
    PhilosophicalConstitution,
    PhilosophicalTransition,
    RewriteRule,
    SemanticGraph,
)

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def _load_transition(name: str) -> PhilosophicalTransition:
    data = json.loads((FIXTURES_DIR / "transitions" / name).read_text(encoding="utf-8"))
    return PhilosophicalTransition.model_validate(data)


def _load_constitution(name: str) -> PhilosophicalConstitution:
    data = json.loads((FIXTURES_DIR / "constitutions" / name).read_text(encoding="utf-8"))
    return PhilosophicalConstitution.model_validate(data)


def test_revaluator_constitution_converges_in_precedence_order() -> None:
    tr = _load_transition("pleasure_decouple_revalue.json")
    const = _load_constitution("revaluator_policy.json")

    res = execute(tr.hypotheses[0].pre_graph, const, context={"cognitive_load": "calm"})
    assert len(res.branches) == 1
    branch = res.branches[0]
    assert branch.termination == "CONVERGED"
    assert [step.operator for step in branch.trace] == ["DECOUPLE", "REVALUE"]
    assert branch.final_graph.get_edge("e_pleasure_implies_meaning").epistemic_status == "contested"
    assert branch.final_graph.get_node("n_pleasure").polarity == "ambivalent"


def test_mbshin_activation_precondition_modulates_execution() -> None:
    tr = _load_transition("pleasure_decouple_revalue.json")
    const = _load_constitution("revaluator_policy.json")

    # Under overwhelmed cognitive_load, reflective REVALUE precondition is not met.
    res = execute(tr.hypotheses[0].pre_graph, const, context={"cognitive_load": "overwhelmed"})
    branch = res.branches[0]
    assert branch.termination == "CONVERGED"
    assert [step.operator for step in branch.trace] == ["DECOUPLE"]
    assert branch.final_graph.get_node("n_pleasure").polarity == "positive"


def test_skeptic_constitution_halts_on_suspension() -> None:
    tr = _load_transition("cogito_doubt.json")
    const = _load_constitution("skeptic_doubt_suspend.json")

    res = execute(tr.hypotheses[0].pre_graph, const)
    branch = res.branches[0]
    assert branch.termination == "SUSPENDED"
    assert [step.operator for step in branch.trace] == ["DOUBT", "SUSPEND"]
    assert branch.final_graph.get_node("n_sensory").epistemic_status == "suspended"
    # Indubitable candidate remains untouched
    assert branch.final_graph.get_node("n_doubting").epistemic_status == "asserted"


def test_cycle_detection_catches_oscillating_rules() -> None:
    osc_graph = SemanticGraph(
        id="g_osc",
        nodes=[GraphNode(id="n1", type="proposition", content="P", epistemic_status="asserted")],
    )
    osc_const = PhilosophicalConstitution(
        id="const_osc",
        name="Oscillating Negator",
        rewrite_rules=[
            RewriteRule(
                id="r_flip",
                description="Repeatedly negate asserted propositions.",
                trigger=GraphPattern(target_kind="node", node_type="proposition", epistemic_status="asserted"),
                operator="NEGATE",
            )
        ],
    )
    res = execute(osc_graph, osc_const, max_steps=10)
    branch = res.branches[0]
    assert branch.termination == "CYCLE_DETECTED"
    assert len(branch.trace) == 2


def test_conflict_policies_halt_vs_branch_vs_tiebreak() -> None:
    const = _load_constitution("conflicting_policy.json")
    g = SemanticGraph(
        id="g_conflict",
        nodes=[GraphNode(id="n1", type="proposition", content="Claim", epistemic_status="asserted")],
    )

    res_halt = execute(g, const, conflict_policy="halt_as_conflict")
    assert len(res_halt.branches) == 1
    assert res_halt.branches[0].termination == "CONFLICT"

    res_branch = execute(g, const, conflict_policy="branch", max_steps=4)
    assert len(res_branch.branches) >= 2
    first_ops = {b.trace[0].operator for b in res_branch.branches}
    assert first_ops == {"DOUBT", "NEGATE"}

    res_tie = execute(g, const, conflict_policy="deterministic_tiebreak", max_steps=4)
    assert len(res_tie.branches) == 1
    assert res_tie.branches[0].trace[0].rule_id == "r_doubt_prop"


def test_static_conflict_checker_and_constitution_composition() -> None:
    conflicting = _load_constitution("conflicting_policy.json")
    report = check_constitution_conflicts(conflicting)
    assert report.has_conflicts
    kinds = {c.kind for c in report.conflicts}
    assert "value_preference_cycle" in kinds
    assert "overlapping_rule_conflict" in kinds

    skeptic = _load_constitution("skeptic_doubt_suspend.json")
    revaluator = _load_constitution("revaluator_policy.json")
    composed, comp_report = compose_constitutions(skeptic, revaluator)
    assert composed.id == "const_skeptic_suspend__plus__const_revaluator"
    assert any(c.kind == "stopping_policy_conflict" for c in comp_report.conflicts)


def test_formal_counterfactual_value_intervention() -> None:
    tr = _load_transition("pleasure_decouple_revalue.json")
    const = _load_constitution("revaluator_policy.json")

    intervened = intervene_value(
        const,
        left_value="comfort",
        right_value="agency",
        new_relation="prefers",
        context="existential_choice",
        disable_rule_ids=["r_revalue_hedonic"],
    )
    # Original constitution untouched
    assert len(const.rewrite_rules) == 2
    assert len(intervened.rewrite_rules) == 1

    res_orig = execute(tr.hypotheses[0].pre_graph, const)
    res_do = execute(tr.hypotheses[0].pre_graph, intervened)
    assert res_orig.branches[0].final_graph.get_node("n_pleasure").polarity == "ambivalent"
    assert res_do.branches[0].final_graph.get_node("n_pleasure").polarity == "positive"
