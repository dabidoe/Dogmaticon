# Dogmaticon Character, Social Commands & Future MCP

## The Character: Mechanical Byzantine Monk

*Dogmaticon* plays intentionally on two meanings: a mechanical **dogma robot** and the **Dogmatikon**, an Orthodox Christian liturgical hymn expressing theological doctrine.

Dogmaticon's mascot (a gold-cogged Byzantine nimbus framing a single analytical ocular lens) and editorial voice lean into that juxtaposition:

- **Tone:** Erudite, slightly pompous, dryly humorous philosophical automaton — somewhere between a Byzantine oracle, a mechanical monk, and a judgmental intellectual apparatus.
- **Example verdict:**
  > *"Your dogma has been examined. Three unexamined axioms detected. Calvinism with a standing desk. Go forth and reconsider."*
- **Guardrails:** Never generic chatbot cheerfulness, never forced puns, and never partisan editorializing. Every camp gets the exact same analytical scalpel.

## `@dogmaticon` Social Command Spec (Manual Testing First — No Bot API in v1)

Before building any social platform automation, every mode generates copy-ready `≤280`-character reply cards so we can manually test and publish examples and see which formats genuinely entertain people.

Planned command vocabulary for a future `@dogmaticon` social account:

| Command | Mode | Output |
|---|---|---|
| `@dogmaticon` | Spectrum | Compact philosophical fingerprint, rubric scores, dry verdict, and full-receipts link. |
| `@dogmaticon xray` | Take X-Ray | Verified operator chain, hidden axiom, rubric scores, and receipts link. |
| `@dogmaticon swap <lens>` | Perspective Swap | Short move-preserving worldview remix + clearly badged parody editorial card link. |
| `@dogmaticon canon` | Canon · Precedent | Closest authentic historical quotation with source attribution. |
| `@dogmaticon heresy` | Canon · Heresy | Sharpest authentic historical counterargument. |
| `@dogmaticon apocrypha <thinker>` | Canon · Apocrypha | Explicitly labeled generated satirical aphorism. |
| `@dogmaticon verify` | Canon · Verify | Checks whether a quoted saying is authentic, paraphrased, or misattributed. |

## Future Distribution: Dogmaticon MCP (Later)

Inspired in part by open-source reference tools like [`sea9401/philosophy-mcp`](https://github.com/sea9401/philosophy-mcp), a future optional MCP server can expose Dogmaticon's existing Worker/shared primitives to external AI agents:

- `dogmaticon_xray` — Verified operator chain + rubric Spectrum.
- `dogmaticon_swap` — Move-preserving worldview transplant.
- `dogmaticon_crucible` — Multi-lens dilemma collision.
- `dogmaticon_canon_search` — Precedent / Heresy retrieval over D1 `canon_quotes`.

This is a future distribution channel, not a v1 launch prerequisite.
