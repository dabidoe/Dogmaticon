from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Optional

from pydantic import ValidationError

from philomath.corpus import AnnotationBatch, load_corpus_jsonl, save_corpus_jsonl
from philomath.extract import RuleBasedBaselineBackend, StructuredExtractor
from philomath.graph import canonical_graph_hash, reconstructed_premise_count
from philomath.importer import import_workbench_jsonl
from philomath.mdl import TransitionObservation, evaluate_mdl
from philomath.metrics import evaluate_annotation_batch
from philomath.operators import OperatorError, apply_operator
from philomath.recovery import (
    build_rule_subset_candidates,
    generate_synthetic_dataset,
    recover_constitutions,
)
from philomath.runtime import (
    check_constitution_conflicts,
    compose_constitutions,
    execute,
)
from philomath.schema import PhilosophicalConstitution, PhilosophicalTransition


def _load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _select_hypothesis(transition: PhilosophicalTransition, hypothesis_id: Optional[str]):
    if hypothesis_id is None:
        return transition.hypotheses[0]
    for hyp in transition.hypotheses:
        if hyp.id == hypothesis_id:
            return hyp
    raise ValueError(f"Hypothesis '{hypothesis_id}' not found in transition '{transition.id}'.")


def _cmd_validate(args: argparse.Namespace) -> int:
    data = _load_json(Path(args.path))
    kind = args.kind
    if kind == "auto":
        kind = "constitution" if "rewrite_rules" in data else "transition"

    try:
        if kind == "constitution":
            model = PhilosophicalConstitution.model_validate(data)
            summary = {
                "valid": True,
                "kind": "constitution",
                "id": model.id,
                "name": model.name,
                "rules": len(model.rewrite_rules),
                "value_relations": len(model.value_relations),
            }
        else:
            model = PhilosophicalTransition.model_validate(data)
            summary = {
                "valid": True,
                "kind": "transition",
                "id": model.id,
                "sources": len(model.sources),
                "hypotheses": [
                    {
                        "id": h.id,
                        "pre_graph_hash": canonical_graph_hash(h.pre_graph),
                        "post_graph_hash": canonical_graph_hash(h.post_graph),
                        "reconstructed_premises": reconstructed_premise_count(h.pre_graph),
                        "rhetorical_mode": h.rhetorical_frame.mode,
                    }
                    for h in model.hypotheses
                ],
            }
    except ValidationError as exc:
        print(
            json.dumps({"valid": False, "errors": json.loads(exc.json())}, indent=2),
            file=sys.stderr,
        )
        return 1

    print(json.dumps(summary, indent=2))
    return 0


def _cmd_transform(args: argparse.Namespace) -> int:
    transition = PhilosophicalTransition.model_validate(_load_json(Path(args.transition)))
    hyp = _select_hypothesis(transition, args.hypothesis)
    params = json.loads(args.params_json) if args.params_json else {}

    try:
        new_graph, trace = apply_operator(
            hyp.pre_graph,
            args.operator,
            args.target,
            parameters=params,
        )
    except OperatorError as exc:
        print(json.dumps({"error": str(exc)}, indent=2), file=sys.stderr)
        return 1

    output = {
        "transition_id": transition.id,
        "hypothesis_id": hyp.id,
        "trace": trace.model_dump(),
        "output_graph": new_graph.model_dump(),
    }
    print(json.dumps(output, indent=2))
    return 0


def _cmd_execute(args: argparse.Namespace) -> int:
    transition = PhilosophicalTransition.model_validate(_load_json(Path(args.transition)))
    constitution = PhilosophicalConstitution.model_validate(_load_json(Path(args.constitution)))
    hyp = _select_hypothesis(transition, args.hypothesis)
    context = json.loads(args.context_json) if args.context_json else {}

    result = execute(
        hyp.pre_graph,
        constitution,
        context=context,
        max_steps=args.max_steps,
        conflict_policy=args.conflict_policy,
    )
    print(json.dumps(result.model_dump(), indent=2))
    return 0


