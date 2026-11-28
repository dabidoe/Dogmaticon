from __future__ import annotations

import json
from pathlib import Path

from philomath.cli import main

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def test_cli_validate_valid_and_invalid_fixtures(capsys) -> None:
    valid_path = str(FIXTURES_DIR / "transitions" / "pleasure_decouple_revalue.json")
    assert main(["validate", valid_path]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["valid"] is True
    assert out["kind"] == "transition"
    assert len(out["hypotheses"]) == 2

    invalid_path = str(FIXTURES_DIR / "transitions" / "invalid_bad_offset.json")
    assert main(["validate", invalid_path]) == 1
    err = json.loads(capsys.readouterr().err)
    assert err["valid"] is False


def test_cli_transform_and_execute(capsys) -> None:
    tr_path = str(FIXTURES_DIR / "transitions" / "cogito_doubt.json")
    assert main(["transform", tr_path, "--operator", "DOUBT", "--target", "n_sensory"]) == 0
    tr_out = json.loads(capsys.readouterr().out)
    assert tr_out["trace"]["operator"] == "DOUBT"
    assert tr_out["output_graph"]["nodes"][0]["epistemic_status"] == "questioned"

    pleasure_path = str(FIXTURES_DIR / "transitions" / "pleasure_decouple_revalue.json")
    const_path = str(FIXTURES_DIR / "constitutions" / "revaluator_policy.json")
    assert (
        main(
            [
                "execute",
                pleasure_path,
                const_path,
                "--hypothesis",
                "h1",
                "--context-json",
                '{"cognitive_load": "calm"}',
            ]
        )
        == 0
    )
    ex_out = json.loads(capsys.readouterr().out)
    assert ex_out["branches"][0]["termination"] == "CONVERGED"
    assert [t["operator"] for t in ex_out["branches"][0]["trace"]] == ["DECOUPLE", "REVALUE"]


def test_cli_check_constitution_single_and_compose(capsys) -> None:
    conflict_path = str(FIXTURES_DIR / "constitutions" / "conflicting_policy.json")
    assert main(["check-constitution", conflict_path]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["has_conflicts"] is True

    skeptic_path = str(FIXTURES_DIR / "constitutions" / "skeptic_doubt_suspend.json")
    reval_path = str(FIXTURES_DIR / "constitutions" / "revaluator_policy.json")
    assert main(["check-constitution", skeptic_path, "--compose", reval_path]) == 0
    comp_out = json.loads(capsys.readouterr().out)
    assert comp_out["has_conflicts"] is True


def test_cli_blind_export_and_extract(capsys, tmp_path: Path) -> None:
    corpus_path = str(FIXTURES_DIR / "corpus" / "psa_probe_synthetic.jsonl")
    blind_out = tmp_path / "blinded.jsonl"
    assert main(["blind-export", corpus_path, "--out", str(blind_out)]) == 0
    b_res = json.loads(capsys.readouterr().out)
    assert b_res["exported"] == 4
    assert blind_out.exists()

    assert main(["extract", corpus_path, "--backend", "baseline", "--seed", "7"]) == 0
    e_res = json.loads(capsys.readouterr().out)
    assert e_res["succeeded"] == 4
    assert e_res["failed"] == 0
    assert e_res["seed"] == 7


def test_cli_evaluate_mdl_and_recover_demo(capsys) -> None:
    const_path = str(FIXTURES_DIR / "constitutions" / "revaluator_policy.json")
    tr_path = str(FIXTURES_DIR / "transitions" / "pleasure_decouple_revalue.json")
    assert main(["evaluate-mdl", const_path, tr_path]) == 0
    mdl_out = json.loads(capsys.readouterr().out)
    assert mdl_out["constitution_id"] == "const_revaluator"
    assert mdl_out["num_observations"] == 1

    assert main(["recover-demo", const_path, "--num-train", "24", "--num-test", "6", "--seed", "42"]) == 0
    rec_out = json.loads(capsys.readouterr().out)
    assert rec_out["best_constitution_ids"] == ["cand__r_decouple_hedonic__r_revalue_hedonic"]
    assert rec_out["candidates"][0]["test_exact_match_rate"] == 1.0
