# DOGMATICON

**Remix the architecture of belief.**

Dogmaticon is an open-source web instrument for dissecting how arguments actually work and remixing their underlying axioms without losing the speaker's cognitive style.

## What It Does (v1)

- **Perspective Swap:** Paste a public link or quote, hold the speaker's cognitive operators and rhetorical cadence constant, and transplant only the axioms (*Marcus Aurelius → Silicon Valley VC*, *Diogenes → LinkedIn Thought Leader*, *Achilles → Corporate HR*, *Napoleon → Marxist-Leninist*, *Chamath → Democratic Socialist*, balanced *Red ⇄ Blue*).
- **Take X-Ray + Rubric Spectrum:** Deconstructs passages across 12 cognitive operators with **deterministic Unicode quote-span verification**, explicit separation between **verified textual evidence** and **inferred assumptions**, and a **1–5 anchored scoring rubric** (zero arbitrary LLM percentages).
- **Editorial Share Cards + `@dogmaticon` Reply Format:** Exports 1200×675 print-editorial PNG cards (with unremovable satire banners on swaps) and copy-ready ≤280-char `@dogmaticon` reply cards for manual publishing — no social platform bot integrations in v1.
- **Privacy & Cost Guardrails:** Generated results default to **`private`** (creator-token gated with explicit `private ↔ public` toggle), backed by a hard **global daily & monthly inference spend cap**, per-IP daily quota, and browser-only **BYOK** override.

## Lean Architecture

```text
dogmaticon/
├── web/
│   ├── shared/         # 12-operator schema, Unicode verifyQuoteSpan, explicit Spectrum rubric, $0 curated gallery
│   ├── worker/         # Hono Cloudflare Worker (Swap, X-Ray, global budget guard, D1/R2, OG meta, JSONL export)
│   ├── src/            # React + Vite + Tailwind editorial UI + 1200x675 Canvas PNG exporter
│   ├── migrations/     # D1 SQLite schema (records, spend_ledger, ip_quotas)
│   └── tests/          # Node unit & integration tests
├── formal-engine/      # Offline Python graph-rewriting, MDL compression & recovery engine (35 pytest tests)
└── docs/               # GitBook-ready documentation (SUMMARY.md + 6 guides)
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