def _cmd_check_constitution(args: argparse.Namespace) -> int:
    const_a = PhilosophicalConstitution.model_validate(_load_json(Path(args.constitution)))
    if args.compose:
        const_b = PhilosophicalConstitution.model_validate(_load_json(Path(args.compose)))
        composed, report = compose_constitutions(const_a, const_b)
        payload = {
            "composed_id": composed.id,
            "has_conflicts": report.has_conflicts,
            "report": report.model_dump(),
        }
    else:
        report = check_constitution_conflicts(const_a)
        payload = {
            "has_conflicts": report.has_conflicts,
            "report": report.model_dump(),
        }
    print(json.dumps(payload, indent=2))
    return 0


def _cmd_blind_export(args: argparse.Namespace) -> int:
    dataset = load_corpus_jsonl(Path(args.corpus))
    blinded = dataset.to_blinded()
    out_path = Path(args.out)
    save_corpus_jsonl(blinded, out_path)
    print(
        json.dumps(
            {"exported": len(blinded.passages), "out": str(out_path)},
            indent=2,
        )
    )
    return 0


def _cmd_evaluate_agreement(args: argparse.Namespace) -> int:
    batch = AnnotationBatch.model_validate(_load_json(Path(args.annotations)))
    report = evaluate_annotation_batch(batch, reliability_threshold=args.threshold)
    print(json.dumps(report.model_dump(), indent=2))
    return 0


def _cmd_extract(args: argparse.Namespace) -> int:
    dataset = load_corpus_jsonl(Path(args.corpus))
    if args.backend != "baseline":
        print(
            json.dumps({"error": f"Unsupported offline backend '{args.backend}'."}),
            file=sys.stderr,
        )
        return 1
    extractor = StructuredExtractor(RuleBasedBaselineBackend())
    record = extractor.extract_dataset(dataset, seed=args.seed)
    print(json.dumps(record.model_dump(), indent=2))
    return 0


def _cmd_evaluate_mdl(args: argparse.Namespace) -> int:
    const = PhilosophicalConstitution.model_validate(_load_json(Path(args.constitution)))
    obs_list: list[TransitionObservation] = []
    for raw_path in args.transitions:
        tr = PhilosophicalTransition.model_validate(_load_json(Path(raw_path)))
        hyp = tr.hypotheses[0]
        obs_list.append(
            TransitionObservation(
                id=f"{tr.id}:{hyp.id}",
                pre_graph=hyp.pre_graph,
                post_graph=hyp.post_graph,
            )
        )
    report = evaluate_mdl(const, obs_list)
    print(json.dumps(report.model_dump(), indent=2))
    return 0


def _cmd_recover_demo(args: argparse.Namespace) -> int:
    ground_truth = PhilosophicalConstitution.model_validate(_load_json(Path(args.constitution)))
    train_obs, test_obs = generate_synthetic_dataset(
        ground_truth,
        num_train=args.num_train,
        num_test=args.num_test,
        seed=args.seed,
    )
    candidates = build_rule_subset_candidates(
        ground_truth.rewrite_rules,
        precedence_pool=ground_truth.rule_precedence,
        base_name="cand",
    )
    report = recover_constitutions(
        candidates,
        train_obs,
        test_observations=test_obs,
        seed=args.seed,
    )
    print(json.dumps(report.model_dump(), indent=2))
    return 0


