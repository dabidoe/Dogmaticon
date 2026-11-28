from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

WitnessType = Literal[
    "original",
    "translation",
    "quotation_in_context",
    "popular_quotation",
    "synthetic",
]

EpistemicStatus = Literal[
    "asserted",
    "questioned",
    "contested",
    "suspended",
    "rejected",
    "unknown",
]

ProvenanceOrigin = Literal[
    "explicit_in_text",
    "established_in_prior_passage",
    "annotator_reconstruction",
    "inferred_by_operator",
    "unknown",
]

NodeType = Literal[
    "entity",
    "event",
    "proposition",
    "assumption",
    "value",
    "goal",
    "experience",
    "judgment",
    "identity",
]

EdgeType = Literal[
    "supports",
    "attacks",
    "implies",
    "presupposes",
    "causes",
    "values",
    "identifies",
    "depends_on",
    "represents",
    "does_not_necessarily_imply",
    "contextualized_by",
    "decomposes_into",
]

ValuationPolarity = Literal[
    "positive",
    "negative",
    "neutral",
    "ambivalent",
    "unknown",
]

SpeechAct = Literal[
    "assertion",
    "question",
    "imperative",
    "provocation",
    "narrative",
    "thought_experiment",
    "unknown",
]

RhetoricalMode = Literal[
    "literal",
    "ironic",
    "satire",
    "parable",
    "metaphor",
    "thought_experiment",
    "paradox",
    "apophatic",
    "provocation",
    "unknown",
]

EndorsementStatus = Literal[
    "endorsed",
    "distanced",
    "ironic_inversion",
    "exploratory",
    "unknown",
]

OperatorCategory = Literal[
    "logical",
    "epistemic",
    "structural",
    "relational",
    "evaluative",
    "perspectival",
    "higher_order",
]

OperatorType = Literal[
    "NEGATE",
    "DOUBT",
    "SUSPEND",
    "DECOMPOSE",
    "DEPENDENCY_TRACE",
    "DECOUPLE",
    "CONTEXTUALIZE",
    "REVALUE",
    "PERSPECTIVE_SHIFT",
]

TerminationStatus = Literal[
    "CONVERGED",
    "SUSPENDED",
    "CYCLE_DETECTED",
    "CONFLICT",
    "EXHAUSTED_RULES",
    "STEP_LIMIT_REACHED",
]

ConflictPolicy = Literal[
    "halt_as_conflict",
    "branch",
    "deterministic_tiebreak",
]

