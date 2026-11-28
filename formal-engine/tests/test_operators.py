from __future__ import annotations

import pytest

from philomath.graph import canonical_graph_hash
from philomath.operators import (
    OperatorError,
    apply_operator,
    op_contextualize,
    op_decompose,
    op_decouple,
    op_dependency_trace,
    op_doubt,
    op_negate,
    op_perspective_shift,
    op_revalue,
    op_suspend,
)
from philomath.schema import EvidenceSpan, GraphEdge, GraphNode, SemanticGraph


def _sample_graph() -> SemanticGraph:
    return SemanticGraph(
        id="g_test",
        nodes=[
            GraphNode(
                id="n_prem",
                type="experience",
                content="Pleasure",
                epistemic_status="asserted",
                provenance="explicit_in_text",
                polarity="positive",
                perspective="conventional",
                evidence_spans=[
                    EvidenceSpan(source_id="s1", start=0, end=8, excerpt="Pleasure")
                ],
            ),
            GraphNode(
                id="n_val",
                type="value",
                content="Good life",
                epistemic_status="asserted",
                provenance="explicit_in_text",
                polarity="positive",
            ),
            GraphNode(
                id="n_claim",
                type="proposition",
                content="Sensory appearances are reliable",
                epistemic_status="asserted",
                provenance="explicit_in_text",
            ),
        ],
        edges=[
            GraphEdge(
                id="e_imp",
                source="n_prem",
                target="n_val",
                type="implies",
                epistemic_status="asserted",
                provenance="annotator_reconstruction",
            ),
            GraphEdge(
                id="e_sup",
                source="n_prem",
                target="n_claim",
                type="supports",
                epistemic_status="asserted",
            ),
        ],
    )


def test_doubt_mutates_status_preserves_input_and_is_idempotent() -> None:
    g = _sample_graph()
    original_dump = g.model_dump()

    g1, trace1 = op_doubt(g, "n_claim", expose_dependencies=True, step_index=0)
    assert g.model_dump() == original_dump  # input graph never mutated
    assert g1.get_node("n_claim").epistemic_status == "questioned"
    assert g1.get_node("n_claim").content == "Sensory appearances are reliable"
    assert g1.get_edge("e_sup").epistemic_status == "questioned"
    assert trace1.operator == "DOUBT"
    assert trace1.category == "epistemic"
    assert "n_claim" in trace1.modified_node_ids
    assert "e_sup" in trace1.modified_edge_ids

    # Categorical DOUBT is idempotent
    g2, trace2 = op_doubt(g1, "n_claim", expose_dependencies=True, step_index=1)
    assert canonical_graph_hash(g1) == canonical_graph_hash(g2)
    assert trace2.input_graph_hash == trace2.output_graph_hash


def test_decouple_contests_original_edge_and_adds_qualified_alternative() -> None:
    g = _sample_graph()
    g1, trace = op_decouple(g, "e_imp", qualifier="requires_agency", step_index=0)

    # Original edge retained as contested, not deleted
    orig = g1.get_edge("e_imp")
    assert orig.epistemic_status == "contested"
    assert orig.defeasible is True

    # Qualified alternative edge added
    assert len(trace.added_edge_ids) == 1
    alt = g1.get_edge(trace.added_edge_ids[0])
    assert alt.type == "does_not_necessarily_imply"
    assert alt.source == "n_prem"
    assert alt.target == "n_val"
    assert alt.qualifier == "requires_agency"
    assert alt.provenance == "inferred_by_operator"

    # Does not establish logical falsity
    assert g1.get_node("n_prem").negated is False
    assert g1.get_node("n_val").negated is False

    # Rejects non-implication edges
    with pytest.raises(OperatorError, match="implies"):
        op_decouple(g, "e_sup")


def test_negate_is_distinct_from_doubt_and_suspend_and_is_involution() -> None:
    g = _sample_graph()
    g_neg, tr_neg = op_negate(g, "n_claim")
    assert tr_neg.category == "logical"
    assert g_neg.get_node("n_claim").negated is True
    assert g_neg.get_node("n_claim").epistemic_status == "asserted"

    g_dbl, _ = op_negate(g_neg, "n_claim")
    assert canonical_graph_hash(g_dbl) == canonical_graph_hash(g)

    g_susp, tr_susp = op_suspend(g, "n_claim")
    assert tr_susp.category == "epistemic"
    assert g_susp.get_node("n_claim").epistemic_status == "suspended"
    assert g_susp.get_node("n_claim").negated is False


def test_revalue_perspective_dependency_decompose_and_contextualize() -> None:
    g = _sample_graph()

    g_rev, tr_rev = op_revalue(g, "n_prem")
    assert tr_rev.category == "evaluative"
    assert g_rev.get_node("n_prem").polarity == "negative"
    assert g_rev.get_node("n_prem").content == "Pleasure"
    assert g_rev.get_node("n_prem").evidence_spans == g.get_node("n_prem").evidence_spans

    g_persp, tr_persp = op_perspective_shift(g_rev, "n_prem", new_perspective="stoic_observer")
    assert tr_persp.category == "perspectival"
    assert g_persp.get_node("n_prem").perspective == "stoic_observer"

    g_dep, tr_dep = op_dependency_trace(
        g_persp, "n_claim", dependencies=["Unimpaired perception", "Stable environment"]
    )
    assert tr_dep.category == "structural"
    assert len(tr_dep.added_node_ids) == 2
    assert len(tr_dep.added_edge_ids) == 2

    g_dec, tr_dec = op_decompose(g_dep, "n_val", parts=["Autonomy", "Vitality"])
    assert len(tr_dec.added_node_ids) == 2
    assert all(g_dec.get_edge(eid).type == "decomposes_into" for eid in tr_dec.added_edge_ids)

    g_ctx, tr_ctx = op_contextualize(g_dec, "n_claim", condition="Under ordinary lighting")
    assert tr_ctx.category == "relational"
    assert len(tr_ctx.added_node_ids) == 1
    assert g_ctx.get_edge(tr_ctx.added_edge_ids[0]).type == "contextualized_by"


def test_dispatcher_rejects_missing_target() -> None:
    g = _sample_graph()
    with pytest.raises(OperatorError, match="not found"):
        apply_operator(g, "DOUBT", "nonexistent_node")
