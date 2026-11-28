from __future__ import annotations

from collections import defaultdict
from typing import Any, Optional

import networkx as nx

from philomath.graph import canonical_graph_hash
from philomath.operators import OperatorError, apply_operator
from philomath.schema import (
    ActivationCondition,
    ConflictPolicy,
    ExecutionBranch,
    ExecutionResult,
    GraphPattern,
    OperatorApplication,
    PhilosophicalConstitution,
    RewriteRule,
    RulePrecedence,
    SemanticGraph,
    StaticConflict,
    StaticConflictReport,
    ValueRelation,
    ValueRelationType,
)


def matches_pattern(graph: SemanticGraph, pattern: GraphPattern) -> list[str]:
    """Deterministically return sorted node or edge IDs matching a typed GraphPattern."""
    node_map = {n.id: n for n in graph.nodes}

    if pattern.target_kind == "node":
        matched: list[str] = []
        for node in graph.nodes:
            if pattern.node_type is not None and node.type != pattern.node_type:
                continue
            if pattern.epistemic_status is not None and node.epistemic_status != pattern.epistemic_status:
                continue
            if pattern.polarity is not None and node.polarity != pattern.polarity:
                continue
            if pattern.negated is not None and node.negated != pattern.negated:
                continue
            if pattern.perspective is not None and node.perspective != pattern.perspective:
                continue
            node_tags = set(node.domain_tags)
            if not set(pattern.required_tags).issubset(node_tags):
                continue
            if set(pattern.excluded_tags).intersection(node_tags):
                continue
            matched.append(node.id)
        return sorted(matched)

    matched_edges: list[str] = []
    for edge in graph.edges:
        if pattern.edge_type is not None and edge.type != pattern.edge_type:
            continue
        if pattern.epistemic_status is not None and edge.epistemic_status != pattern.epistemic_status:
            continue
        edge_tags = set(edge.domain_tags)
        if not set(pattern.required_tags).issubset(edge_tags):
            continue
        if set(pattern.excluded_tags).intersection(edge_tags):
            continue
        src = node_map[edge.source]
        tgt = node_map[edge.target]
        if pattern.source_node_type is not None and src.type != pattern.source_node_type:
            continue
        if pattern.target_node_type is not None and tgt.type != pattern.target_node_type:
            continue
        if not set(pattern.source_required_tags).issubset(set(src.domain_tags)):
            continue
        if not set(pattern.target_required_tags).issubset(set(tgt.domain_tags)):
            continue
        matched_edges.append(edge.id)
    return sorted(matched_edges)


def check_preconditions(
    preconditions: list[ActivationCondition],
    context: dict[str, Any],
) -> bool:
    """Evaluate situational/MBSHIN activation preconditions without inventing defaults."""
    for cond in preconditions:
        has_key = cond.key in context
        actual = context.get(cond.key)
        if cond.operator == "eq":
            if not has_key or actual != cond.value:
                return False
        elif cond.operator == "neq":
            if has_key and actual == cond.value:
                return False
        elif cond.operator == "in":
            if not has_key or actual not in cond.value:
                return False
        elif cond.operator == "not_in":
            if has_key and actual in cond.value:
                return False
    return True


def _precedence_graph(constitution: PhilosophicalConstitution) -> nx.DiGraph:
    g = nx.DiGraph()
    for rule in constitution.rewrite_rules:
        g.add_node(rule.id)
    for prec in constitution.rule_precedence:
        g.add_edge(prec.higher_rule_id, prec.lower_rule_id)
    return g


def _select_maximal_firings(
    firings: list[tuple[RewriteRule, str, SemanticGraph, OperatorApplication]],
    prec_graph: nx.DiGraph,
) -> list[tuple[RewriteRule, str, SemanticGraph, OperatorApplication]]:
    """Keep only firings whose rule is not strictly dominated in the precedence DAG."""
    active_rule_ids = {rule.id for rule, _, _, _ in firings}
    dominated: set[str] = set()
    for higher_id in active_rule_ids:
        descendants = nx.descendants(prec_graph, higher_id)
        for lower_id in active_rule_ids:
            if lower_id != higher_id and lower_id in descendants:
                dominated.add(lower_id)
    return [f for f in firings if f[0].id not in dominated]


