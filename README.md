<p align="center">
  <a href="https://dogmaticon.org">
    <img src="web/public/images/og-default.png" alt="Dogmaticon — See the assumptions inside any argument." width="820" />
  </a>
</p>

<p align="center">
  <strong>Open-source belief compiler, worldview analyzer, and remote MCP server.</strong><br />
  Separate what’s stated from what’s smuggled in—then swap one premise to see what survives.
</p>

<p align="center">
  <a href="https://dogmaticon.org"><strong>Live App (dogmaticon.org)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://dogmaticon.org/quiz">Quick Dogma Quiz</a>
  &nbsp;·&nbsp;
  <a href="https://dogmaticon.org/specimens">Philosophical Atlas</a>
  &nbsp;·&nbsp;
  <a href="https://dogmaticon.org/api">MCP &amp; REST API</a>
  &nbsp;·&nbsp;
  <a href="https://dogmaticon.org/llms.txt">llms.txt</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/live-dogmaticon.org-0044cc?style=flat-square" alt="Live at dogmaticon.org" />
  <img src="https://img.shields.io/badge/MCP-Streamable%20HTTP-18181b?style=flat-square" alt="MCP Streamable HTTP" />
  <img src="https://img.shields.io/badge/runtime-Cloudflare%20Workers%20%2B%20D1-f38020?style=flat-square" alt="Cloudflare Workers + D1" />
  <img src="https://img.shields.io/badge/license-MIT-15803d?style=flat-square" alt="MIT License" />
</p>

---

## Product demo

