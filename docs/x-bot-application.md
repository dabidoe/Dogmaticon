# X Developer & AI Automation Approval Application (Draft)

> **Status:** Live automated replies are **disabled** (`X_BOT_MODE=dry-run`, `X_BOT_APPROVED=false`) until X grants prior written approval under X's automation rules for AI-powered reply bots. Do not purchase API credits or enable live posting before approval.

---

## 1. Concise Application / Use-Case Description (Ready to Paste)

**Account:** `@dogmaticon` (Profile website: `dogmaticon.org` — open-source belief compiler, MIT License)

**Purpose:**
`@dogmaticon` is an opt-in, non-commercial educational and computational-philosophy tool. When explicitly summoned by a user in a reply (`@dogmaticon compile`), it analyzes the parent post's underlying normative premises, value coordinates, and reasoning moves using our open-source Belief IR compiler and replies once with a plain-text, URL-free summary under 280 characters.

**How users invoke it (strictly summoned, zero unsolicited replies):**
- The bot polls its own mentions incrementally (`GET /2/users/:id/mentions` with `since_id`) and ignores all casual mentions unless the invoking post contains an explicit command (`@dogmaticon compile`, `examine`, or `analyze`).
- It retrieves only the immediate parent post (`GET /2/tweets/:id`) when referenced, never scrapes user profiles, never walks full threads, and never posts unsolicited replies, DMs, likes, reposts, or follows.

**Reply format & compliance:**
- Single plain-text reply under 280 characters containing: Belief IR version, top 3 relative worldview affinities, top 3 signed value coordinates, cognitive operators, and an optional brief diagnostic note.
- **No URLs, no media attachments, no multi-tweet threads, and no promotional links** in automated replies. The open-source specification and website (`dogmaticon.org`) live only in the account bio.
- Explicitly non-partisan and non-adjudicative: the tool models arguments, not people.

**Abuse, loop, and cost safeguards:**
- **Opt-out:** Any user can reply `@dogmaticon opt-out` (or `stop` / `unsubscribe`) to be permanently recorded in our opt-out table (`bot_opt_outs`).
- **Bot-loop prevention:** Self-mentions are ignored; every processed mention ID is persisted in D1 (`bot_replies`) for strict idempotency.
- **Rate limits:** Hard per-user daily cap (`3` replies/user/day) plus parent-post deduplication caching.
- **Operating modes:** Supports `dry-run` (default), `manual-approval` (human review queue before posting), and `live` (locked behind an explicit `X_BOT_APPROVED=true` flag).
- **Hard budget cap:** Hard \$5.00 initial X API spend cap (`X_API_BUDGET_CENTS=500`) enforced in D1 before every poll and write.

---

## 2. Minimal-Cost Unit Economics (POC Estimate)

| Step | X API Call | Est. Cost |
|---|---|---|
| Incremental mention poll (`since_id`, minimal fields) | `GET /2/users/:id/mentions` | ~\$0.003 |
| Parent argument fetch (skipped on cache hit) | `GET /2/tweets/:id` | ~\$0.003 |
| Single URL-free summoned reply (≤280 chars) | `POST /2/tweets` | \$0.010 |
| **Total per successful invocation (excl. inference)** | | **~\$0.016** |

- **Why zero URLs in replies:** X charges \$0.20 for content containing URLs vs. \$0.01 for summoned replies without URLs (a 20× cost reduction).
- **Hard initial cap:** \$5.00 (`X_API_BUDGET_CENTS=500`) covers ~300 successful invocations before polling and posting halt automatically.
