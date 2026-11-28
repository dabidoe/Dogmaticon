import json
from pathlib import Path

from philomath.cli import main as cli_main
from philomath.importer import import_workbench_jsonl


def test_import_workbench_jsonl_validates_spans_and_rejects_bad_offsets(tmp_path: Path) -> None:
    text = "These senses are deceptive, and it is wiser not to trust them entirely."
    good = {
        "schema_version": "0.3.0",
        "export_origin": "mythos.quest/philomath",
        "record_id": "rec_good_1",
        "source": {
            "id": "wb_good_1",
            "text": text,
            "author": "René Descartes",
            "work": "Meditations I",
            "language": "en",
        },
        "pre_graph": {
            "id": "g_pre_wb_good_1",
            "provenance": "explicit_in_text",
            "nodes": [
                {
                    "id": "n_pre_1",
                    "type": "proposition",
                    "content": "Senses deceive",
                    "epistemic_status": "asserted",
                    "provenance": "explicit_in_text",
                    "evidence_spans": [
                        {
                            "source_id": "wb_good_1",
                            "start": 0,
                            "end": 26,
                            "excerpt": text[0:26],
                        }
                    ],
                }
            ],
            "edges": [],
        },
        "post_graph": {
            "id": "g_post_wb_good_1",
            "provenance": "annotator_reconstruction",
            "nodes": [
                {
                    "id": "n_post_1",
                    "type": "judgment",
                    "content": "Do not trust senses entirely",
                    "epistemic_status": "questioned",
                    "provenance": "annotator_reconstruction",
                    "evidence_spans": [],
                }
            ],
            "edges": [],
        },
        "operator_sequence": [
            {
                "order": 1,
                "operator": "DOUBT",
                "target": "Sensory trust",
                "transformation": "Marks sensory reliability questioned.",
                "evidence_spans": [
                    {
                        "source_id": "wb_good_1",
                        "start": 0,
                        "end": 26,
                        "excerpt": text[0:26],
                    }
                ],
            }
        ],
        "human_feedback": {"verdict": "nailed_it", "note": "Verified."},
    }

    bad = json.loads(json.dumps(good))
    bad["record_id"] = "rec_bad_offset"
    bad["operator_sequence"][0]["evidence_spans"][0]["excerpt"] = "hallucinated quote"

    jsonl_path = tmp_path / "export.jsonl"
    jsonl_path.write_text(json.dumps(good) + "\n" + json.dumps(bad) + "\n", encoding="utf-8")

    report = import_workbench_jsonl(jsonl_path)
    assert report.total_lines == 2
    assert report.imported == 1
    assert report.failed == 1
    assert report.graded_counts == {"nailed_it": 1}
    assert report.operator_counts == {"DOUBT": 1}
    assert report.verified_spans_total == 2
    assert report.failures[0].record_id == "rec_bad_offset"

    # CLI exits 0 on clean file
    clean_path = tmp_path / "clean.jsonl"
    clean_path.write_text(json.dumps(good) + "\n", encoding="utf-8")
    assert cli_main(["import-workbench", str(clean_path)]) == 0
