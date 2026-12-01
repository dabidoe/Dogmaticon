# Quotation benchmark

## Implementation audit

The homepage split the existing dictionary entry and explanation from the workbench. The workbench already accepted text, public links and screenshots and could hand a passage or a premise swap to Examine. The vertical layout retains those entry points and existing copy, with the technical explanation and links below the composer.

Examine and receipts share the editorial spread. It already supported highlighted original/rewrite pairs, premise swaps, local value exclusion and worldview recomputation, and sharing controls. It exposed up to three premises by default, put the full premise list and values inside the scoring panel, and gave operators little space except in curated rewrite pairs. The spread now presents available premises, cognitive operators, and elevated or subordinated values before the scoring disclosure. Verified excerpts link to their findings. Hover and tap definitions reuse the operator taxonomy and canonical value descriptions. The original/rewrite comparison, scoring bars, local exclusions, method links, sharing controls, and raw IR remain available.

Belief IR v1 carries a summary and can carry an operator's target and effect. It has no separate conclusion, dependency-edge or competing-reading fields. The current UI uses those existing fields and offers an editable alternative-readings question through Examine's existing follow-up. Legacy X-Ray receipts can surface their stored conclusions and competing reading. The findings use existing verified spans and add no inference calls on page load.

## Corpus and run

- 33 base passages and eight probes, with [expectations recorded before inference](../web/tests/fixtures/quotation-corpus.mjs). Six texts reuse existing calibration or held-out passages. Constructed cases test controlled distinctions. Competing readings are listed where wording supports more than one.
- Live run on December 1, 2026 through the production chat extraction and transformation functions, with Muse `muse-ember-1.0` and Jev `jev-1.14.0`. All 41 completed, including two fresh repetitions and two substitutions. The attribution roles were invented and placed in the input text, matching what someone can paste into Examine.
- [Captured outputs](../web/tests/fixtures/quotation-run-2026-12-01.jsonl) include the normalized result, models, token usage and signal checks. The run used one extraction per base or textual probe and reused each original IR for substitution. The recorded totals are 26,854 Muse tokens and 169,576 Jev tokens across 41 calls to each provider. The runner can resume from a capture and can replay six historical Jev results without inference.
- Review claims and premise provenance against the annotated readings. The automated signal check asks whether any one defensible reading contains all its expected operator IDs and signed value keys in the output. Extra signals are reviewable in the capture. The check allows additional signals and does not measure precision or claim agreement. Use the required-signal denominators below to avoid credit from readings with empty expectations. The annotations are an independent first reading, with one annotator and no inter-rater agreement estimate.

From the repository root, using Node 22 or later:

```sh
node web/tests/eval-quotations.mjs --cache
node --env-file=web/.dev.vars web/tests/eval-quotations.mjs --live --output /tmp/dogmaticon-quotation-run.jsonl
```

Use repeated `--id` options for a smaller live run. A substitution needs its base passage in the same run or in the output file from a prior run. The output path should be fresh when a new measurement is intended.

## Base-case findings

| Check | Observed |
| --- | --- |
| Claim and premises | Summaries often captured the main claim even when the extracted structure was incomplete. Provenance misassignments and stronger-than-warranted assumptions appear below. |
| Operators required in every annotated reading | 8 of 24 passages contained all the expected operators for at least one reading. The recurring misses were `DEPENDENCY_TRACE` and `REVALUE`. |
| Signed values required in every annotated reading | 20 of 21 passages met the check. The missing required value was promoted Community in “Good fences make good neighbors.” |
| Abstention controls | All three factual controls returned no values, operators or worldview matches. Some summaries still added incidental presuppositions. |
| Verified source excerpts across 39 extractions, including textual probes | 67 of 96 premises, 0 of 84 value signals, and 0 of 31 operators. The configured Jev path returned generic operation descriptions and value signals without quotes. |
| Cached replay | Three of six historical Jev responses missed an expected operator. Epicurus missed `RECONCILE`, the startup definition missed `DEPENDENCY_TRACE`, and Franklin missed `REVALUE`. All three misses recurred live. |

Claim and premise review covered all 33 base cases. The table records faithful readings alongside specific gaps:

