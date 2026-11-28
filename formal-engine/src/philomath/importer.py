"""
Phase 3 Bridge — Import verified analyses exported from `mythos.quest/philomath`
(`/api/philomath/export.jsonl`) into strict `philomath-lab` Pydantic models for
formal agreement, MDL, and constitution-recovery benchmarking.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any, Optional

from pydantic import Field, ValidationError

from philomath.schema import (
    EpistemicStatus,
    EvidenceSpan,
    GraphNode,
    NodeType,
    PhilosophicalTransition,
    ProvenanceOrigin,
    RhetoricalFrame,
    SemanticGraph,
    SourceRecord,
    StrictModel,
    TransitionHypothesis,
    UncertaintyRecord,
)

_VALID_EPISTEMIC: set[str] = {"asserted", "questioned", "contested", "suspended", "rejected", "unknown"}
_VALID_NODE_TYPES: set[str] = {
    "entity", "event", "proposition", "assumption", "value", "goal", "experience", "judgment", "identity"
}
_VALID_PROVENANCE: set[str] = {
    "explicit_in_text", "established_in_prior_passage", "annotator_reconstruction", "inferred_by_operator", "unknown"
}


class WorkbenchImportFailure(StrictModel):
    line: int
    record_id: str
    error: str


class WorkbenchImportReport(StrictModel):
    total_lines: int
    imported: int
    failed: int
    graded_counts: dict[str, int] = Field(default_factory=dict)
    operator_counts: dict[str, int] = Field(default_factory=dict)
    verified_spans_total: int = 0
    transitions: list[PhilosophicalTransition] = Field(default_factory=list)
    failures: list[WorkbenchImportFailure] = Field(default_factory=list)


def _coerce_epistemic(raw: Optional[str]) -> EpistemicStatus:
    val = str(raw or "").strip().lower()
    if val in _VALID_EPISTEMIC:
        return val  # type: ignore[return-value]
    if val in {"presupposed", "inferred", "revalued"}:
        return "asserted"
    return "unknown"


def _coerce_node_type(raw: Optional[str]) -> NodeType:
    val = str(raw or "").strip().lower()
    if val in _VALID_NODE_TYPES:
        return val  # type: ignore[return-value]
    return "proposition"


def _coerce_provenance(raw: Optional[str]) -> ProvenanceOrigin:
    val = str(raw or "").strip().lower()
    if val in _VALID_PROVENANCE:
        return val  # type: ignore[return-value]
    return "annotator_reconstruction"


def _build_nodes(raw_nodes: list[dict[str, Any]], source_id: str) -> tuple[list[GraphNode], int]:
    nodes: list[GraphNode] = []
    span_count = 0
    for idx, item in enumerate(raw_nodes):
        spans: list[EvidenceSpan] = []
        for sp in item.get("evidence_spans") or []:
            spans.append(
                EvidenceSpan(
                    source_id=str(sp.get("source_id") or source_id),
                    start=int(sp["start"]),
                    end=int(sp["end"]),
                    excerpt=str(sp["excerpt"]),
                )
            )
            span_count += 1
        nodes.append(
            GraphNode(
                id=str(item.get("id") or f"n_{idx + 1}"),
                type=_coerce_node_type(item.get("type")),
                content=str(item.get("content") or "Unspecified node"),
                epistemic_status=_coerce_epistemic(item.get("epistemic_status")),
                provenance=_coerce_provenance(item.get("provenance")),
                evidence_spans=spans,
            )
        )
    return nodes, span_count


def convert_workbench_record(raw: dict[str, Any]) -> tuple[PhilosophicalTransition, int, list[str], Optional[str]]:
    """
    Convert one JSONL object exported by `mythos.quest/philomath` into a strictly
    validated `PhilosophicalTransition` (checking exact Unicode EvidenceSpan offsets).
    """
    src_raw = raw.get("source") or {}
    source = SourceRecord(
        id=str(src_raw.get("id") or raw.get("record_id") or "wb_src"),
        text=str(src_raw.get("text") or ""),
        author=src_raw.get("author"),
        work=src_raw.get("work"),
        edition=src_raw.get("edition"),
        translator=src_raw.get("translator"),
        language=src_raw.get("language") or "en",
        date=src_raw.get("date"),
        location=src_raw.get("location"),
        license=src_raw.get("license") or "user_submitted_research",
        witness_type="quotation_in_context" if src_raw.get("context") else "synthetic",
        context=src_raw.get("context"),
    )

    pre_raw = raw.get("pre_graph") or {}
    post_raw = raw.get("post_graph") or {}
    pre_nodes, pre_spans = _build_nodes(pre_raw.get("nodes") or [], source.id)
    post_nodes, post_spans = _build_nodes(post_raw.get("nodes") or [], source.id)
    if not pre_nodes:
        pre_nodes = [
            GraphNode(
                id="n_pre_1",
                type="proposition",
                content=source.text[:240],
                epistemic_status="asserted",
                provenance="explicit_in_text",
                evidence_spans=[EvidenceSpan(source_id=source.id, start=0, end=len(source.text), excerpt=source.text)],
            )
        ]
        pre_spans += 1
    if not post_nodes:
        post_nodes = [n.model_copy(deep=True) for n in pre_nodes]

    pre_graph = SemanticGraph(
        id=str(pre_raw.get("id") or f"g_pre_{source.id}"),
        provenance=_coerce_provenance(pre_raw.get("provenance")),
        nodes=pre_nodes,
        edges=[],
    )
    post_graph = SemanticGraph(
        id=str(post_raw.get("id") or f"g_post_{source.id}"),
        provenance=_coerce_provenance(post_raw.get("provenance")),
        nodes=post_nodes,
        edges=[],
    )

    # Verify operator_sequence EvidenceSpan offsets directly against source.text
    # (pre_graph and post_graph EvidenceSpans are automatically verified by PhilosophicalTransition!)
    op_names: list[str] = []
    op_spans = 0
    for step in raw.get("operator_sequence") or []:
        op_id = str(step.get("operator") or "").strip().upper()
        if op_id:
            op_names.append(op_id)
        for sp in step.get("evidence_spans") or []:
            ev = EvidenceSpan(
                source_id=str(sp.get("source_id") or source.id),
                start=int(sp["start"]),
                end=int(sp["end"]),
                excerpt=str(sp["excerpt"]),
            )
            actual = source.text[ev.start : ev.end]
            if actual != ev.excerpt:
                raise ValueError(
                    f"Operator span mismatch [{ev.start}:{ev.end}]: expected {ev.excerpt!r}, got {actual!r}"
                )
            op_spans += 1

    feedback = raw.get("human_feedback") or {}
    verdict = feedback.get("verdict") if isinstance(feedback, dict) else None
    competing = raw.get("competing_reading")
    notes_parts = []
    if verdict:
        notes_parts.append(f"human_verdict={verdict}")
    if isinstance(feedback, dict) and feedback.get("note"):
        notes_parts.append(f"note={feedback['note']}")
    if isinstance(competing, dict) and competing.get("summary"):
        notes_parts.append(f"competing_reading={competing['summary']}")

    transition = PhilosophicalTransition(
        id=f"tr_{raw.get('record_id') or source.id}",
        sources=[source],
        hypotheses=[
            TransitionHypothesis(
                id="h_workbench",
                rhetorical_frame=RhetoricalFrame(
                    speech_act="unknown",
                    mode="unknown",
                    endorsement="unknown",
                    notes=str((raw.get("rhetorical_frame") or {}).get("stance") or "") or None,
                ),
                pre_graph=pre_graph,
                post_graph=post_graph,
                operator_trace=[],
                uncertainty=UncertaintyRecord(
                    epistemic_notes=" | ".join(notes_parts) or None,
                    contested_points=[competing["summary"]] if isinstance(competing, dict) and competing.get("summary") else [],
                ),
                annotator="mythos.quest/philomath",
            )
        ],
    )
    return transition, (pre_spans + post_spans + op_spans), op_names, verdict


def import_workbench_jsonl(path: Path) -> WorkbenchImportReport:
    """Load, validate, and summarize a `philomath-verified-corpus.jsonl` export file."""
    lines = [ln.strip() for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    transitions: list[PhilosophicalTransition] = []
    failures: list[WorkbenchImportFailure] = []
    verdicts: Counter[str] = Counter()
    operators: Counter[str] = Counter()
    verified_spans_total = 0

    for idx, line in enumerate(lines, start=1):
        rec_id = f"line_{idx}"
        try:
            raw = json.loads(line)
            rec_id = str(raw.get("record_id") or rec_id)
            tr, span_count, ops, verdict = convert_workbench_record(raw)
            transitions.append(tr)
            verified_spans_total += span_count
            operators.update(ops)
            verdicts[verdict or "ungraded"] += 1
        except (json.JSONDecodeError, ValidationError, ValueError, KeyError, TypeError) as exc:
            failures.append(WorkbenchImportFailure(line=idx, record_id=rec_id, error=str(exc)))

    return WorkbenchImportReport(
        total_lines=len(lines),
        imported=len(transitions),
        failed=len(failures),
        graded_counts=dict(verdicts),
        operator_counts=dict(operators),
        verified_spans_total=verified_spans_total,
        transitions=transitions,
        failures=failures,
    )
