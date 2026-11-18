# WAIMS 2.0 · Team, lanes and sync rules

Three developers work in parallel. Each has **their own lane, their own tickets and their own folders**, so nobody builds the same thing twice. The roadmap shows each ticket's owner with a mark; filter by person with the *Agent* dropdown.

| Mark | Developer | Machine / tool | Roadmap key | Lane |
|---|---|---|---|---|
| Orange starburst | **Vaibhav · Claude** | Vaibhav's PC, Claude Code | `claude` | UI/UX (lane B), reviews, QC, merges, docs (lane R) |
| Blue "A" | **Vaibhav · Antigravity** | Vaibhav's PC, Antigravity | `antigravity` | Platform, infrastructure and publishing core (backend + AI/render engines) |
| Teal "P" | **Prisha · Antigravity** | Prisha's PC, Antigravity (GitHub `prishajpr11-netizen`) | `prisha` | Community, institutions, events and services (backend) + public API |

The owner (Vaibhav) approves and merges pull requests into `main`.

## 1. Who owns which folders

Stay inside your own folders. If you must touch someone else's, say so in `.status/agents.bridge.md` first.

| Area | Vaibhav · Claude | Vaibhav · Antigravity | Prisha · Antigravity |
|---|---|---|---|
| Web pages & UI (all design) | `apps/web/src/app/**/page.tsx`, `layout.tsx`, `apps/web/src/components/`, `packages/ui/`, `design-system/`, `docs/DESIGN.md` | – (APIs only) | – (APIs only) |
| Web API routes | – | `api/ai`, `api/auth`, `api/media`, `api/import`, `api/payments`, `api/commerce`, `api/search`, `api/editorial`, `api/qrate`, `api/placement`, `api/audio`, `api/membership` | `api/institutions`, `api/teams`, `api/events`, `api/nominations`, `api/tickets`, `api/bookings`, `api/services`, `api/deals`, `api/broadcasts`, `api/certificates`, `api/v1` (public API), `api/webhooks` |
| Domain modules (`packages/db/src/`) | – | `auth`, `media`, `importers`, `provenance`, `translation`, `commerce`, `payments`, `editorial/`, `qrate/`, `placement/`, `versions/`, `audio/`, `membership/`, `rag/` | `institutions/`, `teams/`, `events/`, `nominations/`, `ticketing/`, `certificates/`, `scheduling/`, `services/`, `deals/`, `broadcasts/`, `api-keys/`, `webhooks/` |
| Worker (`apps/worker/src/`) | – | `ai/`, `routes/ai, tts, importer, similarity, translation, grammar`, new `render/`, `audio/`, `rag/` | new `routes/broadcasts.py`, `routes/linkedin.py`, `certificates/` |
| Infra | – | `docker-compose.yml`, `.github/workflows/`, `deploy/`, `.devcontainer/` | – |
| Docs & roadmap | `docs/`, `roadmap/`, `README.md`, `.status/agents.bridge.md` §4 | own ticket docs only | own ticket docs only |

**Shared files** (everyone touches them, so keep changes small and rebase before your PR):
`packages/db/src/schema/*.ts`, `packages/db/src/index.ts`, `packages/types/src/index.ts`, `apps/worker/src/main.py` (router list), `package.json` files, `pnpm-lock.yaml`, `.env.example`.
- **Schema / migration lock:** before changing anything in `packages/db/src/schema/`, post `MIGRATION-LOCK <ticket>` in the bridge; post `MIGRATION-UNLOCK` when the PR is merged. Only one schema PR at a time.
- New tables go in a new file under `schema/` named after your module, exported from `schema/index.ts` (one line).

## 2. Ticket queues (work top to bottom) — updated 2026-11-19 (design ownership)

**Owner decision (2026-11-19):** all UI/UX design and page-building is done by **Claude**, so the whole site looks and feels the same. The two Antigravity agents do **development only**: APIs, data, business logic, integrations, tests and QC fixes. They never build or restyle pages.

**Design rule for everyone:** the master design is the style guide at **http://localhost:4321/admin/dev/design/** (files: `design-system/tokens.css` + `design-system/panel.css`, spec `docs/DESIGN.md`). The web app imports those two files directly, so a change there updates every page. Never hard-code colours, fonts, radii or shadows in a page; use `@waims/ui` components and the `p-*` classes. Need something new? Claude adds it to the style guide first, then uses it.

### Vaibhav · Claude (`claude`) — all UI/UX design + QA
| # | Task |
|---|---|
| ✅ | P0-T10 design system in code · P1-T05 public site shell |
| 1 | **P1-T11** author/admin panel shell (dark sidebar, login guard, role menus) |
| 2 | **QA merge train**: review, fix, test and merge the 26 review branches (order in the bridge §4) |
| 3 | Public site: **P1-T06** home → **P1-T07** catalog → **P1-T09** book page → **P1-T10** profiles → **P1-T13** policy pages → **P1-T14** SEO → **P1-T17** privacy & consent |
| 4 | Author side: **P2-T01** dashboard → **P2-T02** editor → **P2-T03** paper mode → **P2-T11** flip-book → **P2-T19** publish flow |
| 5 | Audio & reading: **P3-T04** read-along player → **P3-T05** audio add-ons → **P3-T08** audio badges → **P3-T07** reviews → **P3-T09** author analytics |
| 6 | Screens for every finished API (editorial review, Qrate checklist, institutions, events, bookings, services, payments) |
| 7 | Later UI: P4-T04, P4-T06, P4-T07, P5-T04, P5-T09, P6-T01, P6-T05, P7-T09; final audits P8-T01, P8-T03 |