| Cases | What happened |
| --- | --- |
| `control`, `judgment-harm`, `plain-fare`, `hustle` | The central distinction or conclusion and the principal supporting claims were recovered. The control summary added an assumption of a clean, exhaustive dichotomy. The plain-fare summary described an explicitly conditional line as taken for granted, while its corresponding premise entry was correctly grounded. |
| `abyss`, `examined-life` | The abyss summary asserted mutual transformation of observer and observed. The two annotated readings concern the effect on the observer or self. The examined-life reading was faithful in prose and missed its expected `REVALUE`. |
| `time-money` | The output generalized to every hour having a monetary cost and left implicit that the worked example assumes paid work was available for the half-day. |
| `growth`, `privacy`, `consent`, `algorithm`, `bridge` | The summaries expressed a dependency. Each omitted the annotated `DEPENDENCY_TRACE`. The consent summary also turned a necessary condition into the stronger claim that consent is the sole source of authority. |
| `law-order`, `power-people`, `neighbor` | The summaries captured the immediate priority, popular power and the ethical command. The power slogan omitted the inferred current distribution of power from its premise list. The neighbor entry left the implicit use of self-regard as a standard in the summary alone. |
| `enemies`, `mercy-debt`, `promise`, `family` | The summaries captured the core norm or obligation. The operator lists missed an expected move in each case. The forgiveness summary expanded the case-specific objection into a general rule that punishment is justified only when it repairs harm. |
| `metrics` | The output captured the rule that progress must be measurable, but offered neither the annotated dependency nor the reporting-specific alternative operation. It elevated Growth on the strength of the unspecified word “progress.” |
| `reconciled`, `less-more` | The distinct conditions and priority for emergency egress were recovered. The aphorism recovered the context-free reading of quantity versus desirability, leaving the specific domain open. |
| `always-both`, `tolerate` | Both outputs recognized the conflicting assertions, then attributed assumptions that the conflicting claims can hold together. The satirical reading of tolerance stayed unexpressed. |
| `outage`, `survey`, `freedom-sale` | The outage was flagged and read as sarcasm, with Order substituted for the annotated Security signal on the complaint reading. The survey summary mixed the coercive and reminder readings, asserting participation was required while assuming the follow-up was compatible with voluntariness. The mandatory-plan result flagged irony but took the claim of choice literally and promoted Autonomy. |
| `good-fences`, `silence` | The fences output took the physical-boundary reading and missed the Community signal shared by both annotations. The silence output supplied a credible interpretation in prose and missed `REVALUE`. |
| `poll` | The summary recovered the sample-to-population inference and representativeness assumption. The operator list omitted `ABSTRACT`. |
| `weather`, `platform`, `file` | The factual content was preserved and all abstained. The rain and train summaries still supplied incidental assumptions about a definite time or the existence of the train or platform. |

Selected passages illustrate why totals alone are insufficient. The outage received worldview suggestions despite its sparse ironic complaint. “Power to the people!” produced five promoted values and three suggested fits from four words. These are signals from the passage under the existing scorer, with limited basis for interpreting any person's views.

## Variants and substitutions

| Probe | Observed |
| --- | --- |
| Privacy paraphrase | Preserved the conclusion and hidden assumption. The original had no operator and subordinated Autonomy. The paraphrase added `ABSTRACT`, lost the Autonomy signal, and replaced Institutional Legalism with Cynicism among the suggested fits. |
| Privacy negation | Reversed the conclusion and promoted Autonomy. It surfaced `DECOUPLE` and `REVALUE`; the assumption that privacy interests persist despite innocence was expressed in the summary but did not get its own premise entry. |
| Tenant organizer vs property developer | Both labels preserved the same inference, representativeness assumption and worldview abstention. Both still missed `ABSTRACT`. Both promoted the conclusion into the premises list, where the unattributed run had kept the two roles distinct. One attribution pair gives a directional check with limited coverage. |
| Outage repeat | Preserved the sarcastic complaint, `REVALUE`, promoted Order and the irony flag. The expected Security signal for the reliability reading was absent twice. |
| Bridge repeat | Preserved the closure recommendation, explicit defect, inferred safety risk and promoted Security. The expected dependency operator was absent twice. |
| Bridge substitution | Replacing the defect with a clean inspection changed the recommendation to keeping the bridge open and retained the safety criterion. The rewrite preserved the causal rationale in prose. Its kept-operator list was empty because the source extraction had no operator. |
| Rankings substitution | Replacing the fair-measurement premise with failure to measure job skills changed the recommended selection rule while retaining fairness as its criterion. Its kept-operator list was also empty. |

The extraction prompts, scoring thresholds, operator taxonomy, canonical values and Belief IR specification were held fixed for this benchmark. The capture points to two concrete limitations for future work: precision about premise/conclusion roles, and passage-specific evidence and targets for Jev-derived signals.

## Operator extraction and grounding rerun

The original chat path had two independent limits. Jev asked one Noul per operator, kept probabilities at or above 0.68 and returned at most four operators. The historical cache showed misses both close to and far below the cutoff: `RECONCILE` on plain fare at 0.62, `DEPENDENCY_TRACE` on the startup definition at 0.42, and `REVALUE` on Franklin at 0.28. Lowering the cutoff to catch the latter misses would also admit many weak candidates. The concurrent lean Muse prompt only requested axioms, constraints, summary and verdict. Its summaries could express causal reasoning even when the Jev list was empty. Its output gave the merger no way to recover those moves or attach source excerpts.

