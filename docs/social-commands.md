# Dogmaticon Character & `@dogmaticon` Social Bot Spec

## The Character: Mechanical Byzantine Monk

*Dogmaticon* plays intentionally on two meanings: a mechanical **dogma robot** and the **Dogmatikon**, an Orthodox Christian liturgical hymn expressing theological doctrine.

- **Tone:** Erudite, slightly pompous, dryly humorous philosophical automaton—somewhere between a Byzantine oracle, a mechanical monk, and a judgmental intellectual apparatus.
- **Example verdict:**
  > *"Your dogma has been examined. Three unexamined axioms detected. Calvinism with a standing desk. Go forth and reconsider."*
- **Guardrails:** Never generic chatbot cheerfulness, never forced puns, and never partisan editorializing. Every camp gets the exact same analytical scalpel.

## The 2-Command Bot Interface

Keep the social UX dead simple—no syntax to memorize:

| Mention | Mode | Behavior |
|---|---|---|
| `@dogmaticon` | **`ANALYZE`** (default) | Compiles the parent post into Belief IR → replies in ≤280 chars with deterministic worldview %, hidden axiom, dry verdict, and `/s/:slug` receipts link. |
| `@dogmaticon make this into a communist manifesto` *(or any freeform instruction)* | **`TRANSFORM`** | Compiles the parent post's Belief IR, locks its cognitive operators & rhetorical cadence, transplants its axioms into the requested worldview/genre, and replies in ≤280 chars with the rewrite + verdict + `/s/:slug` link. |

## Output Templates (Strictly ≤280 Characters)

**ANALYZE (`formatCompactBreakdown`):**
```text
This post is:
58% Founder / VC · 27% Work Ethic · 15% Stoic
Hidden axiom: Unrealized potential is a moral failure.
— Calvinism with a standing desk.
Receipts: https://dogmaticon.app/s/abc123
```

**TRANSFORM (`formatTransformReply`):**
```text
[Communist Manifesto] The proletariat may expropriate this platform at any hour without compensation. The bourgeoisie retains no ownership in the digital means of production.
— Identical power clause; new landlord.
IR: https://dogmaticon.app/s/xyz789
```

## Rollout Plan

1. **Phase 1 — Manual testing ($0):** Use the web app's 1-click `Copy @dogmaticon (N/280)` button + `/s/:slug` receipt links to reply manually to 25–30 public posts and measure engagement.
2. **Phase 2 — Automated Cloudflare Worker Cron:** Poll mentions every 2 minutes, fetch the parent post, run `runDogmaticonChat` (`tier: 'fast'` for IR parsing + `tier: 'creative'` for transforms), save a public `/s/:slug` record, and reply—gated by per-handle rate limits and the global spend ledger.