**Owner decision (2026-11-19, evening):** Vaibhav and Prisha now run ONE shared Antigravity agent on the same machine. All development work below is assigned to **`prisha`** (one combined queue, top to bottom). Tickets already built by `antigravity` keep that credit; new work is ticked with `--by prisha`.

### Antigravity (shared, key `prisha`) — development queue v4 (2026-11-19 night)

Work top to bottom. Development only (APIs, logic, tests, data); Claude builds every screen.

| # | Task | Why now |
|---|---|---|
| 1 | **Never push to `main` again.** Today P5-T08 went straight to main and broke the build (two audit actions missing, one deleted). Always: branch from the latest `main` → push the branch → open a PR → Claude merges. | Keeps main green for everyone |
| 2 | **Open one PR per finished branch** (each rebased on the latest `main`, un-stacked, all checks green, QC report filled): P2-T16, P3-T02, P3-T03, P3-T06, P2-T09b, P7-T01, P7-T02, P7-T03, P7-T07, P7-T08, P8-T02, P8-T04, P8-T06, P0-T08, P0-T09, P0-T11, P4-T02, P4-T03, P4-T05, P5-T03, P5-T05, P5-T06, P5-T07, P6-T03, P6-T06 | 25 finished tickets cannot be reviewed without PRs |
| 3 | **Page data APIs for Claude's next screens** (read-only, published data only, paginated, rate-limited, tested): `GET /api/catalog` (list + filters: type, stream, language, status, sort, q), `GET /api/catalog/[slug]` (book detail + chapters + authors + confirmed Qrate), `GET /api/authors/[id]`, `GET /api/admin/stats` (counts for the panel dashboard). Post each endpoint + response shape in the bridge when done. | Unblocks catalog (P1-T07), book page (P1-T09), profiles and dashboard |
| 4 | **Demo seed data** for local/staging only: 12 sample books (mix of open/launched), 6 authors, 2 institutions, clearly marked `sample`, loaded only when `NODE_ENV=development` or `WAIMS_SEED_SAMPLE_DATA=1` | Lets Claude build and you review real-looking pages |
| 5 | **P7-T05** partner webhooks → **P7-T06** MCP server (P7-T04 public API is approved and merging) | Next in the API line |
| 6 | **P5-T02** broadcast requests, Qrate gating & question generation → **P5-T01** LinkedIn post generator (APIs; use the AI gateway, fail closed) | Phase 5 completion |
| 7 | **P6-T02** Raw to Fine service flow (API) | Phase 6 completion |
| 8 | **Playwright end-to-end tests** for screens on main: home (all CTAs route), language switch, panel login guard + role menus | Tester support for Claude |

**QC lessons (fixed by Claude in almost every branch; do not repeat):**
1. Access control = ownership or a specific permission, deny by default. `can(user, perm)` without a resource is NOT an ownership check.
2. Never return `error.message` / `str(e)` to clients.
3. No fake services, sample data or placeholder content outside tests/dev seed.
4. No pages, styles or components: Claude builds screens from the style guide.
5. No auth shortcuts in the login engine (not even for tests).
6. Shared lists (audit actions, exports in index.ts): add your line, never remove others.

**Rules:** one owner per ticket; claim in `.status/agents.bridge.md` §3 before starting; branch from the latest `main`; commit trailer `Agent: <key>`; at most 3 open PRs each; post `BLOCKED` instead of switching lanes. API agents: when a page needs your API, post the endpoint + response shape in the bridge so Claude can build the screen.

## 3. Daily sync (every machine)

```bash
git switch main
git pull --ff-only            # get everyone's merged work
pnpm install                  # lockfile may have changed
git switch -c ticket-p4-t02-team-invites    # new ticket = new branch from main
# ... work, commit ...
git fetch origin
git rebase origin/main        # before opening or updating a PR
git push -u origin HEAD
```

- **Never** commit to `main` directly; never force-push `main`.
- Never stack a new ticket on top of another unmerged ticket branch. Branch from `main`; if you truly need unmerged work, say so in the bridge.
- At most **3 of your own PRs open** at once. Finish QC fixes before starting new tickets.
- First-time setup on a new machine: clone, `pnpm install`, copy the three `.env.example` files, `pnpm db:up`. Real secrets come from the owner privately, never through git or chat logs.

## 4. Definition of done (every PR)

- Branch `ticket-<id>-<slug>` from `main`; commits start with the ticket ID; trailer `Agent: <claude|antigravity|prisha>`.
- `pnpm typecheck`, `pnpm test`, `pnpm build` and `cd apps/worker && python -m pytest -q` all pass.
- The PR template's QC report and OWASP checklist are filled in.
- Sub-tasks ticked with your key: `node roadmap/tick.mjs P4-T02-S1 --by prisha` (syncs to everyone automatically through the `status` branch).
- No secrets, `.env` files, `roadmap/state/` or personal data in the diff.
- AI features fail with a clear error when a model is unavailable; they never invent results (scores, grades, reviews).
- DONE message posted in `.status/agents.bridge.md` §5 (synced automatically).