def execute(
    graph: SemanticGraph,
    constitution: PhilosophicalConstitution,
    *,
    context: Optional[dict[str, Any]] = None,
    max_steps: Optional[int] = None,
    conflict_policy: ConflictPolicy = "halt_as_conflict",
    max_branches: int = 8,
) -> ExecutionResult:
    """
    Deterministically execute a PhilosophicalConstitution on a SemanticGraph.

    Reports explicit termination statuses:
      - CONVERGED: fixed point F_Phi(G*) = G* reached
      - SUSPENDED: stopping policy triggered suspension of judgment
      - CYCLE_DETECTED: canonical semantic graph hash revisited (oscillation)
      - CONFLICT: multiple incomparable rules matched under 'halt_as_conflict'
      - EXHAUSTED_RULES: no rules applicable from initial graph
      - STEP_LIMIT_REACHED: bounded execution budget reached
    """
    ctx = dict(context or {})
    step_limit = max_steps if max_steps is not None else constitution.stopping_policy.max_steps_default
    prec_graph = _precedence_graph(constitution)
    if not nx.is_directed_acyclic_graph(prec_graph):
        raise ValueError(
            f"Constitution '{constitution.id}' contains a cycle in rule_precedence; "
            f"run check_constitution_conflicts() to inspect."
        )

    initial_copy = graph.model_copy(deep=True)
    initial_hash = canonical_graph_hash(initial_copy)

    # Queue entries: (branch_id, current_graph, trace, visited_hashes)
    frontier: list[tuple[str, SemanticGraph, list[OperatorApplication], set[str]]] = [
        ("b0", initial_copy, [], {initial_hash})
    ]
    completed_branches: list[ExecutionBranch] = []
    branch_counter = 1

    while frontier:
        branch_id, current_graph, trace, visited_hashes = frontier.pop(0)
        step_index = len(trace)

        if step_index >= step_limit:
            completed_branches.append(
                ExecutionBranch(
                    branch_id=branch_id,
                    initial_graph=initial_copy,
                    final_graph=current_graph,
                    trace=trace,
                    termination="STEP_LIMIT_REACHED",
                    termination_reason=f"Reached execution step limit ({step_limit}).",
                )
            )
            continue

        # Gather all valid, state-changing candidate firings.
        current_hash = canonical_graph_hash(current_graph)
        candidate_firings: list[tuple[RewriteRule, str, SemanticGraph, OperatorApplication]] = []
        for rule in constitution.rewrite_rules:
            if not check_preconditions(rule.preconditions, ctx):
                continue
            targets = matches_pattern(current_graph, rule.trigger)
            for target_id in targets:
                try:
                    next_graph, app = apply_operator(
                        current_graph,
                        rule.operator,
                        target_id,
                        parameters=rule.parameters,
                        step_index=step_index,
                        rule_id=rule.id,
                    )
                except OperatorError:
                    continue
                if app.output_graph_hash != current_hash:
                    candidate_firings.append((rule, target_id, next_graph, app))

        if not candidate_firings:
            if trace:
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=branch_id,
                        initial_graph=initial_copy,
                        final_graph=current_graph,
                        trace=trace,
                        termination="CONVERGED",
                        termination_reason="Reached fixed point; no further state-changing rules apply.",
                    )
                )
            else:
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=branch_id,
                        initial_graph=initial_copy,
                        final_graph=current_graph,
                        trace=trace,
                        termination="EXHAUSTED_RULES",
                        termination_reason="No rewrite rules matched the initial graph under current context.",
                    )
                )
            continue

        maximal = _select_maximal_firings(candidate_firings, prec_graph)

        if len(maximal) > 1:
            if conflict_policy == "halt_as_conflict":
                competing = ", ".join(f"{r.id}@{tid}" for r, tid, _, _ in maximal)
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=branch_id,
                        initial_graph=initial_copy,
                        final_graph=current_graph,
                        trace=trace,
                        termination="CONFLICT",
                        termination_reason=f"Unresolved conflict between incomparable firings: {competing}.",
                    )
                )
                continue
            if conflict_policy == "deterministic_tiebreak":
                maximal = [min(maximal, key=lambda item: (item[0].id, item[1]))]
            elif conflict_policy == "branch":
                maximal = sorted(maximal, key=lambda item: (item[0].id, item[1]))
                available_slots = max(1, max_branches - (len(completed_branches) + len(frontier)))
                maximal = maximal[:available_slots]

        for idx, (rule, target_id, next_graph, app) in enumerate(maximal):
            child_branch_id = branch_id if len(maximal) == 1 else f"{branch_id}.{branch_counter + idx}"
            new_trace = [*trace, app]
            next_hash = app.output_graph_hash

            if next_hash in visited_hashes:
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=child_branch_id,
                        initial_graph=initial_copy,
                        final_graph=next_graph,
                        trace=new_trace,
                        termination="CYCLE_DETECTED",
                        termination_reason=(
                            f"Semantic graph hash '{next_hash}' revisited after applying "
                            f"rule '{rule.id}' on '{target_id}'."
                        ),
                    )
                )
                continue

            if constitution.stopping_policy.halt_on_suspension and rule.operator == "SUSPEND":
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=child_branch_id,
                        initial_graph=initial_copy,
                        final_graph=next_graph,
                        trace=new_trace,
                        termination="SUSPENDED",
                        termination_reason=f"Halted on suspension triggered by rule '{rule.id}'.",
                    )
                )
                continue

            target_absent_status = constitution.stopping_policy.halt_when_no_status
            if target_absent_status is not None and not any(
                n.epistemic_status == target_absent_status for n in next_graph.nodes
            ):
                completed_branches.append(
                    ExecutionBranch(
                        branch_id=child_branch_id,
                        initial_graph=initial_copy,
                        final_graph=next_graph,
                        trace=new_trace,
                        termination="CONVERGED",
                        termination_reason=(
                            f"Stopping condition met: no nodes remain with epistemic_status "
                            f"'{target_absent_status}'."
                        ),
                    )
                )
                continue

            frontier.append((child_branch_id, next_graph, new_trace, visited_hashes | {next_hash}))

        if len(maximal) > 1:
            branch_counter += len(maximal)

    return ExecutionResult(
        constitution_id=constitution.id,
        context=ctx,
        conflict_policy=conflict_policy,
        branches=completed_branches,
    )


