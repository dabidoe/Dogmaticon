from __future__ import annotations

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from philomath.graph import canonical_graph_hash, reconstructed_premise_count, to_networkx
from philomath.schema import (
    EvidenceSpan,
    GraphEdge,
    GraphNode,
    PhilosophicalTransition,
    SemanticGraph,
    SourceRecord,
    TransitionHypothesis,
    UncertaintyRecord,
)

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def test_transition_round_trip_preserves_unknowns_and_alternatives() -> None:
    raw = json.loads(
        (FIXTURES_DIR / "transitions" / "pleasure_decouple_revalue.json").read_text(encoding="utf-8")
    )
    transition = PhilosophicalTransition.model_validate(raw)
    serialized = transition.model_dump_json()
    restored = PhilosophicalTransition.model_validate_json(serialized)

    assert restored == transition
    assert restored.sources[0].author is None
    assert restored.sources[0].date is None
    assert restored.hypotheses[0].uncertainty.calibrated_probability is None
    assert len(restored.hypotheses) == 2
    assert restored.hypotheses[0].rhetorical_frame.mode == "literal"
    assert restored.hypotheses[1].rhetorical_frame.mode == "provocation"
    assert reconstructed_premise_count(restored.hypotheses[0].pre_graph) == 1
    assert reconstructed_premise_count(restored.hypotheses[1].pre_graph) == 0


def test_invalid_dangling_edge_is_rejected() -> None:
    with pytest.raises(ValidationError, match="missing target node"):
        SemanticGraph(
            id="g_bad_edge",
            nodes=[GraphNode(id="n1", type="proposition", content="Claim A")],
            edges=[GraphEdge(id="e1", source="n1", target="n_missing", type="implies")],
        )


def test_invalid_evidence_offsets_rejected() -> None:
    bad_fixture = json.loads(
        (FIXTURES_DIR / "transitions" / "invalid_bad_offset.json").read_text(encoding="utf-8")
    )
    with pytest.raises(ValidationError, match="exceeds source"):
        PhilosophicalTransition.model_validate(bad_fixture)

    with pytest.raises(ValidationError, match="strictly less than end"):
        EvidenceSpan(source_id="s1", start=5, end=5, excerpt="x")

    with pytest.raises(ValidationError, match="excerpt length"):
        EvidenceSpan(source_id="s1", start=0, end=4, excerpt="too_long")


def test_unicode_codepoint_evidence_spans_and_mismatch_detection() -> None:
    # Multi-byte Unicode characters: verify half-open codepoint indexing works accurately.
    text = "道可道，非常道。"
    src = SourceRecord(id="s_zh", text=text, language="zh", witness_type="original")
    valid_span = EvidenceSpan(source_id="s_zh", start=0, end=3, excerpt="道可道")
    g = SemanticGraph(
        id="g_zh",
        nodes=[
            GraphNode(
                id="n1",
                type="proposition",
                content="The Way that can be spoken",
                evidence_spans=[valid_span],
            )
        ],
    )
    tr = PhilosophicalTransition(
        id="tr_zh",
        sources=[src],
        hypotheses=[TransitionHypothesis(id="h1", pre_graph=g, post_graph=g)],
    )
    assert tr.hypotheses[0].pre_graph.nodes[0].evidence_spans[0].excerpt == "道可道"

    bad_span = EvidenceSpan(source_id="s_zh", start=0, end=3, excerpt="非常道")
    g_bad = SemanticGraph(
        id="g_zh_bad",
        nodes=[GraphNode(id="n1", type="proposition", content="Wrong", evidence_spans=[bad_span])],
    )
    with pytest.raises(ValidationError, match="excerpt mismatch"):
        PhilosophicalTransition(
            id="tr_zh_bad",
            sources=[src],
            hypotheses=[TransitionHypothesis(id="h1", pre_graph=g_bad, post_graph=g_bad)],
        )


def test_uncalibrated_probability_without_method_rejected() -> None:
    with pytest.raises(ValidationError, match="calibration_method"):
        UncertaintyRecord(calibrated_probability=0.72)

    valid = UncertaintyRecord(calibrated_probability=0.72, calibration_method="isotonic_holdout_v1")
    assert valid.calibrated_probability == 0.72


def test_canonical_hash_is_id_independent_and_networkx_export_works() -> None:
    g1 = SemanticGraph(
        id="g1",
        nodes=[
            GraphNode(id="a", type="proposition", content="P", epistemic_status="asserted"),
            GraphNode(id="b", type="value", content="V", epistemic_status="asserted"),
        ],
        edges=[GraphEdge(id="e1", source="a", target="b", type="implies")],
    )
    g2 = SemanticGraph(
        id="g2",
        nodes=[
            GraphNode(id="x_val", type="value", content="V", epistemic_status="asserted"),
            GraphNode(id="x_prop", type="proposition", content="P", epistemic_status="asserted"),
        ],
        edges=[GraphEdge(id="edge_99", source="x_prop", target="x_val", type="implies")],
    )
    assert canonical_graph_hash(g1) == canonical_graph_hash(g2)

    nx_g = to_networkx(g1)
    assert nx_g.number_of_nodes() == 2
    assert nx_g.number_of_edges() == 1