ValueRelationType = Literal[
    "prefers",
    "conflicts_with",
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SourceRecord(StrictModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    author: Optional[str] = None
    work: Optional[str] = None
    edition: Optional[str] = None
    translator: Optional[str] = None
    language: Optional[str] = None
    date: Optional[str] = None
    location: Optional[str] = None
    license: Optional[str] = None
    witness_type: WitnessType = "synthetic"
    context: Optional[str] = None


class EvidenceSpan(StrictModel):
    """Half-open Unicode codepoint span [start, end) anchored to a SourceRecord."""

    source_id: str = Field(min_length=1)
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    excerpt: str = Field(min_length=1)

    @model_validator(mode="after")
    def _check_span_bounds(self) -> EvidenceSpan:
        if self.start >= self.end:
            raise ValueError(
                f"EvidenceSpan start ({self.start}) must be strictly less than end ({self.end})."
            )
        if len(self.excerpt) != (self.end - self.start):
            raise ValueError(
                f"EvidenceSpan excerpt length ({len(self.excerpt)}) does not match "
                f"codepoint span length ({self.end - self.start})."
            )
        return self


class RhetoricalFrame(StrictModel):
    speech_act: SpeechAct = "unknown"
    mode: RhetoricalMode = "unknown"
    endorsement: EndorsementStatus = "unknown"
    notes: Optional[str] = None


class UncertaintyRecord(StrictModel):
    epistemic_notes: Optional[str] = None
    contested_points: list[str] = Field(default_factory=list)
    missing_context: list[str] = Field(default_factory=list)
    calibrated_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    calibration_method: Optional[str] = None

    @model_validator(mode="after")
    def _require_calibration_method(self) -> UncertaintyRecord:
        if self.calibrated_probability is not None and not self.calibration_method:
            raise ValueError(
                "calibrated_probability cannot be set without specifying calibration_method "
                "(no uncalibrated confidence presented as probability)."
            )
        return self


class GraphNode(StrictModel):
    id: str = Field(min_length=1)
    type: NodeType
    content: str = Field(min_length=1)
    epistemic_status: EpistemicStatus = "unknown"
    provenance: ProvenanceOrigin = "unknown"
    polarity: Optional[ValuationPolarity] = None
    negated: bool = False
    perspective: Optional[str] = None
    domain_tags: list[str] = Field(default_factory=list)
    evidence_spans: list[EvidenceSpan] = Field(default_factory=list)


class GraphEdge(StrictModel):
    id: str = Field(min_length=1)
    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    type: EdgeType
    epistemic_status: EpistemicStatus = "unknown"
    provenance: ProvenanceOrigin = "unknown"
    defeasible: Optional[bool] = None
    qualifier: Optional[str] = None
    domain_tags: list[str] = Field(default_factory=list)
    evidence_spans: list[EvidenceSpan] = Field(default_factory=list)


class SemanticGraph(StrictModel):
    id: str = Field(min_length=1)
    nodes: list[GraphNode] = Field(default_factory=list)
    edges: list[GraphEdge] = Field(default_factory=list)
    provenance: ProvenanceOrigin = "unknown"
    notes: Optional[str] = None

    @model_validator(mode="after")
    def _validate_graph_integrity(self) -> SemanticGraph:
        node_ids: set[str] = set()
        for node in self.nodes:
            if node.id in node_ids:
                raise ValueError(f"Duplicate node id in SemanticGraph '{self.id}': '{node.id}'.")
            node_ids.add(node.id)

        edge_ids: set[str] = set()
        for edge in self.edges:
            if edge.id in edge_ids:
                raise ValueError(f"Duplicate edge id in SemanticGraph '{self.id}': '{edge.id}'.")
            edge_ids.add(edge.id)
            if edge.source not in node_ids:
                raise ValueError(
                    f"Edge '{edge.id}' references missing source node '{edge.source}' "
                    f"in SemanticGraph '{self.id}'."
                )
            if edge.target not in node_ids:
                raise ValueError(
                    f"Edge '{edge.id}' references missing target node '{edge.target}' "
                    f"in SemanticGraph '{self.id}'."
                )
        return self

    def get_node(self, node_id: str) -> GraphNode:
        for node in self.nodes:
            if node.id == node_id:
                return node
        raise KeyError(f"Node '{node_id}' not found in SemanticGraph '{self.id}'.")

    def get_edge(self, edge_id: str) -> GraphEdge:
        for edge in self.edges:
            if edge.id == edge_id:
                return edge
        raise KeyError(f"Edge '{edge_id}' not found in SemanticGraph '{self.id}'.")


class OperatorApplication(StrictModel):
    step_index: int = Field(ge=0)
    operator: OperatorType
    category: OperatorCategory
    target_ids: list[str] = Field(min_length=1)
    parameters: dict[str, Any] = Field(default_factory=dict)
    input_graph_hash: str = Field(min_length=1)
    output_graph_hash: str = Field(min_length=1)
    added_node_ids: list[str] = Field(default_factory=list)
    added_edge_ids: list[str] = Field(default_factory=list)
    modified_node_ids: list[str] = Field(default_factory=list)
    modified_edge_ids: list[str] = Field(default_factory=list)
    rule_id: Optional[str] = None
    notes: Optional[str] = None


class TransitionHypothesis(StrictModel):
    """A single candidate reading pairing its own pre-graph, operator trace, and post-graph."""

    id: str = Field(min_length=1)
    pre_graph: SemanticGraph
    operator_trace: list[OperatorApplication] = Field(default_factory=list)
    post_graph: SemanticGraph
    rhetorical_frame: RhetoricalFrame = Field(default_factory=RhetoricalFrame)
    uncertainty: UncertaintyRecord = Field(default_factory=UncertaintyRecord)
    annotator: Optional[str] = None


class PhilosophicalTransition(StrictModel):
    schema_version: str = "0.2.0"
    id: str = Field(min_length=1)
    sources: list[SourceRecord] = Field(min_length=1)
    hypotheses: list[TransitionHypothesis] = Field(min_length=1)
    notes: Optional[str] = None

    @model_validator(mode="after")
    def _validate_evidence_and_ids(self) -> PhilosophicalTransition:
        source_map: dict[str, SourceRecord] = {}
        for src in self.sources:
            if src.id in source_map:
                raise ValueError(f"Duplicate source id '{src.id}' in PhilosophicalTransition '{self.id}'.")
            source_map[src.id] = src

        hyp_ids: set[str] = set()
        for hyp in self.hypotheses:
            if hyp.id in hyp_ids:
                raise ValueError(f"Duplicate hypothesis id '{hyp.id}' in PhilosophicalTransition '{self.id}'.")
            hyp_ids.add(hyp.id)
            for graph in (hyp.pre_graph, hyp.post_graph):
                for node in graph.nodes:
                    for span in node.evidence_spans:
                        _verify_span_against_sources(span, source_map)
                for edge in graph.edges:
                    for span in edge.evidence_spans:
                        _verify_span_against_sources(span, source_map)
        return self


def _verify_span_against_sources(span: EvidenceSpan, source_map: dict[str, SourceRecord]) -> None:
    if span.source_id not in source_map:
        raise ValueError(f"EvidenceSpan references unknown source_id '{span.source_id}'.")
    text = source_map[span.source_id].text
    if span.end > len(text):
        raise ValueError(
            f"EvidenceSpan end ({span.end}) exceeds source '{span.source_id}' "
            f"Unicode codepoint length ({len(text)})."
        )
    actual = text[span.start : span.end]
    if actual != span.excerpt:
        raise ValueError(
            f"EvidenceSpan excerpt mismatch for source '{span.source_id}' "
            f"[{span.start}:{span.end}]: expected {actual!r}, got {span.excerpt!r}."
        )


class Commitment(StrictModel):
    id: str = Field(min_length=1)
    content: str = Field(min_length=1)
    epistemic_status: EpistemicStatus = "asserted"
    domain_tags: list[str] = Field(default_factory=list)
    evidence_spans: list[EvidenceSpan] = Field(default_factory=list)


class ValueRelation(StrictModel):
    id: str = Field(min_length=1)
    relation: ValueRelationType
    left_value: str = Field(min_length=1)
    right_value: str = Field(min_length=1)
    context: Optional[str] = None
    evidence_spans: list[EvidenceSpan] = Field(default_factory=list)

    @model_validator(mode="after")
    def _reject_self_relation(self) -> ValueRelation:
        if self.left_value == self.right_value:
            raise ValueError(
                f"ValueRelation '{self.id}' cannot relate value '{self.left_value}' to itself."
            )
        return self


class GraphPattern(StrictModel):
    """Deterministic pattern matcher over typed nodes, edges, epistemic status, and domain tags."""

    target_kind: Literal["node", "edge"] = "node"
    node_type: Optional[NodeType] = None
    epistemic_status: Optional[EpistemicStatus] = None
    polarity: Optional[ValuationPolarity] = None
    negated: Optional[bool] = None
    perspective: Optional[str] = None
    required_tags: list[str] = Field(default_factory=list)
    excluded_tags: list[str] = Field(default_factory=list)
    edge_type: Optional[EdgeType] = None
    source_node_type: Optional[NodeType] = None
    target_node_type: Optional[NodeType] = None
    source_required_tags: list[str] = Field(default_factory=list)
    target_required_tags: list[str] = Field(default_factory=list)


class ActivationCondition(StrictModel):
    """Mechanistic situational/MBSHIN activation predicate checked against execution context."""

    key: str = Field(min_length=1)
    operator: Literal["eq", "neq", "in", "not_in"] = "eq"
    value: Any


class RewriteRule(StrictModel):
    id: str = Field(min_length=1)
    description: str = Field(min_length=1)
    trigger: GraphPattern
    preconditions: list[ActivationCondition] = Field(default_factory=list)
    operator: OperatorType
    parameters: dict[str, Any] = Field(default_factory=dict)
    scope: Optional[str] = None
    evidence_spans: list[EvidenceSpan] = Field(default_factory=list)


class RulePrecedence(StrictModel):
    """Explicit partial-order edge: higher_rule_id takes precedence over lower_rule_id."""

    higher_rule_id: str = Field(min_length=1)
    lower_rule_id: str = Field(min_length=1)
    rationale: Optional[str] = None

    @model_validator(mode="after")
    def _reject_self_precedence(self) -> RulePrecedence:
        if self.higher_rule_id == self.lower_rule_id:
            raise ValueError(f"Rule '{self.higher_rule_id}' cannot take precedence over itself.")
        return self


class StoppingPolicy(StrictModel):
    halt_on_suspension: bool = False
    halt_when_no_status: Optional[EpistemicStatus] = None
    max_steps_default: int = Field(default=20, ge=1)


class RevisionPolicy(StrictModel):
    allow_belief_revision: bool = True
    notes: Optional[str] = None


class PhilosophicalConstitution(StrictModel):
    schema_version: str = "0.2.0"
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    commitments: list[Commitment] = Field(default_factory=list)
    value_relations: list[ValueRelation] = Field(default_factory=list)
    rewrite_rules: list[RewriteRule] = Field(default_factory=list)
    rule_precedence: list[RulePrecedence] = Field(default_factory=list)
    stopping_policy: StoppingPolicy = Field(default_factory=StoppingPolicy)
    revision_policy: RevisionPolicy = Field(default_factory=RevisionPolicy)
    uncertainty: UncertaintyRecord = Field(default_factory=UncertaintyRecord)

    @model_validator(mode="after")
    def _validate_rule_references(self) -> PhilosophicalConstitution:
        rule_ids: set[str] = set()
        for rule in self.rewrite_rules:
            if rule.id in rule_ids:
                raise ValueError(
                    f"Duplicate rewrite rule id '{rule.id}' in constitution '{self.id}'."
                )
            rule_ids.add(rule.id)

        for prec in self.rule_precedence:
            if prec.higher_rule_id not in rule_ids:
                raise ValueError(
                    f"RulePrecedence references unknown higher_rule_id '{prec.higher_rule_id}'."
                )
            if prec.lower_rule_id not in rule_ids:
                raise ValueError(
                    f"RulePrecedence references unknown lower_rule_id '{prec.lower_rule_id}'."
                )
        return self


class ExecutionBranch(StrictModel):
    branch_id: str = Field(min_length=1)
    initial_graph: SemanticGraph
    final_graph: SemanticGraph
    trace: list[OperatorApplication] = Field(default_factory=list)
    termination: TerminationStatus
    termination_reason: str


class ExecutionResult(StrictModel):
    constitution_id: str = Field(min_length=1)
    context: dict[str, Any] = Field(default_factory=dict)
    conflict_policy: ConflictPolicy
    branches: list[ExecutionBranch] = Field(min_length=1)


class StaticConflict(StrictModel):
    kind: Literal[
        "value_preference_cycle",
        "rule_precedence_cycle",
        "overlapping_rule_conflict",
        "stopping_policy_conflict",
    ]
    message: str
    involved_ids: list[str] = Field(default_factory=list)


class StaticConflictReport(StrictModel):
    constitution_id: str = Field(min_length=1)
    conflicts: list[StaticConflict] = Field(default_factory=list)

    @property
    def has_conflicts(self) -> bool:
        return len(self.conflicts) > 0