def _patterns_may_overlap(a: GraphPattern, b: GraphPattern) -> bool:
    if a.target_kind != b.target_kind:
        return False
    if a.node_type and b.node_type and a.node_type != b.node_type:
        return False
    if a.edge_type and b.edge_type and a.edge_type != b.edge_type:
        return False
    if a.epistemic_status and b.epistemic_status and a.epistemic_status != b.epistemic_status:
        return False
    if a.polarity and b.polarity and a.polarity != b.polarity:
        return False
    if a.negated is not None and b.negated is not None and a.negated != b.negated:
        return False
    if set(a.required_tags).intersection(set(b.excluded_tags)):
        return False
    if set(b.required_tags).intersection(set(a.excluded_tags)):
        return False
    return True


def check_constitution_conflicts(constitution: PhilosophicalConstitution) -> StaticConflictReport:
    """
    Statically inspect a PhilosophicalConstitution for:
      1. Cycles in rule_precedence.
      2. Cycles in ValueRelation 'prefers' orderings within the same context.
      3. Overlapping rewrite rules with different operators and no precedence ordering.
    """
    conflicts: list[StaticConflict] = []

    # 1. Rule precedence cycles
    prec_graph = _precedence_graph(constitution)
    for cycle in nx.simple_cycles(prec_graph):
        conflicts.append(
            StaticConflict(
                kind="rule_precedence_cycle",
                message=f"Rule precedence cycle detected: {' -> '.join(cycle)}.",
                involved_ids=list(cycle),
            )
        )

    # 2. Value preference cycles (grouped by context)
    prefers_by_ctx: dict[Optional[str], nx.DiGraph] = defaultdict(nx.DiGraph)
    for rel in constitution.value_relations:
        if rel.relation == "prefers":
            prefers_by_ctx[rel.context].add_edge(rel.left_value, rel.right_value, rel_id=rel.id)

    for ctx_key, val_graph in prefers_by_ctx.items():
        for cycle in nx.simple_cycles(val_graph):
            ctx_label = ctx_key if ctx_key is not None else "global"
            conflicts.append(
                StaticConflict(
                    kind="value_preference_cycle",
                    message=(
                        f"Value preference cycle in context '{ctx_label}': "
                        f"{' > '.join(cycle)} > {cycle[0]}."
                    ),
                    involved_ids=list(cycle),
                )
            )

    # 3. Overlapping incomparable rules with different operators
    rules = constitution.rewrite_rules
    is_dag = nx.is_directed_acyclic_graph(prec_graph)
    for i in range(len(rules)):
        for j in range(i + 1, len(rules)):
            r1, r2 = rules[i], rules[j]
            if r1.operator == r2.operator and r1.parameters == r2.parameters:
                continue
            if not _patterns_may_overlap(r1.trigger, r2.trigger):
                continue
            ordered = False
            if is_dag:
                ordered = (
                    r2.id in nx.descendants(prec_graph, r1.id)
                    or r1.id in nx.descendants(prec_graph, r2.id)
                )
            if not ordered:
                conflicts.append(
                    StaticConflict(
                        kind="overlapping_rule_conflict",
                        message=(
                            f"Rules '{r1.id}' ({r1.operator}) and '{r2.id}' ({r2.operator}) "
                            f"have potentially overlapping triggers with no precedence ordering."
                        ),
                        involved_ids=[r1.id, r2.id],
                    )
                )

    return StaticConflictReport(constitution_id=constitution.id, conflicts=conflicts)


