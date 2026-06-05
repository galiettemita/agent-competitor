# Launch Radar

A private, login-gated dashboard that surfaces **newly emerging autonomous personal
AI assistant companies** in near-real-time.

A Claude agent drives **Sequentum** (via its MCP server) to run web/social scraping
agents on a schedule, classifies the results against a tightly-defined ICP, dedupes
them, and stores discoveries in Postgres. A Next.js dashboard renders the live feed.

## What counts as a discovery (the ICP)

Companies building agents that are: **autonomous personal assistants** for everyday
life, **proactive & reachable over messaging** (iMessage / WhatsApp / SMS), **take
real-world actions** (book flights, order Uber Eats, place your coffee order),
**remember your preferences/schedule**, and **integrate personal data** (email,
contacts, Google Calendar). Generic chatbots, enterprise RPA, and coding agents are
excluded. The full definition lives in [`packages/shared/src/icp.ts`](packages/shared/src/icp.ts).

## Architecture

```
Next.js (web)  ──►  Postgres  ◄──  worker (node-cron, every ~20m)
  dashboard          shared            └─ Claude Agent SDK
  /api/*             Prisma                 └─ Sequentum MCP (stdio)
                                       └─ classify → dedupe → upsert
```

- **`apps/web`** — Next.js 15 dashboard (Auth.js Google sign-in + email allowlist).
- **`apps/worker`** — the polling loop: a Claude agent with the Sequentum MCP attached
  as tools (`apps/worker/src/agent.ts`), plus an HTTP trigger for the "Run now" button.
- **`packages/shared`** — Prisma schema/client, the Sequentum REST helper, dedupe, and
  the ICP definition shared by both apps.

> **Real-time** here means a short-interval polling loop, not a firehose. Coverage is
> only as good as the Sequentum agents you build (see Phase 0).

## Prerequisites

- Node ≥ 20, pnpm ≥ 10
- Postgres (local via `docker compose up -d`, or a managed provider)
- A **Sequentum Cloud** account + API key (`sk-…`)
- An **Anthropic** API key
- A **Google OAuth** client (for sign-in)

## Setup

```bash
pnpm install
cp .env.example .env          # then fill in real values
docker compose up -d          # or use a managed Postgres
pnpm db:migrate               # create tables
```

### Verify Sequentum connectivity

```bash
pnpm list-agents              # prints the agents your API key can drive
```

If this lists nothing, build your scraping agents first (Phase 0 below).

## Run it

```bash
# terminal 1 — dashboard at http://localhost:3000
pnpm dev

# terminal 2 — the polling worker (also serves the Run-now trigger on :8787)
pnpm worker

# one-shot single cycle (no cron) — handy for testing
pnpm worker:once
```

## Phase 0 — build the Sequentum source agents

The worker drives scraping agents you build in **Sequentum Cloud**, one per source:

| Source | Auth | Notes |
|---|---|---|
| Product Hunt | public | Cleanest first agent |
| Hacker News | public | Show HN + Algolia search |
| TechCrunch / VentureBeat | public | Article lists |
| X / Twitter | **your creds** | ToS/rate-limit risk |
| LinkedIn | **your creds** | High ToS/ban risk |
| Instagram | **your creds** | High ToS/ban risk |

**Credentials safety:** social logins live **only in Sequentum Cloud's credential
store** — never in this repo, `.env`, or the database. Use **dedicated/burner
accounts**; authenticated scraping violates these platforms' ToS and can get accounts
limited or banned. Treat social sources as best-effort.

Once an agent exists, open **Settings → Sync from Sequentum**, enable it, and pick its
source label. The next cycle (or "Run now") will start pulling from it.

## Deploy (Railway)

Three pieces from this one repo:

1. **Postgres** — add the Railway Postgres plugin; copy its URL to `DATABASE_URL`.
2. **web service** — start command `pnpm --filter @repo/web start` (build `pnpm build`).
3. **worker service** — start command `pnpm worker`. Set `WORKER_TRIGGER_URL` on the
   web service to the worker's internal URL (e.g. `http://worker.railway.internal:8787/trigger`).

Set every var from `.env.example` on both services. Run `pnpm db:migrate` once against
the production DB. Alternatives: Fly.io (two processes) or Vercel (web) + Render/Fly
(worker) + Neon (Postgres).

## Environment

See [`.env.example`](.env.example) for the full list. Never commit `.env`.
