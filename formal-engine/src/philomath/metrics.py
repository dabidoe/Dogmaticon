from __future__ import annotations

import math
from collections import Counter, defaultdict
from typing import Any, Optional

from philomath.corpus import AnnotationBatch, AnnotatorSubmission
from philomath.schema import EvidenceSpan, GraphNode, OperatorType, SemanticGraph, StrictModel

ALL_M1_OPERATORS: tuple[OperatorType, ...] = (
    "NEGATE",
    "DOUBT",
    "SUSPEND",
    "DECOMPOSE",
    "DEPENDENCY_TRACE",
    "DECOUPLE",
    "CONTEXTUALIZE",
    "REVALUE",
    "PERSPECTIVE_SHIFT",
)


class GraphF1Report(StrictModel):
    node_precision: float
    node_recall: float
    node_f1: float
    edge_precision: float
    edge_recall: float
    edge_f1: float
    aligned_node_pairs: list[tuple[str, str]]
    unaligned_reconstructed_pred: int
    unaligned_reconstructed_gold: int


class OperatorDiagnostics(StrictModel):
    operator: str
    krippendorff_alpha: Optional[float] = None
    reliability_gate_passed: Optional[bool] = None
    blind_contextual_delta: Optional[float] = None
    translation_variance: Optional[float] = None
    falsification_fp_rate: Optional[float] = None


class AgreementReport(StrictModel):
    batch_id: str
    num_submissions: int
    reliability_threshold: float
    operators: list[OperatorDiagnostics]
    mean_pairwise_post_graph_f1: Optional[float] = None


def krippendorff_alpha_nominal(units: list[list[Optional[Any]]]) -> Optional[float]:
    """
    Exact Krippendorff's alpha for nominal categories across multiple annotators with
    missing values (`None`).

    Each entry in `units` is a list of coder labels for one item/unit. Units with fewer
    than 2 non-None labels are ignored per Krippendorff's definition.
    Returns None if there are insufficient pairable annotations or zero expected disagreement.
    """
    filtered_units = [[v for v in unit if v is not None] for unit in units]
    pairable_units = [u for u in filtered_units if len(u) >= 2]
    if not pairable_units:
        return None

    total_values = sum(len(u) for u in pairable_units)
    if total_values < 2:
        return None

    # Observed disagreement D_o
    do_num = 0.0
    for u in pairable_units:
        m_u = len(u)
        counts = Counter(u)
        # Number of disagreeing ordered pairs in unit u
        disagree_pairs = m_u * (m_u - 1) - sum(c * (c - 1) for c in counts.values())
        do_num += disagree_pairs / (m_u - 1)
    d_o = do_num / total_values

    # Expected disagreement D_e from marginal distribution across all pairable units
    marginal = Counter(val for u in pairable_units for val in u)
    de_num = total_values * (total_values - 1) - sum(c * (c - 1) for c in marginal.values())
    d_e = de_num / (total_values * (total_values - 1))

    if d_e == 0.0:
        # All annotators assigned the exact same single category across every item.
        return 1.0 if d_o == 0.0 else None

    return 1.0 - (d_o / d_e)


def _span_iou(a: EvidenceSpan, b: EvidenceSpan) -> float:
    if a.source_id != b.source_id:
        return 0.0
    inter = max(0, min(a.end, b.end) - max(a.start, b.start))
    if inter == 0:
        return 0.0
    union = (a.end - a.start) + (b.end - b.start) - inter
    return inter / union if union > 0 else 0.0


def _node_similarity(pred: GraphNode, gold: GraphNode, iou_threshold: float) -> float:
    if pred.type != gold.type:
        return 0.0
    best_iou = 0.0
    for sp in pred.evidence_spans:
        for sg in gold.evidence_spans:
            best_iou = max(best_iou, _span_iou(sp, sg))
    if best_iou >= iou_threshold:
        return best_iou
    # Fallback for unanchored/reconstructed nodes: exact normalized content match
    if not pred.evidence_spans and not gold.evidence_spans:
        if pred.content.strip().lower() == gold.content.strip().lower():
            return 1.0
    return 0.0


