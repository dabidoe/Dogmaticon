# DOGMATICON

**What if belief systems were programmable?**

Dogmaticon is an open-source experimental framework for representing, analyzing, and transforming human reasoning. Think of it as a **compiler playground for human belief**.

The website is the interactive demonstration. The underlying **Belief Intermediate Representation (IR)**, editable worldview models, and formal graph engine are the project.

## How It Works

```text
Natural language (post, link, quote, screenshot)
        │
        ▼  Semantic parser + deterministic Unicode quote-span verifier
Belief IR (JSON) — Axioms · Canonical Values · 12 Cognitive Operators · Constraints
        │
        ├──▶ Deterministic Worldview Scorer ("This post is: 55% Founder-VC · 30% Stoic · 15% Work Ethic")
        ├──▶ Conversational transforms (Perspective Swap, Agape lens, Steelman, Worldview Collision)
        └──▶ Offline formal engine (`formal-engine/` graph rewriting, MDL compression & recovery)
```

- **No LLM-invented percentages:** The `"This post is..."` breakdown is computed deterministically from canonical value alignment (80%) and cognitive operator overlap (20%) against editable worldview models.
- **Verified receipts:** Explicit axioms must pass deterministic character-offset verification against the source text; unverified quotes are downgraded to `reconstructed_assumption`.
- **Conversational playground + built-in Guide:** Drop in text, a public URL, or a screenshot, inspect the raw Belief IR JSON, ask follow-up questions, and click any operator, value, or worldview badge to jump straight into the built-in Guide (`/docs`).
- **Firebase login gate + `/admin` telemetry:** Visitors get 3 free anonymous runs before signing in with Google (Firebase Auth), with real token usage, estimated cost, and user activity tracked in D1 and surfaced at `/admin`.

## Repository Layout

```text
dogmaticon/
├── web/
│   ├── shared/         # Belief IR v1, 18 canonical values, 11 editable worldviews, 12 operators, span verifier
│   ├── worker/         # Hono Cloudflare Worker (/api/chat, Firebase JWKS auth, usage telemetry, /api/admin/overview)
│   ├── src/            # React + Vite + Tailwind UI (Chat playground, built-in Guide, Admin panel)
│   ├── migrations/     # D1 SQLite migrations (records, spend_ledger, users, usage_events)
│   └── tests/          # Node unit & integration tests
├── formal-engine/      # Offline Python graph-rewriting, MDL compression & recovery engine (35 pytest tests)
└── docs/               # Specification, theory, roadmap, and self-hosting guides
```

## Quickstart

```bash
cd web
npm install
npm test
npm run typecheck
npm run build
```

Copy `web/.env.example` to `web/.dev.vars` to configure your LLM key, Firebase project (`FIREBASE_PROJECT_ID` + `VITE_FIREBASE_*`), and `ADMIN_EMAILS`. See [docs/self-hosting.md](docs/self-hosting.md) for D1 migrations and Cloudflare Workers deploy.

## License

MIT — see [LICENSE](LICENSE).
