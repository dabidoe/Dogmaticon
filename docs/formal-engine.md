# Formal Engine & Production Architecture

Dogmaticon stays lean by maintaining a **strict producer/consumer boundary** between the live web runtime and the offline formal Python engine:

```text
Cloudflare Worker (web/worker/)              Offline Formal Engine (formal-engine/)
───────────────────────────────              ──────────────────────────────────────
• Fast HTTP inference (Hono)                 • Deterministic belief-graph rewriting
• Unicode quote-span verification            • MDL operator-chain compression
• Rubric-backed Spectrum & @dogmaticon       • Common-support JS divergence
• D1 (private-by-default) + R2 art           • Operator recovery benchmarks
• Global spend cap + BYOK bypass             • 35 offline pytest tests
              │                                            ▲
              └────────── GET /api/export.jsonl ───────────┘
                        (philomath import-workbench)
```

## Why This Separation Matters

1. **Zero Python in the production request path:** Cloudflare Workers run at edge latency on the free tier with zero container cold starts or Python runtime maintenance.
2. **Zero duplicated formal logic:** `formal-engine/` (ported directly from `MythOS/philomath-lab/`) owns graph rewriting, Minimum Description Length (MDL) compression, and recovery benchmarks. The web runtime never re-implements those modules.
3. **One canonical JSONL contract:** `GET /api/export.jsonl` streams public, span-verified X-Ray records formatted by `toPhilomathLabRecord()` in `web/shared/schema.js`. Feed them directly into the Python CLI:

```bash
cd formal-engine
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest
philomath import-workbench ../dogmaticon-verified-export.jsonl
```
