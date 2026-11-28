from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from philomath.corpus import CorpusDataset, CorpusPassage, load_corpus_jsonl, save_corpus_jsonl
from philomath.schema import SourceRecord

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def test_load_corpus_jsonl_and_blind_export(tmp_path: Path) -> None:
    corpus_path = FIXTURES_DIR / "corpus" / "psa_probe_synthetic.jsonl"
    dataset = load_corpus_jsonl(corpus_path)
    assert len(dataset.passages) == 4
    assert dataset.passages[0].source.author == "Synthetic Author A"

    blinded = dataset.to_blinded()
    for p in blinded.passages:
        assert p.source.author is None
        assert p.source.work is None
        assert p.source.translator is None
        assert p.source.context is None
        assert p.source.id == p.blind_id

    out_file = tmp_path / "blinded.jsonl"
    save_corpus_jsonl(blinded, out_file)
    reloaded = load_corpus_jsonl(out_file)
    assert reloaded == blinded


def test_corpus_rejects_duplicate_blind_or_source_ids() -> None:
    p1 = CorpusPassage(
        source=SourceRecord(id="s1", text="Text A"),
        blind_id="b1",
        sampling_rule="rule_v1",
    )
    p2 = CorpusPassage(
        source=SourceRecord(id="s2", text="Text B"),
        blind_id="b1",
        sampling_rule="rule_v1",
    )
    with pytest.raises(ValidationError, match="Duplicate blind_id"):
        CorpusDataset(passages=[p1, p2])
