from __future__ import annotations

from typing import Any, Optional

from philomath.graph import canonical_graph_hash, diff_graphs
from philomath.schema import (
    GraphEdge,
    GraphNode,
    OperatorApplication,
    OperatorCategory,
    OperatorType,
    SemanticGraph,
    ValuationPolarity,
)


class OperatorError(ValueError):
    """Raised when an operator is invoked with invalid targets or violated preconditions."""


OPERATOR_CATEGORIES: dict[OperatorType, OperatorCategory] = {
    "NEGATE": "logical",
    "DOUBT": "epistemic",
    "SUSPEND": "epistemic",
    "DECOMPOSE": "structural",
    "DEPENDENCY_TRACE": "structural",
    "DECOUPLE": "relational",
    "CONTEXTUALIZE": "relational",
    "REVALUE": "evaluative",
    "PERSPECTIVE_SHIFT": "perspectival",
}

_POLARITY_INVERSION: dict[ValuationPolarity, ValuationPolarity] = {
    "positive": "negative",
    "negative": "positive",
    "neutral": "neutral",
    "ambivalent": "ambivalent",
    "unknown": "unknown",
}


def _unique_id(existing: set[str], base: str) -> str:
    if base not in existing:
        return base
    idx = 2
    while f"{base}_{idx}" in existing:
        idx += 1
    return f"{base}_{idx}"


def _build_trace(
    *,
    before: SemanticGraph,
    after: SemanticGraph,
    operator: OperatorType,
    target_ids: list[str],
    parameters: dict[str, Any],
    step_index: int,
    rule_id: Optional[str],
    notes: Optional[str],
) -> OperatorApplication:
    changes = diff_graphs(before, after)
    return OperatorApplication(
        step_index=step_index,
        operator=operator,
        category=OPERATOR_CATEGORIES[operator],
        target_ids=target_ids,
        parameters=parameters,
        input_graph_hash=canonical_graph_hash(before),
        output_graph_hash=canonical_graph_hash(after),
        added_node_ids=changes["added_node_ids"],
        added_edge_ids=changes["added_edge_ids"],
        modified_node_ids=changes["modified_node_ids"],
        modified_edge_ids=changes["modified_edge_ids"],
        rule_id=rule_id,
        notes=notes,
    )


def op_doubt(
    graph: SemanticGraph,
    target_id: str,
    *,
    expose_dependencies: bool = True,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Epistemic operator DOUBT:
    Changes a node's epistemic status to 'questioned' without altering its content or
    source evidence, and optionally marks incoming supporting/presupposing edges as 'questioned'.
    """
    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"DOUBT target node '{target_id}' not found.") from exc

    target.epistemic_status = "questioned"
    if expose_dependencies:
        for edge in out.edges:
            if edge.target == target_id and edge.type in ("supports", "presupposes", "implies"):
                if edge.epistemic_status in ("asserted", "unknown"):
                    edge.epistemic_status = "questioned"

    trace = _build_trace(
        before=graph,
        after=out,
        operator="DOUBT",
        target_ids=[target_id],
        parameters={"expose_dependencies": expose_dependencies},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Marked node '{target_id}' as questioned without mutating source text.",
    )
    return out, trace


def op_suspend(
    graph: SemanticGraph,
    target_id: str,
    *,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Epistemic operator SUSPEND:
    Suspends judgment on a node (epistemic_status='suspended') without negating it.
    """
    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"SUSPEND target node '{target_id}' not found.") from exc

    target.epistemic_status = "suspended"
    trace = _build_trace(
        before=graph,
        after=out,
        operator="SUSPEND",
        target_ids=[target_id],
        parameters={},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Suspended judgment on node '{target_id}'.",
    )
    return out, trace


