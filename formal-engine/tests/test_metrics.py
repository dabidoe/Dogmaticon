from __future__ import annotations

import pytest

from philomath.corpus import AnnotationBatch, AnnotatorSubmission
from philomath.metrics import (
    evaluate_annotation_batch,
    graph_f1,
    jensen_shannon_distance,
    krippendorff_alpha_nominal,
)
from philomath.operators import op_decouple, op_doubt
from philomath.schema import (
    EvidenceSpan,
    GraphEdge,
    GraphNode,
    PhilosophicalTransition,
    SemanticGraph,
    SourceRecord,
    TransitionHypothesis,
)


def test_krippendorff_alpha_nominal_known_cases() -> None:
    # Perfect agreement across 3 annotators with missing values
    perfect = [[1, 1, 1], [0, 0, None], [1, None, 1], [0, 0, 0]]
    assert krippendorff_alpha_nominal(perfect) == pytest.approx(1.0)

    # Disagreement yields alpha < 1.0
    mixed = [[1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 0]]
    alpha_mixed = krippendorff_alpha_nominal(mixed)
    assert alpha_mixed is not None
    assert alpha_mixed < 0.2

    # Insufficient pairable units returns None
    assert krippendorff_alpha_nominal([[1, None], [None, 0]]) is None


def test_span_overlap_graph_f1_aligns_nodes_and_tracks_reconstructed_premises() -> None:
    src_text = "Pleasure does not guarantee a meaningful life."
    g_gold = SemanticGraph(
        id="g_gold",
        nodes=[
            GraphNode(
                id="g1",
                type="experience",
                content="Pleasure",
                evidence_spans=[EvidenceSpan(source_id="s1", start=0, end=8, excerpt="Pleasure")],
            ),
            GraphNode(
                id="g2",
                type="value",
                content="Meaningful life",
                evidence_spans=[
                    EvidenceSpan(source_id="s1", start=30, end=45, excerpt="meaningful life")
                ],
            ),
        ],
        edges=[GraphEdge(id="ge1", source="g1", target="g2", type="implies")],
    )
    g_pred = SemanticGraph(
        id="g_pred",
        nodes=[
            # Slightly shifted/overlapping span with different ID & phrasing
            GraphNode(
                id="p1",
                type="experience",
                content="Hedonic pleasure",
                evidence_spans=[EvidenceSpan(source_id="s1", start=0, end=8, excerpt="Pleasure")],
            ),
            GraphNode(
                id="p2",
                type="value",
                content="A meaningful existence",
                evidence_spans=[
                    EvidenceSpan(source_id="s1", start=28, end=45, excerpt="a meaningful life")
                ],
            ),
            GraphNode(
                id="p3_extra",
                type="assumption",
                content="Unstated premise",
                provenance="annotator_reconstruction",
            ),
        ],
        edges=[GraphEdge(id="pe1", source="p1", target="p2", type="implies")],
    )
    del src_text
    report = graph_f1(g_pred, g_gold, iou_threshold=0.5)
    assert len(report.aligned_node_pairs) == 2
    assert report.node_recall == 1.0
    assert report.node_precision == pytest.approx(2 / 3, abs=1e-3)
    assert report.edge_f1 == 1.0
    assert report.unaligned_reconstructed_pred == 1
    assert report.unaligned_reconstructed_gold == 0


def test_jensen_shannon_distance_common_support_only() -> None:
    # Identical over common support even if one has an extra unshared category
    d1 = {"DOUBT": 0.6, "DECOUPLE": 0.4, "REVALUE": 0.9}
    d2 = {"DOUBT": 0.6, "DECOUPLE": 0.4}
    assert jensen_shannon_distance(d1, d2) == pytest.approx(0.0)

    # Disjoint support returns None rather than inventing zeros
    assert jensen_shannon_distance({"DOUBT": 1.0}, {"REVALUE": 1.0}) is None

    # Different distributions give bounded distance in (0, 1]
    dist = jensen_shannon_distance({"DOUBT": 0.9, "DECOUPLE": 0.1}, {"DOUBT": 0.1, "DECOUPLE": 0.9})
    assert dist is not None
    assert 0.0 < dist <= 1.0


