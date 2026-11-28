from __future__ import annotations

import json
from pathlib import Path

from philomath.recovery import (
    build_rule_subset_candidates,
    generate_synthetic_dataset,
    generate_synthetic_scenarios,
    recover_constitutions,
    select_discriminating_scenario,
)
from philomath.schema import (
    GraphPattern,
    PhilosophicalConstitution,
    RewriteRule,
)

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures"


def _load_constitution(name: str) -> PhilosophicalConstitution:
    data = json.loads((FIXTURES_DIR / "constitutions" / name).read_text(encoding="utf-8"))
    return PhilosophicalConstitution.model_validate(data)


def test_synthetic_constitution_recovery_recovers_ground_truth_and_generalizes() -> None:
    reval = _load_constitution("revaluator_policy.json")
    skeptic = _load_constitution("skeptic_doubt_suspend.json")

    train_obs, test_obs = generate_synthetic_dataset(reval, num_train=24, num_test=6, seed=42)

    # Candidate rule pool includes true rules + distractor rule from skeptic policy
    rule_pool = [*reval.rewrite_rules, skeptic.rewrite_rules[0]]
    candidates = build_rule_subset_candidates(
        rule_pool,
        precedence_pool=reval.rule_precedence,
        base_name="cand",
    )

    report = recover_constitutions(candidates, train_obs, test_observations=test_obs, seed=42)
    assert report.num_candidates == 8
    assert report.best_constitution_ids == ["cand__r_decouple_hedonic__r_revalue_hedonic"]

    winner = report.candidates[0]
    assert winner.train_exact_match_rate == 1.0
    assert winner.test_exact_match_rate == 1.0
    assert winner.test_mean_edit_distance == 0.0


def test_observational_equivalence_detection_and_eig_discriminating_probe() -> None:
    reval = _load_constitution("revaluator_policy.json")
    # Build two distinct constitutions that agree on hedonic scenarios (kind % 3 == 0)
    # but disagree on sensory scenarios (kind % 3 == 1):
    #   c_base: only revaluator rules
    #   c_plus_doubt: revaluator rules + DOUBT on sensory claims
    c_base = reval.model_copy(deep=True, update={"id": "c_base"})
    c_plus_doubt = reval.model_copy(deep=True, update={"id": "c_plus_doubt"})
    c_plus_doubt.rewrite_rules.append(
        RewriteRule(
            id="r_extra_sensory_doubt",
            description="Doubt sensory claims.",
            trigger=GraphPattern(
                target_kind="node",
                node_type="proposition",
                epistemic_status="asserted",
                required_tags=["sensory"],
            ),
            operator="DOUBT",
        )
    )

    # Train ONLY on hedonic scenarios (indices 0, 3, 6) so both are observationally equivalent
    all_train, all_test = generate_synthetic_dataset(c_base, num_train=9, num_test=6, seed=11)
    hedonic_only_train = [o for o in all_train if "hedonic" in o.pre_graph.id]
    assert len(hedonic_only_train) == 3

    report = recover_constitutions(
        [c_base, c_plus_doubt],
        hedonic_only_train,
        test_observations=all_test,
        seed=11,
    )
    # Both fall into the exact same training observational equivalence class
    assert len(report.equivalence_classes) == 1
    eq = report.equivalence_classes[0]
    assert eq.constitution_ids == ["c_base", "c_plus_doubt"]
    assert eq.splits_on_test is True
    # MDL still prefers the simpler c_base (lower model_bits)
    assert report.best_constitution_ids == ["c_base"]

    # Expected Information Gain probe selector picks a sensory scenario to split them!
    probes = generate_synthetic_scenarios(num_scenarios=6, seed=11)
    best_probe = select_discriminating_scenario([c_base, c_plus_doubt], probes)
    assert best_probe.expected_information_gain_bits == 1.0
    assert best_probe.distinct_outcomes == 2
    # Verify the selected probe is indeed a sensory scenario
    chosen_graph = dict((sid, g) for sid, g, _ in probes)[best_probe.scenario_id]
    assert "sensory" in chosen_graph.id
