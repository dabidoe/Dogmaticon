# Jev System One, Meta Muse, Costs & X Bot Architecture

Dogmaticon splits **structured judgment** from **creative prose** using two complementary models on a single Cloudflare Worker + D1 database.

## 1. Two-Model Architecture ("Judgments from Jev, Prose from Muse")

1. **TypeSafe System One — Jev (`jev-1.14.0`, `web/worker/jev.js`):**
   - Endpoint: `POST https://api.typesafe.ai/v1/systemone`
   - **30-question parallel fan-out (`scorePassageSignals`):** Ingests a passage once and evaluates all 18 canonical values (`Choice`), 12 cognitive operators (`Noul`), and deadpan irony (`meta_ironic`, `Noul`) in **100–250ms**.
   - **Intent routing (`classifyChatIntent`):** Routes follow-up messages (`transform` vs. `new_passage` vs. `followup`) in ~75ms.
   - **Safety & prompt-injection guard (`checkTransformSafety`):** Blocks bot hijacking and targeted harassment in ~65ms *before* calling the generative model.
2. **Meta Muse (`muse-ember-1.0` / `muse-spark-1.0`, `web/worker/llm.js`):**
   - Extracts premises and passage-specific operator explanations with verbatim excerpts. Verified operator excerpts can enrich a Jev signal or recover a missed move. It also writes dry 1-sentence verdicts and move-preserving `TRANSFORM` rewrites (e.g., *"make this into a communist manifesto"*).

## 2. Exact Unit Costs (Per Action)

| Action | Jev (`jev-1.14.0`) | Meta Muse (`muse-ember-1.0`*) | Cloudflare Workers + D1 | **Total Est. Cost** |
|---|---:|---:|---:|---:|
| **`ANALYZE` (1 post)** | ~\$0.00013 (3k input tokens, \$0 output) | ~\$0.0010 – \$0.0015 | \$0 (free tier: 100k req/day) | **~\$0.0012 – \$0.0016 / run** (~650 runs per \$1) |
| **`TRANSFORM` (follow-up)** | ~\$0.00001 (intent + safety check) | ~\$0.0008 – \$0.0012 | \$0 | **~\$0.0008 – \$0.0012 / run** (~900 runs per \$1) |
| **1-Shot Bot `TRANSFORM`** (brand-new post + transform) | ~\$0.00014 | ~\$0.0020 – \$0.0027 | \$0 | **~\$0.0021 – \$0.0028 / run** (~380 runs per \$1) |
| **Repeat tag on same viral post** (D1 parent-post cache hit) | \$0 | \$0 | \$0 | **\$0.00** |

*\*Muse cost is estimated at conservative \$0.25/M input + \$1.00/M output tokens (`web/worker/usage.js`); actual spend is tracked live in `/admin` and hard-capped by `GLOBAL_DAILY_BUDGET_CENTS` (\$2/day) and `GLOBAL_MONTHLY_BUDGET_CENTS` (\$15/mo).*

## 3. X (Twitter) API v2 Bot Setup

The Worker runs a `*/2 * * * *` Cron trigger (`web/worker/bot.js`) that is a safe no-op until credentials are set.

1. Create an X account (`@dogmaticon`) and an App in `developer.x.com` with **Read and Write** permissions (requires X API Basic or Pay-Per-Use credits to read `GET /2/users/:id/mentions`).
2. Add your secrets via Wrangler (OAuth 1.0a signing is built in using native WebCrypto HMAC-SHA1, so write tokens never expire):

```bash
cd web
npx wrangler secret put X_BOT_USER_ID
npx wrangler secret put X_BOT_BEARER_TOKEN
npx wrangler secret put X_API_KEY
npx wrangler secret put X_API_SECRET
npx wrangler secret put X_ACCESS_TOKEN
npx wrangler secret put X_ACCESS_SECRET
```