def _make_submission(
    *,
    annotator_id: str,
    passage_id: str,
    text: str,
    op: str | None,
    blind_mode: bool,
    translation_group_id: str | None = None,
    is_falsification_control: bool = False,
) -> AnnotatorSubmission:
    src = SourceRecord(id=passage_id, text=text)
    span = EvidenceSpan(source_id=passage_id, start=0, end=len(text), excerpt=text)
    if op == "DOUBT":
        pre = SemanticGraph(
            id="pre",
            nodes=[
                GraphNode(
                    id="n1",
                    type="proposition",
                    content=text,
                    epistemic_status="asserted",
                    evidence_spans=[span],
                )
            ],
        )
        post, tr = op_doubt(pre, "n1")
        traces = [tr]
    elif op == "DECOUPLE":
        pre = SemanticGraph(
            id="pre",
            nodes=[
                GraphNode(id="n1", type="experience", content="A", evidence_spans=[span]),
                GraphNode(id="n2", type="value", content="B"),
            ],
            edges=[GraphEdge(id="e1", source="n1", target="n2", type="implies")],
        )
        post, tr = op_decouple(pre, "e1")
        traces = [tr]
    else:
        pre = SemanticGraph(
            id="pre",
            nodes=[GraphNode(id="n1", type="proposition", content=text, evidence_spans=[span])],
        )
        post = pre.model_copy(deep=True)
        traces = []

    transition = PhilosophicalTransition(
        id=f"tr_{annotator_id}_{passage_id}",
        sources=[src],
        hypotheses=[
            TransitionHypothesis(
                id="h1",
                annotator=annotator_id,
                pre_graph=pre,
                operator_trace=traces,
                post_graph=post,
            )
        ],
    )
    return AnnotatorSubmission(
        annotator_id=annotator_id,
        passage_id=passage_id,
        blind_mode=blind_mode,
        translation_group_id=translation_group_id,
        is_falsification_control=is_falsification_control,
        transition=transition,
    )


def test_evaluate_annotation_batch_diagnostics() -> None:
    batch = AnnotationBatch(
        batch_id="batch_syn_01",
        submissions=[
            # Passage 1 (Translation T1): both annotators agree on DOUBT
            _make_submission(
                annotator_id="a1",
                passage_id="p_t1",
                text="Senses deceive.",
                op="DOUBT",
                blind_mode=False,
                translation_group_id="tg1",
            ),
            _make_submission(
                annotator_id="a2",
                passage_id="p_t1",
                text="Senses deceive.",
                op="DOUBT",
                blind_mode=True,
                translation_group_id="tg1",
            ),
            # Passage 2 (Translation T2): neither sees DOUBT -> translation variance > 0
            _make_submission(
                annotator_id="a1",
                passage_id="p_t2",
                text="Senses show appearances.",
                op=None,
                blind_mode=False,
                translation_group_id="tg1",
            ),
            _make_submission(
                annotator_id="a2",
                passage_id="p_t2",
                text="Senses show appearances.",
                op=None,
                blind_mode=True,
                translation_group_id="tg1",
            ),
            # Falsification control: neither annotator falsely detects DOUBT
            _make_submission(
                annotator_id="a1",
                passage_id="p_fals",
                text="The train left at nine.",
                op=None,
                blind_mode=True,
                is_falsification_control=True,
            ),
            _make_submission(
                annotator_id="a2",
                passage_id="p_fals",
                text="The train left at nine.",
                op=None,
                blind_mode=True,
                is_falsification_control=True,
            ),
        ],
    )

    report = evaluate_annotation_batch(batch, operators=["DOUBT"])
    assert report.num_submissions == 6
    assert report.mean_pairwise_post_graph_f1 == 1.0
    doubt_diag = report.operators[0]
    assert doubt_diag.operator == "DOUBT"
    assert doubt_diag.krippendorff_alpha == 1.0
    assert doubt_diag.reliability_gate_passed is True
    assert doubt_diag.blind_contextual_delta == 0.0
    assert doubt_diag.translation_variance == 0.25
    assert doubt_diag.falsification_fp_rate == 0.0
