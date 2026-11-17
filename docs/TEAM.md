# WAIMS 2.0 · Team, lanes and sync rules

Three developers work in parallel. Each has **their own lane, their own tickets and their own folders**, so nobody builds the same thing twice. The roadmap shows each ticket's owner with a mark; filter by person with the *Agent* dropdown.

| Mark | Developer | Machine / tool | Roadmap key | Lane |
|---|---|---|---|---|
| Orange starburst | **Vaibhav · Claude** | Vaibhav's PC, Claude Code | `claude` | UI/UX (lane B), reviews, QC, merges, docs (lane R) |
| Blue "A" | **Vaibhav · Antigravity** | Vaibhav's PC, Antigravity | `antigravity` | Platform, infrastructure and publishing core (backend + AI/render engines) |
| Teal "P" | **Prisha · Antigravity** | Prisha's PC, Antigravity (GitHub `prishajpr11-netizen`) | `prisha` | Community, institutions, events and services (backend) + public API |

The owner (Vaibhav) approves and merges pull requests into `main`.

## 1. Who owns which folders

Stay inside your own folders. If you must touch someone else's, say so in `agents.bridge.md` first.

| Area | Vaibhav · Claude | Vaibhav · Antigravity | Prisha · Antigravity |
|---|---|---|---|
| Web pages & UI | `apps/web/src/app/**/page.tsx`, `layout.tsx`, `packages/ui/`, `design-system/` | – | – |
| Web API routes | – | `api/ai`, `api/auth`, `api/media`, `api/import`, `api/payments`, `api/commerce`, `api/search`, `api/editorial`, `api/qrate`, `api/placement`, `api/audio`, `api/membership` | `api/institutions`, `api/teams`, `api/events`, `api/nominations`, `api/tickets`, `api/bookings`, `api/services`, `api/deals`, `api/broadcasts`, `api/certificates`, `api/v1` (public API), `api/webhooks` |
| Domain modules (`packages/db/src/`) | – | `auth`, `media`, `importers`, `provenance`, `translation`, `commerce`, `payments`, `editorial/`, `qrate/`, `placement/`, `versions/`, `audio/`, `membership/`, `rag/` | `institutions/`, `teams/`, `events/`, `nominations/`, `ticketing/`, `certificates/`, `scheduling/`, `services/`, `deals/`, `broadcasts/`, `api-keys/`, `webhooks/` |
| Worker (`apps/worker/src/`) | – | `ai/`, `routes/ai, tts, importer, similarity, translation, grammar`, new `render/`, `audio/`, `rag/` | new `routes/broadcasts.py`, `routes/linkedin.py`, `certificates/` |
| Infra | – | `docker-compose.yml`, `.github/workflows/`, `deploy/`, `.devcontainer/` | – |
| Docs & roadmap | `docs/`, `roadmap/`, `README.md`, `agents.bridge.md` §4 | own ticket docs only | own ticket docs only |

**Shared files** (everyone touches them, so keep changes small and rebase before your PR):
`packages/db/src/schema/*.ts`, `packages/db/src/index.ts`, `packages/types/src/index.ts`, `apps/worker/src/main.py` (router list), `package.json` files, `pnpm-lock.yaml`, `.env.example`.
- **Schema / migration lock:** before changing anything in `packages/db/src/schema/`, post `MIGRATION-LOCK <ticket>` in the bridge; post `MIGRATION-UNLOCK` when the PR is merged. Only one schema PR at a time.
- New tables go in a new file under `schema/` named after your module, exported from `schema/index.ts` (one line).

## 2. Ticket queues (work top to bottom)

A ticket can start only when the tickets it depends on are **merged into `main`**. Each queue is ordered so the first items can start today.

### Vaibhav · Antigravity
1. **Fix P2-T15 Qrate v1** (bridge message 2026-11-18 13:30) and **fix P7-T04 public API** (same message)
2. **P2-T09b** Hunspell hi_IN for Hindi spelling (P2-T09 itself is merged)
3. **P0-T08** VPS provision & hardening (owner runs anything needing the Hostinger login) → **P0-T09** deploy pipeline, backups, uptime
4. **P0-T11** GitHub sync service
5. **P2-T04** Autosave & version history (backend; after Claude's P2-T02 editor) → **P2-T13** editorial workflow → **P2-T15** Qrate v1 → **P2-T16** placement → **P1-T12** blank books management
6. **P2-T10** templates & pagination engine → **P2-T12** export pipeline (PDF, EPUB, HTML)
7. **P3-T02** audio pipeline → **P3-T03** forced alignment → **P3-T06** membership & paywall
8. Phase 7 engines: **P7-T01** RAG → **P7-T02** Ask this book → **P7-T03** recommendations, **P7-T07** DOI, **P7-T08** distribution
9. Phase 8: **P8-T02** performance, **P8-T04** DPDP pass, **P8-T06** redirects

### Prisha · Antigravity
1. **P4-T02** Team invites & member logins (P4-T01 institutions is merged)
2. **P5-T03** Scheduling & bookings (self-hosted)
3. **P5-T05** Events module (API + data; Claude builds the admin pages)
4. **P5-T07** Event ticketing → **P5-T06** free nominations & jury (after P2-T15 Qrate) → **P5-T08** verifiable certificates
5. **P4-T03** Team book: chapters as projects (after Claude's P2-T01) → **P4-T05** submit team book (after P2-T13)
6. **P6-T03** Deal pipeline → **P6-T02** Raw to Fine flow (after Claude's P6-T01 booking page) → **P6-T06** WhatsApp channel
7. **P7-T05** webhooks → **P7-T06** MCP server (after P7-T04, which Vaibhav · Antigravity is finishing)
8. **P5-T01** LinkedIn post generator, **P5-T02** broadcast requests (after P2-T15)

### Vaibhav · Claude
1. QC of every pull request (security, tests, design) and merges with the owner
2. **P0-T04** docs set, **P0-T10** design system in code → **P1-T05** app shell (nonce-based CSP) → **P1-T11** admin shell
3. **P1-T06** home, **P1-T07** catalog, **P1-T09** PDP, **P1-T10** profiles, **P1-T13** policy pages, **P1-T14** SEO, **P1-T17** privacy
4. **P2-T01** author dashboard → **P2-T02** editor → **P2-T03** paper mode → **P2-T11** flip-book → **P2-T19** publish flow
5. UI for the other lanes as their APIs land: events, bookings, services, institution review, read-along player, analytics
6. Phase QA/release tickets and the final audits (P8-T01, P8-T03)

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
- Sub-tasks ticked with your key: `node roadmap/tick.mjs P4-T02-S1 --by prisha`.
- No secrets, `.env` files, `roadmap/state/` or personal data in the diff.
- AI features fail with a clear error when a model is unavailable; they never invent results (scores, grades, reviews).
- DONE message posted in `agents.bridge.md` §5.
