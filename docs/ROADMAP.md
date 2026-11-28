# Dogmaticon Roadmap

**Guiding principle:** *Ship an amusing, genuinely interesting intellectual toy — part philosophical laboratory, part rhetorical analysis engine, part eccentric dogma robot — not an enterprise philosophy platform.*

Free and open source. No subscriptions, no mandatory accounts, no paid quotation APIs, and no unnecessary infrastructure.

---

## Now (v1 Launch)

- **Perspective Swap:** Move-preserving worldview transplants with deterministic quote-span verification and unmistakably badged satirical editorial cards.
- **Take X-Ray + Rubric Spectrum:** 12-operator dissection separating verified textual evidence from inferred assumptions, scored strictly on deterministic ratios and explicit `1–5` rubric scales (zero arbitrary percentages).
- **Decision Crucible:** Collide 2–3 incompatible philosophical frameworks against real-world or absurdly trivial dilemmas without therapist-slop averaging.
- **Curated `$0` Gallery:** Entertaining examples well beyond left-vs-right politics (*LinkedIn Hustle → Epicureanism*, *Silicon Valley AI Manifesto → Amish Traditionalism*, *HOA Regulations → Anarchism*, *Marcus Aurelius → VC*, *Diogenes → LinkedIn*, *Achilles → Corporate HR*, *Napoleon → Marxist-Leninist*, *Reply-All Crucible*, plus *Chamath → DemSoc* and *Red ⇄ Blue*).
- **Dogmaticon Identity & Editorial Cards:** Byzantine automaton / mechanical monk mascot & dryly pompous verdict voice, 1200×675 downloadable PNG cards, private-by-default persistence, and global daily/monthly inference spending caps.

## Next (v1.1 Lightweight Extensions)

- **The Canon (`Precedent`, `Heresy`, `Apocrypha`):** *"Humanity has probably said this before."* Seed 2,000–5,000 vetted public-domain philosophical quotations into the **existing Cloudflare D1 database** (`web/migrations/0002_canon_quotes.sql` + SQLite `FTS5` text/tag index) with strict provenance badges (`authentic | paraphrase | disputed | apocrypha_parody`). See [The Canon](canon.md).
- **Manual `@dogmaticon` Reply Testing:** Publish and evaluate real social reply cards manually before building any social platform automation.

## Later (Optional Experiments — Not Launch Prerequisites)

- **`@dogmaticon` Social Bot Commands:** `@dogmaticon`, `xray`, `swap`, `canon`, `heresy`, `apocrypha`, `verify`. See [Social Commands & Character](social-commands.md).
- **The Mirror:** Interactive dilemmas mapping a user's own reasoning moves and philosophical tendencies.
- **Reasoning-Aware Quotation Retrieval:** Lightweight semantic retrieval over D1 Canon only if inexpensive and demonstrably better than `FTS5` + tags.
- **Dogmaticon MCP Server:** Expose argument X-Ray, axiom extraction, Perspective Swap, Canon retrieval, and Crucible collision as an MCP server for external AI agents.
