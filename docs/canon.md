# The Canon (v1.1 Design & Dataset Audit)

**Humanity has probably said this before.**

The Canon is Dogmaticon's lightweight philosophical quotation engine, designed to run inside our **existing Cloudflare D1 SQLite database** (`web/migrations/0002_canon_quotes.sql` + SQLite `FTS5` full-text & tag retrieval) with zero paid APIs and zero extra infrastructure.

## Three Operations

1. **Precedent:** Find authentic historical quotations expressing similar ideas to a user's passage.
2. **Heresy:** Find authentic historical quotations that directly challenge the submitted argument or its hidden axioms.
3. **Apocrypha:** Synthesize fictional philosophical aphorisms through a thinker, tradition, or mashup (*Nietzsche on Instagram*, *Diogenes on LinkedIn*, *Marcus Aurelius on cryptocurrency*, *Marx × Ayn Rand on VC*, *Schopenhauer on dating apps*) — **unmistakably badged `APOCRYPHA · GENERATED PARODY`**.

## Strict Provenance Model

Every row in `canon_quotes` carries a mandatory `verification_status`:

| Status | Meaning |
|---|---|
| `authentic` | Sourced to a verified historical work and passage (with `source_work` & `source_location`). |
| `paraphrase` | Common summary or modern rendering rather than verbatim translation. |
| `disputed` | Famous attribution that is historically uncertain or commonly misattributed. |
| `apocrypha_parody` | Generated fictional aphorism — always labeled as satire, never presented as real. |

## Open Dataset & License Investigation

Before importing any external quotations, we audited free, open sources for data quality, format, and license compatibility:

| Source | Code / Compilation License | Underlying Text Status | Recommendation for Dogmaticon |
|---|---|---|---|
| **[`tsanghasona/athena-corpus`](https://huggingface.co/datasets/tsanghasona/athena-corpus)** & **[`tsangha/athena`](https://github.com/tsangha/athena)** | MIT (codebase) | ~727k Parquet chunks of public-domain & openly accessible philosophy, literature, religion, and political theory. Upstream embedding weights carry separate notices (some CC BY-NC). | **Primary seed candidate (Next):** Extract a lean 2,000–5,000 quotation subset filtered strictly to pre-1929 **public-domain** philosophical works with author/work metadata. Inspect `THIRD_PARTY_NOTICES.md`; do **not** bundle NC-licensed model weights. |
| **Wikisource** | CC BY-SA 4.0 (formatting/compilation) | Strictly public-domain or compatible open-license primary texts. | **High-trust verification source** for clean public-domain attributions (include CC BY-SA attribution where wiki markup/compilations are used). |
| **Wikiquote** | CC BY-SA 4.0 (compilation) | Mixes public-domain classics with modern copyrighted quotes; explicitly tags **Disputed** and **Misattributed** quotes. | Filter strictly to pre-1929 public-domain authors for seeding; leverage its *Disputed / Misattributed* tags later for `@dogmaticon verify`. |
| **[`sea9401/philosophy-mcp`](https://github.com/sea9401/philosophy-mcp)** | MIT (codebase) | Live zero-key MCP aggregator querying PhilPapers, Project Gutenberg, Internet Archive, Wikisource, Open Library, and SEP. | Not a static quote dump — great architectural reference for **Dogmaticon's own future MCP server** and optional on-demand lookup/caching. |

## Storage & Retrieval Plan (Lean First)

- **Start simple:** Seed 2,000–5,000 vetted public-domain quotes into D1 `canon_quotes` with `author`, `text`, `source_work`, `tradition`, `tags`, `license`, and `verification_status`, indexed via SQLite `FTS5` (`canon_quotes_fts`).
- **Cache opportunistically:** When verified quotes are fetched on demand, cache them in D1 with provenance metadata.
- **No premature vector DB:** Only explore inexpensive embeddings/semantic retrieval if `FTS5` + tag retrieval proves insufficient for Precedent/Heresy matching.
