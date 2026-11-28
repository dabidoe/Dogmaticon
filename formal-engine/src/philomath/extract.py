from __future__ import annotations

import hashlib
import re
from typing import Any, Optional, Protocol

from pydantic import Field, ValidationError

from philomath.corpus import CorpusDataset, CorpusPassage
from philomath.operators import op_decouple, op_doubt
from philomath.schema import (
    EvidenceSpan,
    GraphEdge,
    GraphNode,
    PhilosophicalTransition,
    RhetoricalFrame,
    SemanticGraph,
    StrictModel,
    TransitionHypothesis,
    UncertaintyRecord,
)


class ExtractionBackend(Protocol):
    """Protocol for offline baselines or external structured-output LLM extraction adapters."""

    backend_name: str
    model_version: str
    prompt_template: str

    def extract_raw(self, passage: CorpusPassage, *, seed: Optional[int] = None) -> dict[str, Any]:
        """Return a raw JSON-compatible dict claiming to be a PhilosophicalTransition."""
        ...


class ExtractionFailure(StrictModel):
    passage_id: str
    error: str


class ExtractionRunRecord(StrictModel):
    """Reproducible experiment record for an extraction run (seeds, versions, failures, costs)."""

    backend_name: str
    model_version: str
    prompt_sha256: str
    seed: Optional[int] = None
    total_passages: int
    succeeded: int
    failed: int
    cost_usd: Optional[float] = None
    transitions: list[PhilosophicalTransition] = Field(default_factory=list)
    failures: list[ExtractionFailure] = Field(default_factory=list)


class RuleBasedBaselineBackend:
    """
    Simple, deterministic lexical baseline extractor.
    Serves as the required offline baseline against which future LLM/ML extractors are compared.
    """

    backend_name = "rule_based_baseline"
    model_version = "0.2.0"
    prompt_template = "deterministic_lexical_rules_v1"

    _DOUBT_RE = re.compile(r"\b(doubt|doubted|deceive|uncertain|question)\b", re.IGNORECASE)
    _DECOUPLE_RE = re.compile(r"\b(does not guarantee|does not imply|need not)\b", re.IGNORECASE)

    def extract_raw(self, passage: CorpusPassage, *, seed: Optional[int] = None) -> dict[str, Any]:
        del seed
        src = passage.source
        text = src.text
        full_span = EvidenceSpan(source_id=src.id, start=0, end=len(text), excerpt=text)

        doubt_match = self._DOUBT_RE.search(text)
        decouple_match = self._DECOUPLE_RE.search(text)

        if decouple_match:
            span = EvidenceSpan(
                source_id=src.id,
                start=decouple_match.start(),
                end=decouple_match.end(),
                excerpt=text[decouple_match.start() : decouple_match.end()],
            )
            pre = SemanticGraph(
                id=f"g_pre_{src.id}",
                provenance="annotator_reconstruction",
                nodes=[
                    GraphNode(
                        id="n_antecedent",
                        type="proposition",
                        content="Antecedent condition",
                        epistemic_status="asserted",
                        provenance="annotator_reconstruction",
                        evidence_spans=[full_span],
                    ),
                    GraphNode(
                        id="n_consequent",
                        type="value",
                        content="Consequent claim",
                        epistemic_status="asserted",
                        provenance="annotator_reconstruction",
                        evidence_spans=[full_span],
                    ),
                ],
                edges=[
                    GraphEdge(
                        id="e_imp",
                        source="n_antecedent",
                        target="n_consequent",
                        type="implies",
                        epistemic_status="asserted",
                        provenance="annotator_reconstruction",
                        evidence_spans=[span],
                    )
                ],
            )
            post, trace = op_decouple(pre, "e_imp", qualifier="lexical_baseline_decouple")
            traces = [trace]
        elif doubt_match:
            span = EvidenceSpan(
                source_id=src.id,
                start=doubt_match.start(),
                end=doubt_match.end(),
                excerpt=text[doubt_match.start() : doubt_match.end()],
            )
            pre = SemanticGraph(
                id=f"g_pre_{src.id}",
                provenance="explicit_in_text",
                nodes=[
                    GraphNode(
                        id="n_claim",
                        type="proposition",
                        content=text,
                        epistemic_status="asserted",
                        provenance="explicit_in_text",
                        evidence_spans=[span],
                    )
                ],
                edges=[],
            )
            post, trace = op_doubt(pre, "n_claim")
            traces = [trace]
        else:
            pre = SemanticGraph(
                id=f"g_pre_{src.id}",
                provenance="explicit_in_text",
                nodes=[
                    GraphNode(
                        id="n_claim",
                        type="proposition",
                        content=text,
                        epistemic_status="asserted",
                        provenance="explicit_in_text",
                        evidence_spans=[full_span],
                    )
                ],
                edges=[],
            )
            post = pre.model_copy(deep=True, update={"id": f"g_post_{src.id}"})
            traces = []

        transition = PhilosophicalTransition(
            id=f"tr_{src.id}",
            sources=[src],
            hypotheses=[
                TransitionHypothesis(
                    id="h_baseline",
                    annotator=f"{self.backend_name}:{self.model_version}",
                    pre_graph=pre,
                    operator_trace=traces,
                    post_graph=post,
                    rhetorical_frame=RhetoricalFrame(
                        speech_act="assertion",
                        mode="unknown",
                        endorsement="unknown",
                    ),
                    uncertainty=UncertaintyRecord(
                        epistemic_notes="Produced by deterministic lexical baseline; no rhetorical inference."
                    ),
                )
            ],
        )
        return transition.model_dump()


class StructuredExtractor:
    """
    Runs an ExtractionBackend and strictly validates every returned PhilosophicalTransition,
    including exact Unicode codepoint EvidenceSpan verification. Never silently mutates offsets.
    """

    def __init__(self, backend: ExtractionBackend) -> None:
        self.backend = backend

    def extract_dataset(
        self,
        dataset: CorpusDataset,
        *,
        seed: Optional[int] = 0,
    ) -> ExtractionRunRecord:
        prompt_hash = hashlib.sha256(self.backend.prompt_template.encode("utf-8")).hexdigest()[:16]
        transitions: list[PhilosophicalTransition] = []
        failures: list[ExtractionFailure] = []

        for passage in dataset.passages:
            try:
                raw = self.backend.extract_raw(passage, seed=seed)
                validated = PhilosophicalTransition.model_validate(raw)
                transitions.append(validated)
            except (ValidationError, ValueError, KeyError, TypeError) as exc:
                failures.append(
                    ExtractionFailure(
                        passage_id=passage.source.id,
                        error=str(exc),
                    )
                )

        return ExtractionRunRecord(
            backend_name=self.backend.backend_name,
            model_version=self.backend.model_version,
            prompt_sha256=prompt_hash,
            seed=seed,
            total_passages=len(dataset.passages),
            succeeded=len(transitions),
            failed=len(failures),
            cost_usd=None,
            transitions=transitions,
            failures=failures,
        )
