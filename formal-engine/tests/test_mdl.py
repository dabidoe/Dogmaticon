from __future__ import annotations

import json
from pathlib import Path

from philomath.mdl import (
    evaluate_mdl,
    model_description_length,
)
from philomath.recovery import generate_synthetic_dataset
from philomath.schema import GraphPattern, PhilosophicalConstitution, RewriteRule

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def _load_constitution(name: str) -> PhilosophicalConstitution:
    data = json.loads((FIXTURES_DIR / "constitutions" / name).read_text(encoding="utf-8"))
    return PhilosophicalConstitution.model_validate(data)


def test_mdl_penalizes_underfitting_and_overfitting_bloat() -> None:
    ground_truth = _load_constitution("revaluator_policy.json")
    train_obs, _ = generate_synthetic_dataset(ground_truth, num_train=12, num_test=0, seed=7)

    # 1. Ground truth achieves 0 residual bits and saves bits over null baseline
    rep_true = evaluate_mdl(ground_truth, train_obs)
    assert rep_true.exact_match_rate == 1.0
    assert rep_true.residual_bits == 0.0
    assert rep_true.bits_saved_vs_null > 0.0

    # 2. Null constitution (0 rules) has 0 model bits but high residual bits
    null_const = PhilosophicalConstitution(id="const_null", name="Null")
    rep_null = evaluate_mdl(null_const, train_obs)
    assert rep_null.model_bits == 0.0
    assert rep_null.residual_bits > 0.0
    assert rep_true.total_bits < rep_null.total_bits

    # 3. Bloated constitution (adding unused redundant rules) has same residual (0)
    #    but strictly higher total MDL bits than ground_truth
    bloated = ground_truth.model_copy(deep=True)
    bloated.id = "const_bloated"
    bloated.rewrite_rules.append(
        RewriteRule(
            id="r_unused_bloat",
            description="Unused rule that never triggers on hedonic observations.",
            trigger=GraphPattern(
                target_kind="node",
                node_type="identity",
                required_tags=["unused_tag"],
            ),
            operator="DOUBT",
        )
    )
    rep_bloated = evaluate_mdl(bloated, train_obs)
    assert rep_bloated.residual_bits == 0.0
    assert model_description_length(bloated) > model_description_length(ground_truth)
    assert rep_bloated.total_bits > rep_true.total_bits
