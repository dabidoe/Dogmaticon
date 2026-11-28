# Perspective Swap (Move-Preserving Worldview Transplant)

Most ideological "rewrites" are shallow vocabulary mad-libs. Dogmaticon separates **how a mind moves** (its operator chain and rhetorical cadence) from **what it treats as sacred** (its axioms and value ordering).

## Pipeline

1. **Source Extraction:** Accepts raw pasted text, public `x.com`/`twitter.com` links via official public oEmbed, or public articles via SSRF-guarded HTTP fetch. Never bypasses paywalls or bot checks; if blocked, prompts the user to paste the text directly.
2. **Operator & Cadence Lock:** Extracts the speaker's exact moves across the [12-operator taxonomy](operators.md) and verifies every cited substring deterministically via `verifyQuoteSpan`.
3. **Axiom Transplant:** Flips only the foundational axioms into the target worldview while keeping the speaker's sentence rhythm, metaphor domain, and emotional temperature intact.
4. **Fracture Note & `@dogmaticon` Verdict:** Names the exact point where the speaker's temperament clashes with the transplanted ideology.
5. **Stylized Editorial Card:** Generates an optional risograph/magazine caricature via Meta `muse-image-1.0` and exports a 1200×675 PNG card with an unremovable satire banner:
   `DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)`.

## Nonpolitical & Historical Examples

Dogmaticon ships a `$0` curated gallery demonstrating that worldview mechanics apply far beyond electoral politics:

- *Marcus Aurelius → Silicon Valley Venture Capitalist*
- *Diogenes the Cynic → LinkedIn Thought Leader*
- *Achilles (Iliad IX) → Corporate HR Business Partner*
- *Napoleon Bonaparte → Marxist-Leninist*
- *Chamath Palihapitiya (archetype) → Democratic Socialist*
- Balanced *Red → Blue* and *Blue → Red* editorial pairs
