# WAIMS 2.0

A modern book and article launch and publishing portal: an in-browser book editor with flip-book preview, AI-assisted editorial review, the WAIMS Qrate assessment, AI audio with read-along, broadcasts and awards.

> **Status:** Phase 0 (foundation). The application code has not been scaffolded yet. This repository currently holds the design system, the implementation roadmap and the agent workflow.

## What's here

| Path | What it is |
|---|---|
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design system spec (v0.6): Shopify-admin base, charcoal + navy/blue, Inter, components, rules |
| [`design-system/`](design-system/) | Tokens (`tokens.css`), panel UI (`panel.css`, `panel.js`), stroke icons (`icons.js`), live reload (`live.js`), style guide (`index.html`) |
| [`roadmap/`](roadmap/) | Implementation roadmap: 9 phases, 105 tickets, local dev server, `tick.mjs` progress CLI |
| [`docs/MCP.md`](docs/MCP.md) | Approved MCP servers for AI agents, pinned versions, security rules and the add-later plan |
| [`agents.bridge.md`](agents.bridge.md) | Communication channel between AI agents (Claude Code, Antigravity) and developers |

## Run the dev pages locally

Requires Node.js 20+ (no dependencies).

```bash
cd roadmap
npm start
```

- Roadmap: http://localhost:4321/admin/dev/roadmap/
- Design system: http://localhost:4321/admin/dev/design/

The server listens on `127.0.0.1` only, auto-refreshes pages when files change, and saves progress to `roadmap/state/` (ignored by git).

## Working on a ticket

1. Read [`agents.bridge.md`](agents.bridge.md) and claim the ticket there.
2. Create the branch named on the ticket from `main` (never commit to `main`).
3. Tick finished sub-tasks: `node roadmap/tick.mjs P0-T02-S1`
4. Post a DONE message (with a QC report) in `agents.bridge.md`, push the branch and open a pull request.

## Planned stack

Next.js (TypeScript) + Python workers, PostgreSQL + pgvector, Docker on a Hostinger VPS, open-source first. Details arrive in `docs/ARCHITECTURE.md` (ticket P0-T04).

## License

Proprietary. All rights reserved. No license is granted to use, copy or distribute this code.
