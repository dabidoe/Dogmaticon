from __future__ import annotations

import hashlib
import json
from typing import Any

import networkx as nx

from philomath.schema import GraphEdge, GraphNode, SemanticGraph


def to_networkx(graph: SemanticGraph) -> nx.MultiDiGraph:
    """Convert a SemanticGraph into a NetworkX MultiDiGraph preserving typed attributes."""
    nx_graph = nx.MultiDiGraph(id=graph.id, provenance=graph.provenance)
    for node in graph.nodes:
        nx_graph.add_node(node.id, **node.model_dump())
    for edge in graph.edges:
        nx_graph.add_edge(edge.source, edge.target, key=edge.id, **edge.model_dump())
    return nx_graph


def canonical_graph_hash(graph: SemanticGraph) -> str:
    """
    Compute a deterministic semantic hash of a SemanticGraph that is independent of
    minted node/edge IDs and list ordering.

    Used for cycle detection in the rewrite engine so that repeatedly minting new IDs
    for semantically identical nodes/edges is recognized as a cycle rather than divergence.
    """
    node_signatures: dict[str, dict[str, Any]] = {}
    for node in graph.nodes:
        node_signatures[node.id] = {
            "type": node.type,
            "content": node.content,
            "epistemic_status": node.epistemic_status,
            "provenance": node.provenance,
            "polarity": node.polarity,
            "negated": node.negated,
            "perspective": node.perspective,
            "domain_tags": sorted(set(node.domain_tags)),
            "evidence_spans": sorted(
                (s.source_id, s.start, s.end, s.excerpt) for s in node.evidence_spans
            ),
        }

    # Represent edges by endpoint semantic signatures instead of raw node IDs.
    edge_signatures: list[dict[str, Any]] = []
    for edge in graph.edges:
        edge_signatures.append(
            {
                "source": node_signatures[edge.source],
                "target": node_signatures[edge.target],
                "type": edge.type,
                "epistemic_status": edge.epistemic_status,
                "provenance": edge.provenance,
                "defeasible": edge.defeasible,
                "qualifier": edge.qualifier,
                "domain_tags": sorted(set(edge.domain_tags)),
                "evidence_spans": sorted(
                    (s.source_id, s.start, s.end, s.excerpt) for s in edge.evidence_spans
                ),
            }
        )

    canonical_nodes = sorted(
        (json.dumps(sig, sort_keys=True, ensure_ascii=False) for sig in node_signatures.values())
    )
    canonical_edges = sorted(
        (json.dumps(sig, sort_keys=True, ensure_ascii=False) for sig in edge_signatures)
    )
    payload = json.dumps(
        {"nodes": canonical_nodes, "edges": canonical_edges},
        sort_keys=True,
        ensure_ascii=False,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def diff_graphs(before: SemanticGraph, after: SemanticGraph) -> dict[str, list[str]]:
    """Return added and modified node/edge IDs between two SemanticGraphs."""
    before_nodes: dict[str, GraphNode] = {n.id: n for n in before.nodes}
    after_nodes: dict[str, GraphNode] = {n.id: n for n in after.nodes}
    before_edges: dict[str, GraphEdge] = {e.id: e for e in before.edges}
    after_edges: dict[str, GraphEdge] = {e.id: e for e in after.edges}

    added_node_ids = [nid for nid in after_nodes if nid not in before_nodes]
    modified_node_ids = [
        nid
        for nid in after_nodes
        if nid in before_nodes and before_nodes[nid].model_dump() != after_nodes[nid].model_dump()
    ]
    added_edge_ids = [eid for eid in after_edges if eid not in before_edges]
    modified_edge_ids = [
        eid
        for eid in after_edges
        if eid in before_edges and before_edges[eid].model_dump() != after_edges[eid].model_dump()
    ]
    return {
        "added_node_ids": added_node_ids,
        "modified_node_ids": modified_node_ids,
        "added_edge_ids": added_edge_ids,
        "modified_edge_ids": modified_edge_ids,
    }


def reconstructed_premise_count(graph: SemanticGraph) -> int:
    """Count nodes and edges whose provenance is annotator_reconstruction."""
    node_count = sum(1 for n in graph.nodes if n.provenance == "annotator_reconstruction")
    edge_count = sum(1 for e in graph.edges if e.provenance == "annotator_reconstruction")
    return node_count + edge_count
