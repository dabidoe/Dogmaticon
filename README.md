# DOGMATICON

**Remix the architecture of belief.**

Dogmaticon is a free, open-source intellectual toy: part philosophical laboratory, part rhetorical analysis engine, part eccentric Byzantine dogma robot.

> *"Your dogma has been examined. Three unexamined axioms detected. Calvinism with a standing desk. Go forth and reconsider."*

## Core Modes

- **Perspective Swap (Now):** Paste a public link or quote, hold the speaker's cognitive operators and rhetorical cadence constant, and flip only the axioms (*LinkedIn Hustle → Epicureanism*, *AI Manifesto → Amish Traditionalism*, *HOA Regulations → Anarchism*, *Marcus Aurelius → Silicon Valley VC*, *Diogenes → LinkedIn*, *Napoleon → Marxist-Leninist*, *Chamath → DemSoc*, balanced *Red ⇄ Blue*).
- **Take X-Ray + Rubric Spectrum (Now):** Deconstruct passages across 12 cognitive operators with **deterministic Unicode quote-span verification**, hard separation between **verified textual evidence** and **inferred assumptions**, and an explicit `1–5` scoring rubric (zero arbitrary LLM percentages).
- **Decision Crucible (Now):** Collide 2–3 incompatible philosophical frameworks against a real-world — or absurdly trivial — dilemma without mushy chatbot averaging.
- **The Canon (Next — v1.1):** *"Humanity has probably said this before."* Lightweight D1 + `FTS5` quotation engine (`Precedent`, `Heresy`, `Apocrypha`) with strict `authentic | paraphrase | disputed | apocrypha_parody` provenance badges. See [docs/canon.md](docs/canon.md).
- **Social Commands, Mirror & Dogmaticon MCP (Later):** Manual-first `@dogmaticon` reply cards today; future bot commands, self-profiling Mirror, and MCP server. See [docs/ROADMAP.md](docs/ROADMAP.md) and [docs/social-commands.md](docs/social-commands.md).

## Lean Architecture

```text
dogmaticon/
├── web/
│   ├── shared/         # 12-operator schema, verifyQuoteSpan, explicit Spectrum rubric, Crucible lenses, $0 curated gallery
│   ├── worker/         # Hono Cloudflare Worker (Swap, X-Ray, Crucible, global budget guard, D1/R2, OG meta, JSONL export)
│   ├── src/            # React + Vite + Tailwind editorial UI, Byzantine automaton emblem, 1200x675 Canvas PNG cards
│   ├── migrations/     # D1 SQLite migrations (0001_init.sql + 0002_canon_quotes.sql FTS5)
│   └── tests/          # Node unit & integration tests
├── formal-engine/      # Offline Python graph-rewriting, MDL compression & recovery engine (35 pytest tests)
└── docs/               # GitBook-ready documentation (SUMMARY.md + 9 guides)
```

`formal-engine/` consumes public verified exports from `GET /api/export.jsonl` offline via `philomath import-workbench` — keeping the Cloudflare Worker production runtime lean and Python-free.

## Quickstart

```bash
cd web
npm install
npm test
npm run typecheck
npm run build
```

See [docs/self-hosting.md](docs/self-hosting.md) for local `wrangler dev` setup, Cloudflare D1/R2 provisioning, and GitBook sync.

## License

MIT — see [LICENSE](LICENSE).