def op_negate(
    graph: SemanticGraph,
    target_id: str,
    *,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Logical operator NEGATE:
    Inverts the propositional polarity (`negated`) of a node without conflating logical
    negation with epistemic doubt or suspension.
    """
    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"NEGATE target node '{target_id}' not found.") from exc

    if target.type not in ("proposition", "assumption", "judgment"):
        raise OperatorError(
            f"NEGATE requires a proposition, assumption, or judgment node; "
            f"got '{target.type}' for '{target_id}'."
        )

    target.negated = not target.negated
    trace = _build_trace(
        before=graph,
        after=out,
        operator="NEGATE",
        target_ids=[target_id],
        parameters={},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Toggled logical negation on '{target_id}' to {target.negated}.",
    )
    return out, trace


def op_decouple(
    graph: SemanticGraph,
    target_id: str,
    *,
    qualifier: str = "decoupled_without_necessity",
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Relational operator DECOUPLE:
    Challenges a specified 'implies' or 'causes' edge by retaining the original edge as
    'contested' and adding a qualified 'does_not_necessarily_imply' alternative edge.
    Does not establish logical falsity without evidence.
    """
    out = graph.model_copy(deep=True)
    try:
        target_edge = out.get_edge(target_id)
    except KeyError as exc:
        raise OperatorError(f"DECOUPLE target edge '{target_id}' not found.") from exc

    if target_edge.type not in ("implies", "causes"):
        raise OperatorError(
            f"DECOUPLE requires an 'implies' or 'causes' edge; got '{target_edge.type}' "
            f"for edge '{target_id}'."
        )

    target_edge.epistemic_status = "contested"
    target_edge.defeasible = True

    existing_alt = any(
        e.source == target_edge.source
        and e.target == target_edge.target
        and e.type == "does_not_necessarily_imply"
        and e.qualifier == qualifier
        for e in out.edges
    )
    if not existing_alt:
        existing_ids = {e.id for e in out.edges}
        new_edge_id = _unique_id(existing_ids, f"{target_id}_decoupled")
        out.edges.append(
            GraphEdge(
                id=new_edge_id,
                source=target_edge.source,
                target=target_edge.target,
                type="does_not_necessarily_imply",
                epistemic_status="asserted",
                provenance="inferred_by_operator",
                defeasible=True,
                qualifier=qualifier,
                domain_tags=list(target_edge.domain_tags),
            )
        )

    trace = _build_trace(
        before=graph,
        after=out,
        operator="DECOUPLE",
        target_ids=[target_id],
        parameters={"qualifier": qualifier},
        step_index=step_index,
        rule_id=rule_id,
        notes=(
            f"Retained edge '{target_id}' as contested and added qualified "
            f"'does_not_necessarily_imply' edge."
        ),
    )
    return out, trace


def op_revalue(
    graph: SemanticGraph,
    target_id: str,
    *,
    new_polarity: Optional[ValuationPolarity] = None,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Evaluative operator REVALUE:
    Changes the valuation polarity attached to a node while leaving its descriptive
    content and evidence intact.
    """
    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"REVALUE target node '{target_id}' not found.") from exc

    if target.type not in ("value", "judgment", "experience"):
        raise OperatorError(
            f"REVALUE requires a value, judgment, or experience node; "
            f"got '{target.type}' for '{target_id}'."
        )

    if new_polarity is not None:
        resolved_polarity = new_polarity
    else:
        if target.polarity is None or target.polarity in ("neutral", "ambivalent", "unknown"):
            raise OperatorError(
                f"REVALUE cannot auto-invert polarity '{target.polarity}' on '{target_id}'; "
                f"pass an explicit new_polarity."
            )
        resolved_polarity = _POLARITY_INVERSION[target.polarity]

    old_polarity = target.polarity
    target.polarity = resolved_polarity

    trace = _build_trace(
        before=graph,
        after=out,
        operator="REVALUE",
        target_ids=[target_id],
        parameters={"new_polarity": resolved_polarity},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Revalued '{target_id}' polarity from '{old_polarity}' to '{resolved_polarity}'.",
    )
    return out, trace


def op_perspective_shift(
    graph: SemanticGraph,
    target_id: str,
    *,
    new_perspective: str,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Perspectival operator PERSPECTIVE_SHIFT:
    Re-indexes a judgment, experience, or proposition to a new observer/agent perspective.
    """
    if not new_perspective or not new_perspective.strip():
        raise OperatorError("PERSPECTIVE_SHIFT requires a non-empty new_perspective.")

    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"PERSPECTIVE_SHIFT target node '{target_id}' not found.") from exc

    if target.type not in ("judgment", "experience", "proposition"):
        raise OperatorError(
            f"PERSPECTIVE_SHIFT requires a judgment, experience, or proposition node; "
            f"got '{target.type}' for '{target_id}'."
        )

    old_perspective = target.perspective
    target.perspective = new_perspective
    trace = _build_trace(
        before=graph,
        after=out,
        operator="PERSPECTIVE_SHIFT",
        target_ids=[target_id],
        parameters={"new_perspective": new_perspective},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Shifted perspective on '{target_id}' from '{old_perspective}' to '{new_perspective}'.",
    )
    return out, trace


def op_dependency_trace(
    graph: SemanticGraph,
    target_id: str,
    *,
    dependencies: list[str],
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Structural operator DEPENDENCY_TRACE:
    Expands a node into explicit prerequisite assumption nodes linked by 'depends_on' edges.
    """
    if not dependencies:
        raise OperatorError("DEPENDENCY_TRACE requires at least one dependency string.")

    out = graph.model_copy(deep=True)
    try:
        out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"DEPENDENCY_TRACE target node '{target_id}' not found.") from exc

    existing_node_ids = {n.id for n in out.nodes}
    existing_edge_ids = {e.id for e in out.edges}
    existing_contents = {n.content: n.id for n in out.nodes}

    for idx, dep_text in enumerate(dependencies, start=1):
        if dep_text in existing_contents:
            dep_node_id = existing_contents[dep_text]
        else:
            dep_node_id = _unique_id(existing_node_ids, f"{target_id}_dep_{idx}")
            existing_node_ids.add(dep_node_id)
            existing_contents[dep_text] = dep_node_id
            out.nodes.append(
                GraphNode(
                    id=dep_node_id,
                    type="assumption",
                    content=dep_text,
                    epistemic_status="questioned",
                    provenance="inferred_by_operator",
                )
            )
        already_linked = any(
            e.source == target_id and e.target == dep_node_id and e.type == "depends_on"
            for e in out.edges
        )
        if not already_linked:
            edge_id = _unique_id(existing_edge_ids, f"{target_id}_depends_on_{dep_node_id}")
            existing_edge_ids.add(edge_id)
            out.edges.append(
                GraphEdge(
                    id=edge_id,
                    source=target_id,
                    target=dep_node_id,
                    type="depends_on",
                    epistemic_status="asserted",
                    provenance="inferred_by_operator",
                )
            )

    trace = _build_trace(
        before=graph,
        after=out,
        operator="DEPENDENCY_TRACE",
        target_ids=[target_id],
        parameters={"dependencies": dependencies},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Expanded {len(dependencies)} dependency node(s) for '{target_id}'.",
    )
    return out, trace


def op_decompose(
    graph: SemanticGraph,
    target_id: str,
    *,
    parts: list[str],
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Structural operator DECOMPOSE:
    Splits a target node into explicit component nodes linked by 'decomposes_into' edges.
    """
    if len(parts) < 2:
        raise OperatorError("DECOMPOSE requires at least two component parts.")

    out = graph.model_copy(deep=True)
    try:
        target = out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"DECOMPOSE target node '{target_id}' not found.") from exc

    existing_node_ids = {n.id for n in out.nodes}
    existing_edge_ids = {e.id for e in out.edges}
    existing_contents = {n.content: n.id for n in out.nodes}

    for idx, part_text in enumerate(parts, start=1):
        if part_text in existing_contents:
            part_node_id = existing_contents[part_text]
        else:
            part_node_id = _unique_id(existing_node_ids, f"{target_id}_part_{idx}")
            existing_node_ids.add(part_node_id)
            existing_contents[part_text] = part_node_id
            out.nodes.append(
                GraphNode(
                    id=part_node_id,
                    type=target.type,
                    content=part_text,
                    epistemic_status=target.epistemic_status,
                    provenance="inferred_by_operator",
                    domain_tags=list(target.domain_tags),
                )
            )
        already_linked = any(
            e.source == target_id and e.target == part_node_id and e.type == "decomposes_into"
            for e in out.edges
        )
        if not already_linked:
            edge_id = _unique_id(existing_edge_ids, f"{target_id}_part_edge_{idx}")
            existing_edge_ids.add(edge_id)
            out.edges.append(
                GraphEdge(
                    id=edge_id,
                    source=target_id,
                    target=part_node_id,
                    type="decomposes_into",
                    epistemic_status="asserted",
                    provenance="inferred_by_operator",
                )
            )

    trace = _build_trace(
        before=graph,
        after=out,
        operator="DECOMPOSE",
        target_ids=[target_id],
        parameters={"parts": parts},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Decomposed '{target_id}' into {len(parts)} part(s).",
    )
    return out, trace


def op_contextualize(
    graph: SemanticGraph,
    target_id: str,
    *,
    condition: str,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """
    Relational operator CONTEXTUALIZE:
    Attaches a scope/condition assumption node to a target node via 'contextualized_by'.
    """
    if not condition or not condition.strip():
        raise OperatorError("CONTEXTUALIZE requires a non-empty condition string.")

    out = graph.model_copy(deep=True)
    try:
        out.get_node(target_id)
    except KeyError as exc:
        raise OperatorError(f"CONTEXTUALIZE target node '{target_id}' not found.") from exc

    existing_node_ids = {n.id for n in out.nodes}
    existing_edge_ids = {e.id for e in out.edges}
    existing_contents = {n.content: n.id for n in out.nodes}

    if condition in existing_contents:
        cond_node_id = existing_contents[condition]
    else:
        cond_node_id = _unique_id(existing_node_ids, f"{target_id}_ctx")
        out.nodes.append(
            GraphNode(
                id=cond_node_id,
                type="assumption",
                content=condition,
                epistemic_status="asserted",
                provenance="inferred_by_operator",
                domain_tags=["context_condition"],
            )
        )

    already_linked = any(
        e.source == target_id and e.target == cond_node_id and e.type == "contextualized_by"
        for e in out.edges
    )
    if not already_linked:
        edge_id = _unique_id(existing_edge_ids, f"{target_id}_contextualized_by")
        out.edges.append(
            GraphEdge(
                id=edge_id,
                source=target_id,
                target=cond_node_id,
                type="contextualized_by",
                epistemic_status="asserted",
                provenance="inferred_by_operator",
            )
        )

    trace = _build_trace(
        before=graph,
        after=out,
        operator="CONTEXTUALIZE",
        target_ids=[target_id],
        parameters={"condition": condition},
        step_index=step_index,
        rule_id=rule_id,
        notes=f"Contextualized '{target_id}' with condition '{condition}'.",
    )
    return out, trace


def apply_operator(
    graph: SemanticGraph,
    operator: OperatorType,
    target_id: str,
    *,
    parameters: Optional[dict[str, Any]] = None,
    step_index: int = 0,
    rule_id: Optional[str] = None,
) -> tuple[SemanticGraph, OperatorApplication]:
    """Unified dispatcher for all M1 deterministic typed graph operators."""
    params = dict(parameters or {})
    if operator == "DOUBT":
        return op_doubt(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "SUSPEND":
        return op_suspend(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "NEGATE":
        return op_negate(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "DECOUPLE":
        return op_decouple(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "REVALUE":
        return op_revalue(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "PERSPECTIVE_SHIFT":
        return op_perspective_shift(
            graph, target_id, step_index=step_index, rule_id=rule_id, **params
        )
    if operator == "DEPENDENCY_TRACE":
        return op_dependency_trace(
            graph, target_id, step_index=step_index, rule_id=rule_id, **params
        )
    if operator == "DECOMPOSE":
        return op_decompose(graph, target_id, step_index=step_index, rule_id=rule_id, **params)
    if operator == "CONTEXTUALIZE":
        return op_contextualize(
            graph, target_id, step_index=step_index, rule_id=rule_id, **params
        )
    raise OperatorError(f"Unsupported operator '{operator}'.")
