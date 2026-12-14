# WATW client portal

Private chat where each WATW client gives instructions about THEIR OWN website. Not public: access is a secret link per client (`/c/<token>`, stored hashed, HttpOnly cookie, noindex).

## How it works
- Cloudflare Worker + D1 (free tier). Separate from the main Pages site. Plain JS, no dependencies.
- Agent = Claude tool loop (Messages API), not the Agent SDK: the SDK needs a shell/container and we want none. Tools: `get_site_content`, `update_site_content`, `request_approval`. No shell, no files, no other clients.
- **Code decides safe vs risky** (`SAFE_PATHS` in `src/index.js`): tagline, about, announcement, hours, service names/descriptions apply instantly. Prices, phone, email, address, business name and anything else go to the approval queue (`/admin`, Bearer `ADMIN_TOKEN`), and optionally ping `NOTIFY_WEBHOOK`.
- Limits per client per month: `MONTHLY_MESSAGE_CAP` (150) and `MONTHLY_COST_CAP_USD` ($5); 10 msgs/min; 1000 chars/msg. Every message, change (old/new value) and token cost is logged in D1.
- No `ANTHROPIC_API_KEY` set = offline demo mode (keyword stand-in), used for local tests.
- Client site preview: `/demo/<slug>` renders from the client's content.

## Deploy (needs Felipe's Cloudflare login + an Anthropic API key)
```
cd client-portal && npm i
npx wrangler d1 create watw-client-portal      # paste id into wrangler.toml
npx wrangler d1 execute watw-client-portal --remote --file=schema.sql
# new client: pick a random token (>=24 chars), insert sha256(token) via seed-demo.sql pattern
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put ADMIN_TOKEN
npx wrangler deploy
```
Then point portal.weautomatetheworld.com at the Worker (free). Link for a client: `https://portal.../c/<token>`.

## Cost per client (estimate)
About 4k input + 0.3k output tokens per message (system prompt, content, history, 2 model calls). At Haiku-class rates (~$1 in / $5 out per MTok, configurable via `PRICE_IN_PER_MTOK`/`PRICE_OUT_PER_MTOK`; verify current pricing) that is ~$0.006 per message, so ~$0.30 for a typical 50-message month and a hard worst case of about $0.90 at the 150-message cap. Cloudflare Workers/D1 free tier: $0.

## Not built yet
Writing changes into real client sites (today the portal renders the demo site from D1), undo button, per-client branding, Portuguese UI strings beyond the greeting, email notification beyond the webhook.