def graph_f1(
    pred: SemanticGraph,
    gold: SemanticGraph,
    *,
    iou_threshold: float = 0.5,
) -> GraphF1Report:
    """
    Compute node and edge Precision/Recall/F1 between two SemanticGraphs using greedy
    span-overlap alignment (Unicode codepoint IoU >= iou_threshold) and node-type equality.
    """
    candidates: list[tuple[float, str, str]] = []
    for pn in pred.nodes:
        for gn in gold.nodes:
            sim = _node_similarity(pn, gn, iou_threshold=iou_threshold)
            if sim > 0.0:
                candidates.append((sim, pn.id, gn.id))

    candidates.sort(key=lambda x: (-x[0], x[1], x[2]))
    used_pred: set[str] = set()
    used_gold: set[str] = set()
    aligned_pairs: list[tuple[str, str]] = []
    pred_to_gold: dict[str, str] = {}

    for _, pid, gid in candidates:
        if pid in used_pred or gid in used_gold:
            continue
        used_pred.add(pid)
        used_gold.add(gid)
        aligned_pairs.append((pid, gid))
        pred_to_gold[pid] = gid

    tp_nodes = len(aligned_pairs)
    node_p = tp_nodes / len(pred.nodes) if pred.nodes else (1.0 if not gold.nodes else 0.0)
    node_r = tp_nodes / len(gold.nodes) if gold.nodes else (1.0 if not pred.nodes else 0.0)
    node_f1 = (2 * node_p * node_r / (node_p + node_r)) if (node_p + node_r) > 0 else 0.0

    # Align edges via aligned endpoints + edge type
    gold_edge_keys = Counter((e.source, e.target, e.type) for e in gold.edges)
    pred_edge_keys: Counter[tuple[str, str, str]] = Counter()
    for e in pred.edges:
        if e.source in pred_to_gold and e.target in pred_to_gold:
            pred_edge_keys[(pred_to_gold[e.source], pred_to_gold[e.target], e.type)] += 1

    tp_edges = sum(min(pred_edge_keys[k], gold_edge_keys[k]) for k in pred_edge_keys)
    edge_p = tp_edges / len(pred.edges) if pred.edges else (1.0 if not gold.edges else 0.0)
    edge_r = tp_edges / len(gold.edges) if gold.edges else (1.0 if not pred.edges else 0.0)
    edge_f1 = (2 * edge_p * edge_r / (edge_p + edge_r)) if (edge_p + edge_r) > 0 else 0.0

    unaligned_recon_pred = sum(
        1 for n in pred.nodes if n.id not in used_pred and n.provenance == "annotator_reconstruction"
    )
    unaligned_recon_gold = sum(
        1 for n in gold.nodes if n.id not in used_gold and n.provenance == "annotator_reconstruction"
    )

    return GraphF1Report(
        node_precision=round(node_p, 4),
        node_recall=round(node_r, 4),
        node_f1=round(node_f1, 4),
        edge_precision=round(edge_p, 4),
        edge_recall=round(edge_r, 4),
        edge_f1=round(edge_f1, 4),
        aligned_node_pairs=aligned_pairs,
        unaligned_reconstructed_pred=unaligned_recon_pred,
        unaligned_reconstructed_gold=unaligned_recon_gold,
    )


def jensen_shannon_distance(
    dist_p: dict[str, float],
    dist_q: dict[str, float],
) -> Optional[float]:
    """
    Bounded [0, 1] Jensen-Shannon distance computed strictly over common supported categories.
    Missing categories are NOT treated as zero frequency; returns None if no common support.
    """
    common_keys = sorted(set(dist_p.keys()).intersection(dist_q.keys()))
    if not common_keys:
        return None

    sum_p = sum(dist_p[k] for k in common_keys)
    sum_q = sum(dist_q[k] for k in common_keys)
    if sum_p <= 0.0 or sum_q <= 0.0:
        return None

    p = [dist_p[k] / sum_p for k in common_keys]
    q = [dist_q[k] / sum_q for k in common_keys]
    m = [0.5 * (pi + qi) for pi, qi in zip(p, q)]

    def _kl(a: list[float], b: list[float]) -> float:
        total = 0.0
        for ai, bi in zip(a, b):
            if ai > 0.0 and bi > 0.0:
                total += ai * math.log2(ai / bi)
        return total

    jsd = 0.5 * _kl(p, m) + 0.5 * _kl(q, m)
    return math.sqrt(max(0.0, jsd))


def _submission_operators(sub: AnnotatorSubmission) -> set[str]:
    ops: set[str] = set()
    for hyp in sub.transition.hypotheses:
        for app in hyp.operator_trace:
            ops.add(app.operator)
    return ops


