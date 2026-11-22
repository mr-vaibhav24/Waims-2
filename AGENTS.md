# AGENTS.md — start here (every AI agent and developer)

WAIMS 2.0: book & article launch and publishing portal (Next.js + FastAPI worker + Postgres). Read this first, then the files it points to. Keep it short; details live in the linked files.

## Where things are
| What | Where |
|---|---|
| Who does what, owned folders, your task queue | `docs/TEAM.md` §1–2 |
| Running minutes, claims, assignments, messages | `.status/agents.bridge.md` (the `status` branch; auto-synced by `node roadmap/server.mjs`, or `node roadmap/status-sync.mjs --once`) |
| Done / not done per ticket | Roadmap http://localhost:3000/admin/dev/roadmap (ticks in `.status/roadmap/progress/`) |
| Master design (UI) | Style guide http://localhost:3000/admin/dev/design = `design-system/tokens.css` + `panel.css`; spec `docs/DESIGN.md` |
| Ticket details (goal, scope, acceptance, prompt) | `roadmap/data/phase*.js` |

## Roles (owner decisions)
- **Claude**: Art direction, senior PM review, visual QC, and UI/UX refinement on merged screens (active once credits return).
- **Vaibhav Antigravity (key `vaibhav`)**: Lead Integrator & Frontend/UI Lead — develops remaining dashboards/pages, tests, merges verified branches into `main`, and maintains the Claude QC backlog.
- **Prisha Antigravity (key `prisha`)**: Backend, AI Gateways & Security Lead — develops worker services, FreeLLMAPI/OmniRoute integration, RAG pipelines, DPDP engine, tests, and merges verified branches into `main`.
- **Owner** approves core production releases touching live billing credentials or production database migrations.

## Hard rules
1. **Branch, verify, then merge into `main`:** Branch from the latest `main` (`ticket-<id>-<slug>`). Once all tests (`pnpm typecheck`, `pnpm test`, `pnpm build`, `pytest`) pass 100% green, developers (**Vaibhav & Prisha**) are authorized to merge their verified branches into `main` and push to GitHub. Every merged ticket touching UI/UX or previously assigned to Claude must be logged into `.status/claude-qc-backlog.md` so Claude can perform an artistic/visual QC pass when active. Never push broken or unverified code to `main`.
2. Access control: ownership or a specific permission on the resource, deny by default; private items answer 404.
3. Never return internal error text (`error.message`, `str(e)`) to clients.
4. No fake services, sample data or placeholder content outside tests / the dev seed. AI features fail closed (503), never invent results.
5. No secrets in the repo (it may become public). New env vars go in `.env.example` with empty values; production fails if a required secret is missing.
6. Pages use `@waims/ui` + `p-*` classes only; no hard-coded colours/fonts. Need something new? Add it to the style guide first (Claude).
7. Shared lists (audit actions, `index.ts` exports, worker routers): add lines, never remove others'.
8. English for all code, docs and messages. Open-source first; paid services need a cost + fallback note.

## Before you finish any task
`pnpm typecheck && pnpm lint && pnpm test && pnpm --filter web build` and `cd apps/worker && python -m pytest -q` all green; tick sub-tasks with `node roadmap/tick.mjs <ID> --by <key>`; post DONE + QC REPORT in the bridge; commit trailer `Agent: <key>`.

## New developers
Read `docs/onboarding/START-HERE.md` (setup, architecture, workflow, rules) and `docs/onboarding/TASK-GUIDES.md` (every open task step by step). The machine-readable task spec is `docs/plans/antigravity-round6.json`.