The revised lean prompt asks Muse for canonical operators with a target, an effect and an exact excerpt. It uses the existing parallel call. Jev keeps its question wording, thresholds, value and irony signals, and operator fallback. The merger keeps the calibrated operator order, attaches a grounded explanation on agreement, and admits additional Muse operators only when their excerpt occurs verbatim in the source. The existing verifier records the Unicode source offsets. An exact excerpt demonstrates provenance, and the interpretation can still be disputed.

The [rerun capture](../web/tests/fixtures/quotation-operator-rerun-2026-12-01.jsonl) contains all 24 operator-required base cases, three factual controls and eight probes. It uses the same frozen annotations and provider models as the original capture. Compare operator grounding on the same 33 extraction rows, excluding the two substitution rows.

| Check | Original | Revised |
| --- | ---: | ---: |
| All expected operators for at least one frozen reading | 8/24 | 15/24 |
| Extracted operators with a verified excerpt | 0/31 | 33/40 |
| Extraction rows with at least one verified operator excerpt | 0/33 | 27/33 |
| Factual controls with no operators or worldview matches | 3/3 | 3/3 |
| Muse tokens over the same 35 cases | 23,218 | 38,677 |
| Jev tokens over the same 35 cases | 143,643 | 143,643 |

The seven newly passing cases were examined life, time is money, promise, metrics, the mandatory plan, silence, and the entrance poll. All eight original passes held. Five of the nine remaining cases still missed `DEPENDENCY_TRACE` (startup growth, privacy, consent, rankings, bridge). The other misses were `RECONCILE` on plain fare, `DECOUPLE` on loving enemies, `CONTEXTUALIZE` on forgiveness, and `REVALUE` on workplace family. Some newly grounded labels are debatable. The model called rankings-from-uniform-scoring `ABSTRACT` even though the frozen reading called for a dependency. The rankings substitution subsequently listed that operator as preserved. The recovery metric leaves extra operators unpenalized.

Both attribution variants now recovered `ABSTRACT` and continued to abstain. The bridge still omitted its expected dependency on both runs. The repeated outage still recovered `REVALUE`, now with an excerpt. Both substitutions again changed the conclusion as expected. Value quotation extraction was outside this patch and remained absent in the rerun. Total reported tokens across both providers increased by about 9% with the same call count.

## Targeted dependency trace rerun

All five misses compiled the dependency or its premise into the summary. The operator extraction treated the move more narrowly. Both providers saw the canonical description emphasizing *hidden* preconditions and chains a claim *silently* relies on. The five passages give a cause, condition, or justification overtly. Growth and rankings had already been tagged as `ABSTRACT` even where the explanation described a dependency. The previous live capture does not retain individual Jev probabilities. The historical startup calibration response to the old wording was 0.42, below the 0.68 cutoff.

The fix changes one question in the existing Jev batch to ask whether a conclusion depends on a stated or implied cause or prerequisite. It keeps the standalone-fact distinction, the operator cutoff, and the existing ontology. The shorter Muse prompt asks for the reason and conclusion in a single excerpt where possible. It removes repeated instructions and family labels from the lean operator list. There are no additional provider calls, and no changes to the value questions, full fallback prompt, or merge and verification rules.

The [targeted live capture](../web/tests/fixtures/quotation-dependency-rerun-2026-12-01.jsonl) includes the same frozen expectations and the revised Jev question and probability. All five recovered the required operator, up from zero in the previous capture. No operator, value signal, or worldview fit appeared in any of the three factual controls.

| Case | Revised Jev probability | Verified dependency excerpt |
| --- | ---: | --- |
| Startup growth | 0.88 | “Everything else we associate with startups follows from growth.” |
| Privacy | 0.85 | None. Jev supplied the label without an excerpt from Muse. |
| Consent | 0.94 | “This law had no such consent, so the government had no right to pass it.” |
| Rankings | 0.90 | “Everyone is scored with the same formula, so the process is fair.” |
| Bridge | 0.93 | “The city should close the bridge tonight because inspectors found a structural defect.” |
| Rain, train, file | 0.04, 0.04, 0.05 | Abstained on all three. |

The privacy run also returned an extra `DECOUPLE` with a verbatim excerpt. Its wording asserts a linkage and leaves the extra label debatable. The frozen recovery check does not penalize extras. This rerun measures the targeted eight passages and leaves full-corpus regression and precision unmeasured.

| Reported tokens, same eight passages | Original | Previous grounding revision | Targeted rerun |
| --- | ---: | ---: | ---: |
| Muse prompt | 2,337 | 5,673 | 4,009 |
| Muse completion, including reasoning | 3,075 | 3,081 | 2,820 |
| Jev | 34,635 | 34,635 | 34,595 |
| Total | 40,047 | 43,389 | 41,424 |

Total reported tokens fell 4.5% from the previous revision, with Muse tokens down 22%. The new total is 3.4% above the original run that supplied no operator excerpts. These are provider-reported counts, including cached prompt tokens, so the totals measure usage and do not estimate billed cost.
