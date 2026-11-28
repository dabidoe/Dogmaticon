# Handoff: Build `mythos.quest/philomath` (Live Argument X-Ray v1)

## Context & Ground Truth

- Conceptual specs live in:
  - `docs/philomath AGENTS instruction.md` (local)
  - `docs/Philmath RESEARCH proposal.md` (local)
  - `docs/deep-research-report.md` (local)
  - `philomath-lab/RESEARCH.md` (local math & operator spec)
- `philomath-lab/` (untracked Python prototype) contains clean Pydantic schemas, 9 deterministic graph operators (`operators.py`), a rewrite loop (`runtime.py`), and a toy MDL codebook (`mdl.py`), **but its text extractor (`extract.py`) is only a 2-regex stub**. Do NOT spend time extending offline Python scripts.
- MythOS's **MBSHIN Loop 1** is already closed and live on `main`:
  - `packages/shared/services/mbshin/compile.js` (`core.moves`, `core.stopRule` -> `layers.mind`)
  - `packages/shared/services/mbshin/brief.js` (`HOW YOU PROCESS THINGS`, `WHERE YOU STOP`, and `ctx`-driven `RIGHT NOW, UNDER PRESSURE`)
  - `packages/shared/services/mbshin/view.js` (`How they think` and `Where they stop` in `Inner life`)
  - `packages/shared/data/characterTemplates.js` & `packages/shared/services/characterTemplatePicker.js` (deterministic seeded `moves` + `stopRule` for all 13 backgrounds)
  - `apps/hero/server-app/services/characterCore.js` (LLM-authored `moves` + `stopRule` on cast mint)
  - Live `ctx` wired in `apps/hero/server-app/routes/conjureRoutes.js`, `apps/hero/server-app/services/play/freeTalk.js`, and `apps/hero/server-app/routes/adventureRunRoutes.js`.

## Goal (Steps 2–3)

Build an interactive web offshoot at **`mythos.quest/philomath`** (`<Route path="/philomath">` in `apps/hero/client/src/App.tsx` + Express route `/api/philomath/*` in `apps/hero/server-app/`) so PHILOMATH can be visually tested on real passages of philosophy, essays, tweets, and arguments — without training a premature ML model from scratch before collecting human-verified examples.

## What v1 Must Do

1. **Shared JS Core (`packages/shared/services/philomath/`)**
   - Port the 9-operator taxonomy from `philomath-lab/src/philomath/schema.py` & `operators.py`:
     `DOUBT`, `SUSPEND`, `NEGATE`, `DECOMPOSE`, `DEPENDENCY_TRACE`, `DECOUPLE`, `CONTEXTUALIZE`, `REVALUE`, `PERSPECTIVE_SHIFT`.
   - Enforce **Before-Graph provenance** (`explicit_in_text` vs `reconstructed_assumption`) so implied targets are never confused with explicit claims.
   - Include rhetorical framing and **Stopping Condition** (`stopRule` + termination mode: `convergence`, `suspension`, `oscillation`, `divergence`, `revision`).
   - **Deterministic quote-span verifier**: every extracted operator or node claiming text evidence must match an exact substring in the source passage (reject or flag hallucinated quotes).

2. **Backend (`apps/hero/server-app/routes/philomathRoutes.js` + service)**
   - `POST /api/philomath/analyze`: structured-output LLM extraction into the validated PHILOMATH transition schema:
     `Before (assumptions + provenance)` -> `Ordered Operator Chain (with exact quote spans)` -> `After (transformed claim)` + `Stopping Condition`.
   - Support **Compare Mode**: analyze two passages and compute their structural diff (e.g., same subject matter vs. different operator chain / different stopping rule).
   - `POST /api/philomath/feedback`: persist human grading (`nailed_it` / `wrong_move` + optional note) in MongoDB so verified examples accumulate organically as a future evaluation/training corpus.

3. **Frontend (`apps/hero/client/src/pages/philomath/PhilomathPage.tsx`)**
   - Clean visual **X-Ray for Arguments** (no raw JSON dumps):
     - Single-passage analyzer with inline highlighted quote spans linked to each operator step, explicit provenance badges (`Explicit in text` vs `Reconstructed assumption`), and the speaker's `Stopping Rule`.
     - Side-by-side **Compare Mode** (e.g., compare two arguments on pleasure, authority, or doubt).
     - 1-click starter passages (Descartes, Nietzsche, Pyrrhonian skepticism, anti-hedonism) for immediate testing.
     - **"Copy as MBSHIN Core"** bridge button: exports extracted `{ moves, stopRule }` ready for a MythOS character.

## Repository Rules (`AGENTS.md`)

- Never print or commit credentials; run `npm run security:secrets` before staging prompt or doc changes.
- Verify with `npm run test:node`, `npx tsc --noEmit` and `npx vitest run` from `apps/hero`, plus `npm run build` when client code changes, before committing on `main` and pushing (`git push -u origin main`).
- Keep the Python prototype in `philomath-lab/` frozen/untracked unless explicitly asked otherwise.
