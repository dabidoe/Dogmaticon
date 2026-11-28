# Self-Hosting & Cloudflare Deploy

Dogmaticon runs on **Cloudflare Workers + Workers Static Assets + D1 + R2** (free tier) with any OpenAI-compatible model endpoint (defaulting to Meta Muse).

## 1. Local Development

```bash
cd web
npm install
cp .env.example .dev.vars
# Edit .dev.vars and set META_API_KEY (or PHILOMATH_LLM_* for OpenAI / OpenRouter / Ollama)

# Run tests + production build
npm test
npm run typecheck
npm run build

# Run local Cloudflare Worker + Static Assets
npx wrangler dev
```

## 2. Production Cloudflare Deploy (Free Tier)

```bash
cd web

# 1. Create D1 database and R2 bucket
npx wrangler d1 create dogmaticon
npx wrangler r2 bucket create dogmaticon-art

# 2. Paste the returned database_id into web/wrangler.jsonc and uncomment the d1_databases & r2_buckets blocks

# 3. Apply D1 migrations
npm run db:migrate:remote

# 4. Set your inference API key as an encrypted Worker secret
npx wrangler secret put META_API_KEY
# Optional: npx wrangler secret put TURNSTILE_SECRET_KEY

# 5. Build and deploy
npm run deploy
```

## 3. Global Spend Cap & Privacy Controls

Configure spending guardrails in `web/wrangler.jsonc` (`vars`):

- `GLOBAL_DAILY_BUDGET_CENTS` — Hard UTC daily cap in cents (default `200` = \$2.00/day).
- `GLOBAL_MONTHLY_BUDGET_CENTS` — Hard UTC monthly cap in cents (default `1500` = \$15.00/month).
- `IP_DAILY_LIMIT` — Free runs per hashed IP per day (default `8`).

When the global cap is reached, hosted runs pause cleanly with HTTP `429` while the curated gallery stays 100% live at \$0 and users can still run via browser-only **BYOK** (`X-Dogmaticon-Api-Key`).

All generated Swaps and X-Rays default to **`visibility: 'private'`**. Creators receive a browser-stored access token to toggle `private ↔ public` at any time. Private records are never returned in `/api/gallery`, `/api/export.jsonl`, or `/s/:slug` Open Graph previews.
