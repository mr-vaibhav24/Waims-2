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
| Web pages & UI | `apps/web/src/app/**/page.tsx`, `layout.tsx`, `packages/ui/`, `design-system/` | – | – |
| Web API routes | – | `api/ai`, `api/auth`, `api/media`, `api/import`, `api/payments`, `api/commerce`, `api/search`, `api/editorial`, `api/qrate`, `api/placement`, `api/audio`, `api/membership` | `api/institutions`, `api/teams`, `api/events`, `api/nominations`, `api/tickets`, `api/bookings`, `api/services`, `api/deals`, `api/broadcasts`, `api/certificates`, `api/v1` (public API), `api/webhooks` |
| Domain modules (`packages/db/src/`) | – | `auth`, `media`, `importers`, `provenance`, `translation`, `commerce`, `payments`, `editorial/`, `qrate/`, `placement/`, `versions/`, `audio/`, `membership/`, `rag/` | `institutions/`, `teams/`, `events/`, `nominations/`, `ticketing/`, `certificates/`, `scheduling/`, `services/`, `deals/`, `broadcasts/`, `api-keys/`, `webhooks/` |
| Worker (`apps/worker/src/`) | – | `ai/`, `routes/ai, tts, importer, similarity, translation, grammar`, new `render/`, `audio/`, `rag/` | new `routes/broadcasts.py`, `routes/linkedin.py`, `certificates/` |
| Infra | – | `docker-compose.yml`, `.github/workflows/`, `deploy/`, `.devcontainer/` | – |
| Docs & roadmap | `docs/`, `roadmap/`, `README.md`, `.status/agents.bridge.md` §4 | own ticket docs only | own ticket docs only |

**Shared files** (everyone touches them, so keep changes small and rebase before your PR):
`packages/db/src/schema/*.ts`, `packages/db/src/index.ts`, `packages/types/src/index.ts`, `apps/worker/src/main.py` (router list), `package.json` files, `pnpm-lock.yaml`, `.env.example`.
- **Schema / migration lock:** before changing anything in `packages/db/src/schema/`, post `MIGRATION-LOCK <ticket>` in the bridge; post `MIGRATION-UNLOCK` when the PR is merged. Only one schema PR at a time.
- New tables go in a new file under `schema/` named after your module, exported from `schema/index.ts` (one line).

## 2. Ticket queues (work top to bottom) — updated 2026-11-19

**Status:** 26 backend tickets are in review (antigravity 20, prisha 6). The app has no real screens yet (localhost:3000 is still the scaffold page). The bottleneck is review + UI foundations, so:
- **Claude** clears the deadlock first (UI foundations), then works as **QA / tester / reviewer** for everything.
- **Both Antigravity agents stop starting new backend tickets** until their review queue is below 3. They prepare their branches for review, then build pages on top of Claude's foundations.
- **Golden rule:** every ticket has ONE owner. Never take a ticket from another queue. Never push to `main` (open a PR).

### Vaibhav · Claude (`claude`) — deadlock-clearing first, then QA
| # | Task | Why it is first |
|---|---|---|
| 1 | **P0-T10 Design system in code** (tokens, Tailwind theme, `packages/ui` components: button, field, select, card, table, badge, tabs, modal, toast, icons) | Every page needs it |
| 2 | **P1-T05 App shell** (public layout, header/footer, i18n en/hi, nonce CSP) | Unblocks public pages (Prisha) |
| 3 | **P1-T11 Admin/author panel shell** (sidebar, top bar, session guard, role-based nav) | Unblocks author/admin pages (Vaibhav · Antigravity) |
| 4 | **QA merge train** (see order below): review, fix, run all checks, merge | Turns "review" into "done" |
| 5 | Design review + e2e tests on every UI PR; release QA tickets (P1-T18, P2-T20, P3-T10 …) | Tester role |

QA merge order: Prisha P7-T04 (PR #10) → P4-T02 → P5-T03 → P5-T05 → P6-T03 → P6-T06; Antigravity P2-T15 (PR #11) → P2-T04 → P2-T13 → P2-T12 → P1-T12 → then the un-stacked branches one by one.

### Vaibhav · Antigravity (`antigravity`) — author & publishing side
| # | Task | Notes |
|---|---|---|
| 1 | **Make your 20 review branches reviewable**: rebase each onto the latest `main` as its OWN branch (P2-T16 … P0-T09 are currently stacked on each other: un-stack them), run all checks, open **one PR per ticket** with the QC report filled | No new backend tickets until fewer than 3 are in review |
| 2 | Fix anything Claude marks `needs-fix`, on the same branch | Highest priority when posted |
| 3 | After Claude's P1-T11 lands: **P2-T01** author dashboard → **P2-T02** editor core → **P2-T03** paper mode | Pages use `packages/ui` only |
| 4 | **P2-T11** flip-book reader → **P2-T19** publish flow → **P3-T04** read-along player → **P3-T05** audio add-ons → **P3-T08** audio badges | |
| 5 | Screens for your APIs: editorial review (P2-T13 UI), Qrate checklist UI, blank books admin, membership/paywall pages | |

### Prisha · Antigravity (`prisha`) — public storefront & community side
| # | Task | Notes |
|---|---|---|
| 1 | **Make your 6 review branches reviewable**: rebase onto latest `main`, run all checks, open **one PR per ticket** (P4-T02, P5-T03, P5-T05, P6-T03, P6-T06; P7-T04 is PR #10) | Never push to `main` directly (71e684b was pushed straight to main; next time use a PR) |
| 2 | Fix anything Claude marks `needs-fix` | |
| 3 | After Claude's P1-T05 lands: **P1-T06** home → **P1-T07** catalog (PLP + filters) → **P1-T09** book page (PDP) | Pages use `packages/ui` only |
| 4 | **P1-T10** author & institution profiles → **P1-T13** policy pages → **P1-T14** SEO/AEO → **P1-T17** privacy & consent | |
| 5 | Screens for your APIs: events, nominations, ticketing, bookings, team invites, deal pipeline | |

**Paused (no owner work until the review queue clears):** remaining Phase 4–8 backend tickets. Claude reassigns them later.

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