[![Watch the 26-second Dogmaticon demo](docs/media/dogmaticon-demo.jpg)](https://baerdigital.com/ai-media/dogmaticon-showcase.mp4)

[Watch the demo (26 seconds)](https://baerdigital.com/ai-media/dogmaticon-showcase.mp4) for a quick look at persona chat, interactive premise swaps, and the quiz result.

## Visual Overview

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://dogmaticon.org/s/nothing-to-hide">
        <img src="web/public/images/plates/plate-nothing-to-hide.png" alt="01 — Spot the hidden premise" />
      </a>
      <br />
      <strong>01 · Spot the hidden premise</strong><br />
      <sub>Separates verbatim quoted claims from unstated assumptions with exact Unicode span verification.</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://dogmaticon.org/s/were-a-family">
        <img src="web/public/images/plates/plate-were-a-family.png" alt="02 — Score values & dogmas" />
      </a>
      <br />
      <strong>02 · Score values &amp; dogmas</strong><br />
      <sub>Deterministic cosine scoring across 15 orthogonal worldviews and 12 cognitive operators.</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://dogmaticon.org/s/software-terms">
        <img src="web/public/images/plates/plate-eula-commissar.png" alt="03 — Swap one premise" />
      </a>
      <br />
      <strong>03 · Swap one premise</strong><br />
      <sub>Holds a speaker’s cadence and logic constant while transplanting the load-bearing axiom.</sub>
    </td>
  </tr>
</table>

## What’s Inside

- **Argument Compiler & Perspective Swap** ([dogmaticon.org](https://dogmaticon.org)) — Paste a quote, post, policy, URL, or screenshot to extract **Belief IR v1.0** (explicit axioms, reconstructed assumptions, 12 cognitive operators, and deterministic worldview affinities) and rewrite it through any competing lens.
- **Quick Dogma Quiz** ([dogmaticon.org/quiz](https://dogmaticon.org/quiz)) — 12-question core + adaptive profiling with portable share codes and head-to-head comparison at $0 inference cost.
- **Living Philosophical Atlas & “Chat With”** ([dogmaticon.org/specimens](https://dogmaticon.org/specimens)) — Compare historical thinkers, modern figures, and AI models on professed vs. lived ethics, and converse directly with **22 thinkers** (Jefferson, Franklin, Marcus Aurelius, Kant, Nietzsche, Marx, Socrates, Camus, Douglass, de Beauvoir, Laozi, Confucius, and more) powered by Benchmark-1 intact character kernels.
- **Remote MCP Server & REST API** ([dogmaticon.org/api](https://dogmaticon.org/api)) — Connect any AI agent via Streamable HTTP at `https://dogmaticon.org/mcp`, including a **$0 Agent-Native Mode** where external agents use their own LLM tokens.

## Remote MCP Connector (`https://dogmaticon.org/mcp`)

Add Dogmaticon to Claude, Cursor, ChatGPT Connectors, Antigravity, or any MCP client:

```json
{
  "mcpServers": {
    "dogmaticon": {
      "url": "https://dogmaticon.org/mcp"
    }
  }
}
```

### $0 Agent-Native Mode (uses your own LLM tokens, no rate limit)
- **Prompts:** `compile_belief_ir` · `embody_persona`
- **Tools:** `dogmaticon_get_persona_kernel` · `dogmaticon_verify_and_score` · `dogmaticon_presets`
- **Resources:** `dogmaticon://presets` · `dogmaticon://gallery`

### Hosted Tools (or pass `X-Dogmaticon-Api-Key` for BYOK)
- `dogmaticon_analyze` · `dogmaticon_transform` · `dogmaticon_crucible` · `dogmaticon_persona_chat`
- They store nothing unless called with `save: true` (then a private record), return a compact result unless called with `detail: "full"`, and report the remaining daily quota and its midnight-UTC reset.
- `dogmaticon_presets` returns a short index by default; pass `section` (and optionally `ids`) for full entries.

See [`https://dogmaticon.org/llms.txt`](https://dogmaticon.org/llms.txt) for the full machine-readable guide.

## How the Compiler Works

```text
Natural language (post, link, quote, screenshot)
        │
        ▼  Semantic parser + deterministic Unicode quote-span verifier
Belief IR (JSON) — Axioms · Canonical Values · 12 Cognitive Operators · Constraints
        │
        ├──▶ Deterministic Worldview Scorer (15 orthogonal worldviews, zero LLM-invented %)
        ├──▶ Perspective Swap, Decision Crucible & Benchmark-1 Persona Kernels
        ├──▶ Remote MCP Server (/mcp) & REST API (/api/*)
        └──▶ Offline formal engine (formal-engine/ graph rewriting, MDL compression & recovery)
```

- **No LLM-invented percentages:** Worldview affinities are computed deterministically from canonical value alignment (80%) and cognitive operator overlap (20%) against editable worldview models.
- **Verified receipts:** Explicit axioms must pass deterministic character-offset verification against the source text; unverified or hallucinated quotes are automatically downgraded to `reconstructed_assumption`.
- **Privacy & spend guardrails:** Generated records default to private, global daily/monthly spend caps protect hosted inference, and BYOK headers bypass limits without storing keys.

## Repository Layout

```text
dogmaticon/
├── web/
│   ├── shared/         # Belief IR v1, 42 worldviews, 12 operators, 22 persona kernels, Quick Dogma v2.1, span verifier
│   ├── worker/         # Hono Cloudflare Worker (/api/*, /mcp Streamable HTTP, /llms.txt, Firebase JWKS auth, D1 telemetry)
│   ├── src/            # React + Vite + Tailwind UI (Workbench, Quiz, Atlas, Dogmas, API/MCP docs, Admin)
│   ├── migrations/     # D1 SQLite migrations (records, spend_ledger, users, usage_events, bot_mentions)
│   └── tests/          # Node unit & integration tests (36 tests)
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

Copy `web/.env.example` to `web/.dev.vars` to configure your LLM key, Firebase project (`FIREBASE_PROJECT_ID` + `VITE_FIREBASE_*`), and `ADMIN_EMAILS`. See [docs/self-hosting.md](docs/self-hosting.md) for D1 migrations and Cloudflare Workers deployment.

## License

MIT — see [LICENSE](LICENSE).
