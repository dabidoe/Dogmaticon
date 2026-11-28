from __future__ import annotations

from pathlib import Path
from typing import Any, Optional

from philomath.corpus import CorpusPassage, load_corpus_jsonl
from philomath.extract import RuleBasedBaselineBackend, StructuredExtractor

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


class _BrokenOffsetBackend:
    """Mock backend that fabricates an invalid EvidenceSpan offset to test strict rejection."""

    backend_name = "broken_mock"
    model_version = "0.0.1"
    prompt_template = "broken_mock_prompt"

    def extract_raw(self, passage: CorpusPassage, *, seed: Optional[int] = None) -> dict[str, Any]:
        del seed
        return {
            "id": f"tr_{passage.source.id}",
            "sources": [passage.source.model_dump()],
            "hypotheses": [
                {
                    "id": "h1",
                    "pre_graph": {
                        "id": "g1",
                        "nodes": [
                            {
                                "id": "n1",
                                "type": "proposition",
                                "content": "Fabricated",
                                "evidence_spans": [
                                    {
                                        "source_id": passage.source.id,
                                        "start": 0,
                                        "end": 5,
                                        "excerpt": "WRONG",
                                    }
                                ],
                            }
                        ],
                        "edges": [],
                    },
                    "post_graph": {"id": "g2", "nodes": [], "edges": []},
                }
            ],
        }


def test_rule_based_baseline_extracts_valid_transitions_offline() -> None:
    dataset = load_corpus_jsonl(FIXTURES_DIR / "corpus" / "psa_probe_synthetic.jsonl")
    extractor = StructuredExtractor(RuleBasedBaselineBackend())
    record = extractor.extract_dataset(dataset, seed=42)

    assert record.total_passages == 4
    assert record.succeeded == 4
    assert record.failed == 0
    assert record.seed == 42
    assert record.cost_usd is None

    by_src = {t.sources[0].id: t for t in record.transitions}
    assert by_src["p_syn_01"].hypotheses[0].operator_trace[0].operator == "DECOUPLE"
    assert by_src["p_syn_02_t1"].hypotheses[0].operator_trace[0].operator == "DOUBT"
    assert by_src["p_syn_02_t2"].hypotheses[0].operator_trace[0].operator == "DOUBT"
    # Falsification control produces no spurious operator
    assert by_src["p_syn_fals_01"].hypotheses[0].operator_trace == []


def test_structured_extractor_rejects_fabricated_offsets_explicitly() -> None:
    dataset = load_corpus_jsonl(FIXTURES_DIR / "corpus" / "psa_probe_synthetic.jsonl")
    extractor = StructuredExtractor(_BrokenOffsetBackend())
    record = extractor.extract_dataset(dataset, seed=0)

    assert record.succeeded == 0
    assert record.failed == 4
    assert all("excerpt mismatch" in f.error for f in record.failures)
