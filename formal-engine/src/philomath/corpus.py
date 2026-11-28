from __future__ import annotations

import json
from pathlib import Path
from typing import Literal, Optional

from pydantic import Field, model_validator

from philomath.schema import PhilosophicalTransition, SourceRecord, StrictModel

CorpusSplit = Literal["train", "dev", "test", "probe_psa10", "falsification"]


class CorpusPassage(StrictModel):
    """A provenance-tracked passage entry in a PHILOMATH corpus."""

    source: SourceRecord
    blind_id: str = Field(min_length=1)
    corpus_split: CorpusSplit = "probe_psa10"
    sampling_rule: str = Field(min_length=1)
    is_falsification_control: bool = False
    translation_group_id: Optional[str] = None
    expected_absent_operators: list[str] = Field(default_factory=list)

    def to_blinded(self) -> CorpusPassage:
        """Return a blinded copy stripping author, work, edition, translator, date, and context."""
        blinded_source = self.source.model_copy(
            deep=True,
            update={
                "id": self.blind_id,
                "author": None,
                "work": None,
                "edition": None,
                "translator": None,
                "date": None,
                "location": None,
                "context": None,
            },
        )
        return self.model_copy(deep=True, update={"source": blinded_source})


class CorpusDataset(StrictModel):
    """Validated collection of CorpusPassages with uniqueness and provenance invariants."""

    schema_version: str = "0.2.0"
    passages: list[CorpusPassage] = Field(min_length=1)

    @model_validator(mode="after")
    def _validate_unique_ids(self) -> CorpusDataset:
        source_ids: set[str] = set()
        blind_ids: set[str] = set()
        for p in self.passages:
            if p.source.id in source_ids:
                raise ValueError(f"Duplicate source.id '{p.source.id}' in CorpusDataset.")
            if p.blind_id in blind_ids:
                raise ValueError(f"Duplicate blind_id '{p.blind_id}' in CorpusDataset.")
            source_ids.add(p.source.id)
            blind_ids.add(p.blind_id)
        return self

    def to_blinded(self) -> CorpusDataset:
        return CorpusDataset(
            schema_version=self.schema_version,
            passages=[p.to_blinded() for p in self.passages],
        )


class AnnotatorSubmission(StrictModel):
    """One annotator's PhilosophicalTransition for a specific passage under a known condition."""

    annotator_id: str = Field(min_length=1)
    passage_id: str = Field(min_length=1)
    blind_mode: bool
    translation_group_id: Optional[str] = None
    is_falsification_control: bool = False
    protocol_version: str = "0.2.0"
    transition: PhilosophicalTransition


class AnnotationBatch(StrictModel):
    """Multi-annotator batch used to evaluate agreement, blind delta, and translation variance."""

    schema_version: str = "0.2.0"
    batch_id: str = Field(min_length=1)
    submissions: list[AnnotatorSubmission] = Field(min_length=1)


def load_corpus_jsonl(path: Path) -> CorpusDataset:
    """Load and validate a CorpusDataset from a JSONL file (one CorpusPassage per line)."""
    passages: list[CorpusPassage] = []
    for line_no, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        stripped = raw_line.strip()
        if not stripped:
            continue
        try:
            data = json.loads(stripped)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSON on line {line_no} of '{path}': {exc}") from exc
        passages.append(CorpusPassage.model_validate(data))
    return CorpusDataset(passages=passages)


def save_corpus_jsonl(dataset: CorpusDataset, path: Path) -> None:
    """Write a CorpusDataset to JSONL (one compact JSON object per line)."""
    lines = [p.model_dump_json() for p in dataset.passages]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