def evaluate_annotation_batch(
    batch: AnnotationBatch,
    *,
    reliability_threshold: float = 0.67,
    operators: Optional[list[str]] = None,
) -> AgreementReport:
    """
    Evaluate an AnnotationBatch across:
      - Per-operator Krippendorff's alpha & construct reliability gate
      - Blind-vs-contextual delta: P(o | context known) - P(o | context hidden)
      - Translation variance V_T(o) across translation_group_id
      - Falsification false-positive rate on falsification controls
      - Mean pairwise span-overlap post-graph F1 across annotators on the same passage
    """
    observed_ops = set()
    for sub in batch.submissions:
        observed_ops.update(_submission_operators(sub))
    target_ops = sorted(operators if operators is not None else (observed_ops or set(ALL_M1_OPERATORS)))

    # Group submissions by passage_id for agreement & pairwise graph F1
    by_passage: dict[str, list[AnnotatorSubmission]] = defaultdict(list)
    for sub in batch.submissions:
        by_passage[sub.passage_id].append(sub)

    diagnostics: list[OperatorDiagnostics] = []
    for op in target_ops:
        # 1. Krippendorff's alpha (binary presence per submission on each passage)
        units: list[list[Optional[int]]] = []
        for subs in by_passage.values():
            if len(subs) >= 2:
                units.append([1 if op in _submission_operators(s) else 0 for s in subs])
        alpha = krippendorff_alpha_nominal(units)
        gate = (alpha >= reliability_threshold) if alpha is not None else None

        # 2. Blind vs contextual delta
        ctx_subs = [s for s in batch.submissions if not s.blind_mode and not s.is_falsification_control]
        blind_subs = [s for s in batch.submissions if s.blind_mode and not s.is_falsification_control]
        delta: Optional[float] = None
        if ctx_subs and blind_subs:
            p_ctx = sum(1 for s in ctx_subs if op in _submission_operators(s)) / len(ctx_subs)
            p_blind = sum(1 for s in blind_subs if op in _submission_operators(s)) / len(blind_subs)
            delta = round(p_ctx - p_blind, 4)

        # 3. Translation variance V_T(o) across distinct passages sharing a translation_group_id
        by_tgroup: dict[str, dict[str, list[AnnotatorSubmission]]] = defaultdict(lambda: defaultdict(list))
        for s in batch.submissions:
            if s.translation_group_id:
                by_tgroup[s.translation_group_id][s.passage_id].append(s)
        variances: list[float] = []
        for passage_map in by_tgroup.values():
            if len(passage_map) >= 2:
                rates = [
                    sum(1 for s in subs if op in _submission_operators(s)) / len(subs)
                    for subs in passage_map.values()
                ]
                mean_r = sum(rates) / len(rates)
                variances.append(sum((r - mean_r) ** 2 for r in rates) / len(rates))
        t_var = round(sum(variances) / len(variances), 4) if variances else None

        # 4. Falsification false-positive rate
        fals_subs = [s for s in batch.submissions if s.is_falsification_control]
        fp_rate: Optional[float] = None
        if fals_subs:
            fp_rate = round(
                sum(1 for s in fals_subs if op in _submission_operators(s)) / len(fals_subs),
                4,
            )

        diagnostics.append(
            OperatorDiagnostics(
                operator=op,
                krippendorff_alpha=round(alpha, 4) if alpha is not None else None,
                reliability_gate_passed=gate,
                blind_contextual_delta=delta,
                translation_variance=t_var,
                falsification_fp_rate=fp_rate,
            )
        )

    # Mean pairwise post-graph F1 across annotators on the same passage (primary hypothesis)
    f1_scores: list[float] = []
    for subs in by_passage.values():
        if len(subs) < 2:
            continue
        for i in range(len(subs)):
            for j in range(i + 1, len(subs)):
                g_i = subs[i].transition.hypotheses[0].post_graph
                g_j = subs[j].transition.hypotheses[0].post_graph
                f1_scores.append(graph_f1(g_i, g_j).node_f1)

    mean_f1 = round(sum(f1_scores) / len(f1_scores), 4) if f1_scores else None
    return AgreementReport(
        batch_id=batch.batch_id,
        num_submissions=len(batch.submissions),
        reliability_threshold=reliability_threshold,
        operators=diagnostics,
        mean_pairwise_post_graph_f1=mean_f1,
    )
