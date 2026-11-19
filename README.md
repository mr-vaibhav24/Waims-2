# WAIMS 2.0

A modern book and article launch and publishing portal: an in-browser book editor with flip-book preview, AI-assisted editorial review, the WAIMS Qrate assessment, AI audio with read-along, broadcasts and awards. India-first, global.

> **Status:** Phase 0–2 foundations merged (monorepo, Docker dev services, CI, security baseline, schema, auth, RBAC, payments, media, AI gateway and more). See the roadmap for live progress.

> **New to the project?** Start with [docs/onboarding/START-HERE.md](docs/onboarding/START-HERE.md), then pick your task in [docs/onboarding/TASK-GUIDES.md](docs/onboarding/TASK-GUIDES.md).

## Repository layout

```
Waims-2/
├── apps/
│   ├── web/          Next.js App Router (TypeScript, Tailwind)
│   └── worker/       Python FastAPI internal service (AI gateway, Qrate, TTS, imports, similarity)
├── packages/
│   ├── config/       Shared tsconfig
│   ├── db/           Drizzle ORM schema, client and domain modules
│   ├── types/        Shared Zod schemas, types and security helpers
│   └── ui/           Shared React components
├── design-system/    Design tokens, panel UI, stroke icons, style guide
├── docs/             DESIGN, MCP, TEAM, ARCHITECTURE, THREAT-MODEL and decision records
├── roadmap/          9 phases, 105 tickets, local dev server and tick.mjs progress CLI
└── agents.bridge.md  Communication channel between developers and AI agents
```

## Team and who works on what

Three developers work in parallel without overlapping. Read **[docs/TEAM.md](docs/TEAM.md)** before starting: it lists each developer's lane, the files they own, how to sync and how to hand off.

## Quick start

Requirements: Node.js 20+ (24 recommended), pnpm 12, Python 3.12+, Docker.

```bash
git clone git@github.com:mr-vaibhav24/Waims-2.git
cd Waims-2
pnpm install
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env
pnpm db:up        # Postgres 16 + pgvector, SeaweedFS (S3) and Mailpit, bound to 127.0.0.1
pnpm dev          # web on http://localhost:3000
```

Worker:

```bash
cd apps/worker
python -m pip install -r requirements.txt
python -m uvicorn src.main:app --port 8000
```

Without a local Ollama the AI routes return HTTP 503 (they never invent output). Set `AI_MOCK=1` for labelled mock responses in offline development.

## Checks (run before every push)

```bash
pnpm typecheck
pnpm test
pnpm build
cd apps/worker && python -m pytest -q
```

`pnpm lint` is not wired yet (ESLint config is an open ticket in docs/TEAM.md).

## Dev pages (roadmap and design system)

```bash
node roadmap/server.mjs
```

- Roadmap: http://localhost:4321/admin/dev/roadmap/
- Design system: http://localhost:4321/admin/dev/design/

The server listens on `127.0.0.1` only, auto-refreshes on file changes and keeps team status in `.status/` (the `status` branch: `agents.bridge.md` + roadmap progress), synced with every computer each minute.

## Working on a ticket

1. `git switch main && git pull` — always start from the latest `main`.
2. Check your queue in [docs/TEAM.md](docs/TEAM.md), then claim the ticket in `.status/agents.bridge.md` §3 (see [agents.bridge.md](agents.bridge.md)).
3. Create the branch named on the ticket from `main`: `git switch -c ticket-p2-t13-editorial-workflow`.
4. Commit with the ticket prefix and an agent trailer, e.g. `P2-T13 feat(editorial): ...` + `Agent: antigravity`.
5. Tick finished sub-tasks with your name: `node roadmap/tick.mjs P2-T13-S1 --by prisha`.
6. Push the branch and open a pull request to `main` with the QC report from the PR template. Claude reviews; the owner merges.

## Rules

- Open-source first. A paid service needs a ticket stating why, the monthly cost and a fallback.
- OWASP Top 10:2025 baseline and the DPDP Act apply to every change.
- Treat this repository as public (it may be opened later): never commit secrets, `.env` files, keys, personal or customer data.
- Design: follow [docs/DESIGN.md](docs/DESIGN.md) (Shopify-admin base, navy/blue, Inter, stroke icons only).

## License

Proprietary. See [LICENSE](LICENSE).
