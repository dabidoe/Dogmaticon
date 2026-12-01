# Dogmaticon Roadmap

**Guiding principle:** *Ship a sharp, verifiable, genuinely funny intellectual instrument—part ideological nutrition label, part move-preserving satire engine, part open-source belief compiler.*

---

## Now (v2 — Live Web Playground & Bot Core)

- **Conversational Belief Compiler (`/`):** Drop text, public links (including X/Twitter oEmbed), or screenshots → compile to **Belief IR v1** with deterministic Unicode quote-span verification.
- **Deterministic Worldview Mix:** `"This post is: 55% Founder-VC · 30% Stoic · 15% Work Ethic"` computed deterministically from 18 canonical values + 12 cognitive operators against editable worldview models (`web/shared/worldviews.js`).
- **2-Mode Bot Core (`ANALYZE` + `TRANSFORM`):**
  - Default = `ANALYZE` (worldview mix + hidden axiom + dry verdict + `/s/:slug` receipt, strictly ≤280 chars).
  - Freeform instruction = `TRANSFORM` (*"make this into a communist manifesto"*, *"rewrite as Corporate HR"*) returning a structured card + ≤280-char social reply.
- **Built-in Guide (`/docs`) & Admin Telemetry (`/admin`):** Deep-linked operator/value/worldview badges, Firebase Google sign-in gate (3 free anonymous runs), tiered LLM routing (`Jev` fast tier + `Meta Muse` creative tier), and hard spend caps.

## Next (v2.1 — `@dogmaticon` Social Bot Rollout)

- **Phase 1 — Manual "Wizard of Oz" Validation ($0):** Run `@dogmaticon` manually on 25–30 real posts using the web app's 1-click ≤280-char replies + `/s/:slug` OG cards to measure which format resonates most (`ANALYZE` vs `TRANSFORM`).
- **Phase 2 — Automated Bot Worker:** Add a Cloudflare Worker Cron poller (`*/2 * * * *`) for Bluesky (free ATProto API) and/or X API v2 mentions that routes bare `@dogmaticon` → `ANALYZE` and `@dogmaticon <instruction>` → `TRANSFORM`.
- **Public Receipt Pages (`/s/:slug`):** Render full interactive Belief IR + Transform cards directly when visitors click a bot receipt link.

## Later (Optional Extensions)

- **The Canon (`Precedent`, `Heresy`, `Apocrypha`):** Seed 2,000–5,000 vetted public-domain philosophical quotes into D1 `FTS5` (`web/migrations/0002_canon_quotes.sql`). See [The Canon](canon.md).
- **Expanded Worldview Models:** Community PRs adding Marxist/Communist, Populist Right, Managerial/HR, and Religious worldview vectors to `web/shared/worldviews.js`.
- **Dogmaticon MCP Server:** Expose `dogmaticon_analyze` and `dogmaticon_transform` to external AI agents.