def _cmd_import_workbench(args: argparse.Namespace) -> int:
    report = import_workbench_jsonl(Path(args.jsonl))
    summary = {
        "total_lines": report.total_lines,
        "imported": report.imported,
        "failed": report.failed,
        "graded_counts": report.graded_counts,
        "operator_counts": report.operator_counts,
        "verified_spans_total": report.verified_spans_total,
        "failures": [f.model_dump() for f in report.failures],
    }
    print(json.dumps(summary, indent=2))
    return 0 if report.failed == 0 else 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="philomath",
        description="PHILOMATH v0.2 CLI for validating, transforming, executing, and evaluating philosophical graphs.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_val = sub.add_parser("validate", help="Validate a transition or constitution JSON file.")
    p_val.add_argument("path", help="Path to JSON file.")
    p_val.add_argument("--kind", choices=["auto", "transition", "constitution"], default="auto")
    p_val.set_defaults(func=_cmd_validate)

    p_tr = sub.add_parser("transform", help="Apply a single deterministic operator to a fixture graph.")
    p_tr.add_argument("transition", help="Path to PhilosophicalTransition JSON.")
    p_tr.add_argument("--operator", required=True, help="Operator name (e.g. DOUBT, DECOUPLE, REVALUE).")
    p_tr.add_argument("--target", required=True, help="Target node or edge ID.")
    p_tr.add_argument("--hypothesis", default=None, help="Hypothesis ID (defaults to first).")
    p_tr.add_argument("--params-json", default=None, help="Optional JSON object of operator parameters.")
    p_tr.set_defaults(func=_cmd_transform)

    p_ex = sub.add_parser("execute", help="Execute a PhilosophicalConstitution on a fixture pre-graph.")
    p_ex.add_argument("transition", help="Path to PhilosophicalTransition JSON.")
    p_ex.add_argument("constitution", help="Path to PhilosophicalConstitution JSON.")
    p_ex.add_argument("--hypothesis", default=None, help="Hypothesis ID (defaults to first).")
    p_ex.add_argument("--context-json", default=None, help="Optional JSON object for activation context.")
    p_ex.add_argument(
        "--conflict-policy",
        choices=["halt_as_conflict", "branch", "deterministic_tiebreak"],
        default="halt_as_conflict",
    )
    p_ex.add_argument("--max-steps", type=int, default=None)
    p_ex.set_defaults(func=_cmd_execute)

    p_chk = sub.add_parser("check-constitution", help="Run static conflict analysis or compose two constitutions.")
    p_chk.add_argument("constitution", help="Path to PhilosophicalConstitution JSON.")
    p_chk.add_argument("--compose", default=None, help="Optional second constitution JSON to compose with.")
    p_chk.set_defaults(func=_cmd_check_constitution)

    p_blind = sub.add_parser("blind-export", help="Export a blinded JSONL corpus stripping author/work/context.")
    p_blind.add_argument("corpus", help="Input CorpusDataset JSONL path.")
    p_blind.add_argument("--out", required=True, help="Output blinded JSONL path.")
    p_blind.set_defaults(func=_cmd_blind_export)

    p_agr = sub.add_parser(
        "evaluate-agreement",
        help="Evaluate Krippendorff's alpha, graph F1, blind delta, translation variance, and falsification FP rate.",
    )
    p_agr.add_argument("annotations", help="Path to AnnotationBatch JSON.")
    p_agr.add_argument("--threshold", type=float, default=0.67, help="Krippendorff alpha reliability gate.")
    p_agr.set_defaults(func=_cmd_evaluate_agreement)

    p_ext = sub.add_parser("extract", help="Run structured extraction over a JSONL corpus.")
    p_ext.add_argument("corpus", help="Input CorpusDataset JSONL path.")
    p_ext.add_argument("--backend", default="baseline", help="Extraction backend (default: baseline).")
    p_ext.add_argument("--seed", type=int, default=0, help="Recorded experiment seed.")
    p_ext.set_defaults(func=_cmd_extract)

    p_mdl = sub.add_parser(
        "evaluate-mdl",
        help="Evaluate corpus-level MDL L(Phi) + L(D|Phi) of a constitution on transition fixtures.",
    )
    p_mdl.add_argument("constitution", help="Path to PhilosophicalConstitution JSON.")
    p_mdl.add_argument("transitions", nargs="+", help="One or more PhilosophicalTransition JSON paths.")
    p_mdl.set_defaults(func=_cmd_evaluate_mdl)

    p_rec = sub.add_parser(
        "recover-demo",
        help="Run an offline synthetic constitution recovery benchmark (Experiment 003).",
    )
    p_rec.add_argument("constitution", help="Path to ground-truth PhilosophicalConstitution JSON.")
    p_rec.add_argument("--num-train", type=int, default=24)
    p_rec.add_argument("--num-test", type=int, default=6)
    p_rec.add_argument("--seed", type=int, default=42)
    p_rec.set_defaults(func=_cmd_recover_demo)

    p_imp = sub.add_parser(
        "import-workbench",
        help="Validate and summarize a verified JSONL export from mythos.quest/philomath.",
    )
    p_imp.add_argument("jsonl", help="Path to philomath-verified-corpus.jsonl export.")
    p_imp.set_defaults(func=_cmd_import_workbench)

    return parser


def main(argv: Optional[list[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