def compose_constitutions(
    const_a: PhilosophicalConstitution,
    const_b: PhilosophicalConstitution,
    *,
    composed_id: Optional[str] = None,
) -> tuple[PhilosophicalConstitution, StaticConflictReport]:
    """
    Recombine two constitutions (Phi_C = Phi_A (+) Phi_B) without parameter averaging,
    preserving all rules and value relations and reporting static conflicts explicitly.
    """
    cid = composed_id or f"{const_a.id}__plus__{const_b.id}"

    def _prefix_rules(const: PhilosophicalConstitution) -> tuple[list[RewriteRule], list[RulePrecedence]]:
        rules = [
            r.model_copy(deep=True, update={"id": f"{const.id}::{r.id}"})
            for r in const.rewrite_rules
        ]
        precs = [
            RulePrecedence(
                higher_rule_id=f"{const.id}::{p.higher_rule_id}",
                lower_rule_id=f"{const.id}::{p.lower_rule_id}",
                rationale=p.rationale,
            )
            for p in const.rule_precedence
        ]
        return rules, precs

    rules_a, precs_a = _prefix_rules(const_a)
    rules_b, precs_b = _prefix_rules(const_b)

    composed = PhilosophicalConstitution(
        id=cid,
        name=f"{const_a.name} (+) {const_b.name}",
        commitments=[
            *(c.model_copy(deep=True, update={"id": f"{const_a.id}::{c.id}"}) for c in const_a.commitments),
            *(c.model_copy(deep=True, update={"id": f"{const_b.id}::{c.id}"}) for c in const_b.commitments),
        ],
        value_relations=[
            *(v.model_copy(deep=True, update={"id": f"{const_a.id}::{v.id}"}) for v in const_a.value_relations),
            *(v.model_copy(deep=True, update={"id": f"{const_b.id}::{v.id}"}) for v in const_b.value_relations),
        ],
        rewrite_rules=[*rules_a, *rules_b],
        rule_precedence=[*precs_a, *precs_b],
        stopping_policy=const_a.stopping_policy.model_copy(deep=True),
        revision_policy=const_a.revision_policy.model_copy(deep=True),
    )

    report = check_constitution_conflicts(composed)
    if const_a.stopping_policy != const_b.stopping_policy:
        report.conflicts.append(
            StaticConflict(
                kind="stopping_policy_conflict",
                message=(
                    f"Constitutions '{const_a.id}' and '{const_b.id}' have incompatible "
                    f"stopping policies."
                ),
                involved_ids=[const_a.id, const_b.id],
            )
        )
    return composed, report


def intervene_value(
    constitution: PhilosophicalConstitution,
    *,
    left_value: str,
    right_value: str,
    new_relation: ValueRelationType,
    context: Optional[str] = None,
    disable_rule_ids: Optional[list[str]] = None,
) -> PhilosophicalConstitution:
    """
    Formal counterfactual intervention do(V=v) inside a constitution model Phi.

    Note: Measures causal consequences strictly inside the formal model Phi, not
    empirical causal truth about a historical author.
    """
    mutated = constitution.model_copy(deep=True)
    mutated.id = f"{constitution.id}__do_{left_value}_{new_relation}_{right_value}"

    # Remove existing matching pair in same context
    mutated.value_relations = [
        vr
        for vr in mutated.value_relations
        if not (
            vr.context == context
            and {vr.left_value, vr.right_value} == {left_value, right_value}
        )
    ]
    mutated.value_relations.append(
        ValueRelation(
            id=f"do_{left_value}_{new_relation}_{right_value}",
            relation=new_relation,
            left_value=left_value,
            right_value=right_value,
            context=context,
        )
    )

    if disable_rule_ids:
        disabled = set(disable_rule_ids)
        mutated.rewrite_rules = [r for r in mutated.rewrite_rules if r.id not in disabled]
        mutated.rule_precedence = [
            p
            for p in mutated.rule_precedence
            if p.higher_rule_id not in disabled and p.lower_rule_id not in disabled
        ]

    return mutated
