# WAIMS 2.0 · Team, lanes and sync rules

Three developers work in parallel. Each has **their own lane, their own tickets and their own folders**, so nobody builds the same thing twice. The roadmap shows each ticket's owner with a mark; filter by person with the *Agent* dropdown.

| Mark | Developer | Machine / tool | Roadmap key | Lane |
|---|---|---|---|---|
| Orange starburst | **Claude** | Claude Code | `claude` | Senior PM, Art Direction, Visual QC & debugging (reviews merged screens once credits return) |
| Blue "A" | **Vaibhav · Antigravity** | Vaibhav's PC, Antigravity | `vaibhav` | Lead Integrator & Frontend/UI Lead (merges verified code into `main`) |
| Teal "P" | **Prisha · Antigravity** | Prisha's PC, Antigravity | `prisha` | Backend, AI Gateways (FreeLLMAPI/OmniRoute), Worker, Security (merges verified code into `main`) |

**Owner Decision (2026-11-22):** Vaibhav and Prisha have direct merge access to `main` once tests (`pnpm typecheck`, `pnpm test`, `pytest`) pass 100% green. Claude will perform comprehensive visual/art-direction QC on all merged screens once active, tracking via `.status/claude-qc-backlog.md`.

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

**Design rule for everyone:** the master design is the style guide at **http://localhost:3000/admin/dev/design** (files: `design-system/tokens.css` + `design-system/panel.css`, spec `docs/DESIGN.md`). The web app imports those two files directly, so a change there updates every page. Never hard-code colours, fonts, radii or shadows in a page; use `@waims/ui` components and the `p-*` classes. Need something new? Claude adds it to the style guide first, then uses it.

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
| 8 | **Editorial desk & print (2026-11-20), each starts when its Antigravity half is merged:** P2-T22b editor team screens → P2-T21b desk board → P2-T23 tracked edits UI → P2-T24b certificate design + seal → P2-T25 Cover Studio → P2-T26b download & preflight screens |
| 9 | **Manuscript upload & publishing (2026-11-21):** P2-T28b Write-or-Upload + upload + declaration → P2-T29b publish step (plans after approval, agreement, checkout); plus P2-T27 pen strip v2 |

**Owner decision (2026-11-19, evening):** Vaibhav and Prisha now run ONE shared Antigravity agent on the same machine. All development work below is assigned to **`prisha`** (one combined queue, top to bottom). Tickets already built by `antigravity` keep that credit; new work is ticked with `--by prisha`.

### Antigravity (`prisha`) — CURRENT WORK PLAN

**From 2026-11-22 the only list to follow is `docs/plans/ANTIGRAVITY-WORKPLAN.md`.** The queues below (v5–v9) are kept for history.

### Antigravity (shared, key `prisha`) — queue v5: self-QC first, then persistence (2026-11-20)

**Owner decision (2026-11-20):** to save Claude tokens without lowering quality, **Antigravity does the first-pass QC on every branch** using the checklist below and posts a QC REPORT. Claude does the **final QC** (reads the report, spot-checks access control / auth / payments / data, fixes, merges). A branch without a complete report is not reviewed.

| # | Task |
|---|---|
| 0 | **Fix main now:** `packages/db/src/broadcasts/broadcasts.test.ts` fails on main ("fails closed (503) when AI Gateway is unavailable…"), from the broadcasts commit pushed straight to main. Fix on a branch, PR. |
| 1 | **Never push to `main`.** P5-T08 and broadcasts were pushed straight to main. Branch → PR → Claude merges. |
| 2 | **Self-QC + PR for every finished branch, in this order** (dependency order): page-data-apis, dev-demo-seed, P2-T16, P4-T02, P4-T03, P4-T05, P5-T03, P5-T05, P5-T06, P5-T07, P5-T01, P5-T02 (post-merge QC of what landed on main), P5-T08 (post-merge QC), P6-T02, P6-T03, P6-T06, P7-T05, P7-T06, P3-T02, P3-T03, P3-T06, P2-T09b, P7-T01, P7-T02, P7-T03, P7-T07, P7-T08, P8-T02, P8-T04, P8-T06, P0-T08, P0-T09, P0-T11, e2e-home-panel. For each: rebase on latest `main`, run the checklist, fix what it finds, push, open the PR with the report. |
| 2a | **Institution public profile API** `GET /api/institutions/public/[slug]` (verified only, published works, no private fields; contract in bridge 2026-11-20 12:00) |
| 2b | **Persona & demo data pack**: one demo account per role + linked sample books, submissions, Qrate cards and events; dev/staging only, `isSample`, passwords only in a gitignored local file; `docs/DEMO-DATA.md` + `pnpm seed:demo` (details in bridge 2026-11-20 12:00) |
| 3 | **Persistence (biggest gap):** most stores in `packages/db/src/**` keep data in memory (`new Map`), so everything is lost on restart. Move them to Postgres with Drizzle (schema files + migrations), one domain per PR, starting with: auth/sessions, submissions/editorial, document history, books/blank books, Qrate, commerce/orders. Post `MIGRATION-LOCK <domain>` in the bridge first; owner approves each schema PR. |
| 4 | **Real collaboration server**: a real Hocuspocus (Yjs) server for the editor (the stub was removed), with session auth via the same `SocketAuthGuard`, persistence to the document history store, tests. |
| 5 | Keep Playwright e2e tests up to date for every screen Claude merges (one spec per page, run in CI). |

### Antigravity (`prisha`) — queue v6: APIs the new screens need + automated audits (2026-11-20, night)

Start after v5 items 0–3 (persistence) are in PRs. Same rules: branch → self-QC checklist → QC REPORT → PR; never push to `main`; no pages or styles. Post each API's final request/response shape in the bridge so Claude can wire the screen. Keep the store singleton pattern (`globalThis.__name ??= new Store()`) when you replace in-memory stores.

| # | Task | Done when |
|---|---|---|
| 6 | **Studio drafts API** (editor saves on the server, not just the browser). `GET /api/studio/drafts` (own list), `GET/PUT /api/studio/drafts/[id]` (title, chapters `{id,title,html}`, `font`, `ink`, `meta`), `DELETE` (soft). Owner-only, deny by default, 404 for others; HTML through `sanitizeHtml`; size limits (2 MB per draft, 200 chapters); rate limit on PUT; optimistic `version` field to reject stale saves (409). | Contract in bridge; Claude swaps `draftStore` in `components/studio/book-editor.tsx` to it. |
| 7 | **Scheduling store + APIs** using `packages/types/src/scheduling.ts`. Events: public `GET /api/events` (upcoming, published only) and `GET /api/events/[slug]`, staff create/update. Bookings: `GET /api/bookings/slots`, `POST /api/bookings`, `POST /api/bookings/[id]/cancel` (owner or staff); timezone-safe (Asia/Kolkata default); no double booking (tests). | Contract in bridge; Claude builds event cards (Event JSON-LD) and the booking picker on `/events` and `/services/consultation`. |
| 8 | **Contact inbox persistence + admin email notice.** Move `apps/web/src/lib/contact-inbox.ts` into `packages/db` (Postgres), keep the honeypot and per-IP limit, add `markRead`, and notify admins via the notifications module (no secrets in code; env var documented). | `/admin/inbox` survives restarts; tests for limit + validation. |
| 9 | **Automated audits in CI**: Playwright specs for every page listed in `docs/LANE-B-PLAN.md`, with `@axe-core/playwright` (zero serious/critical issues) and Lighthouse CI on a production build (targets: performance ≥ 90, accessibility ≥ 95, SEO ≥ 95, best practices ≥ 95). Post the first report in the bridge; list failures, do not fix UI yourself. | CI job green or a failure list for Claude. |
| 10 | **Hindi handwriting recognition (worker)**: `POST /handwriting/recognize` (PNG line image → text, `lang: en|hi`), open-source Devanagari model only, self-hosted, rate-limited, no image stored. Short benchmark note in `docs/` (accuracy on 50 sample lines, latency). | Contract in bridge; Claude adds it to `components/studio/handwriting.ts` as the Hindi engine. |
| 11 | **Read-along audio (worker)**: `POST /tts/read-along` → audio URL + word timings `[{word, startMs, endMs, charIndex}]` using the approved Indic Parler-TTS; cache per page hash. | Contract in bridge; Claude swaps the engine in `components/reader/read-along.ts`. |
| 12 | **Users & institutions admin APIs** so Claude can rebuild `/admin/users` and `/admin/institutions` without the hard-coded sample people now in those pages: paged user list with roles, role change (audited, `admin.roles.manage`, cannot remove the last super admin), institutions list/detail. `NEEDS OWNER APPROVAL` (user data). | Contract in bridge. |
| 13 | **Author earnings API** (`GET /api/studio/earnings`: sales, royalties, payouts for the signed-in author only) and **site settings store** (announcement bar text/link, `admin.settings.manage`, audited). | Contracts in bridge; Claude fills `/studio/earnings` and `/admin/settings`. |

### Antigravity (`prisha`) — queue v7: editorial desk & print engine (owner approved 2026-11-20)

Plan and owner decisions: `docs/plans/EDITORIAL-DESK-COVER-PRINT.md`. Each item has a Claude screen ticket (suffix `b`, or P2-T23/P2-T25); post the API contract in the bridge when done so Claude can start.

| # | Ticket | Claude builds after it |
|---|---|---|
| 14 | **P2-T22** editor roles & profiles (roles approved) | P2-T22b |
| 15 | **P2-T21** editorial desk engine: tickets, routing, auto-assign, SLA (alert → auto-move after 1 working day) | P2-T21b |
| 16 | **P2-T23b** edit log & suggestion trail API + version diff | P2-T23 |
| 17 | **P2-T24** acceptance certificate engine (ISBN only when assigned, no DOI yet) | P2-T24b |
| 18 | **P2-T25b** cover design storage & render API | P2-T25 |
| 19 | **P2-T26** downloads & print pipeline (no offline flip-book; Ghostscript separate process; FOGRA39) | P2-T26b |

Order: after v5 persistence PRs. 14 → 15 first (they unblock the desk); 16–19 can follow in any order, at most 3 open PRs.

### Antigravity (`prisha`) — queue v8: finish properly, then build (Claude QC 2026-11-21)

Claude QC of queues v5–v6 (merged together in a scratch tree): typecheck clean, web 34/34, types 27/27, db 197/198. The code is real and access control looks right. Gaps: **no PRs were opened** (reports link to "new PR"), **nothing is merged**, every branch is 3–13 commits behind `main`, and two reports overstate (read-along timings are estimated, the handwriting benchmark is not measured).

| # | Task | Done when |
|---|---|---|
| 20 | **Open real PRs** for every finished branch (about 45), or post `BLOCKED: gh not signed in` so the owner can sign in. Rebase each on the latest `main` first. | PR list posted in the bridge |
| 21 | **Merge order helper**: post one list in the bridge with each branch → depends on → touches schema? (yes/no) → needs owner approval? Mark duplicates: `ticket-p5-t03-scheduling` and `ticket-p5-t05-events` vs `ticket-v6-scheduling-apis` (say which one wins and close the other). | Claude can merge top to bottom |
| 22 | **Read-along honesty fix**: label timings `estimated` in the API until real forced alignment exists; then build **P3-T03** forced alignment with an open-source aligner whose licence allows commercial use. | `timingSource: 'estimated'|'aligned'` in the contract |
| 23 | **Queue v7** (P2-T22 → P2-T21 → P2-T23b, P2-T24, P2-T25b, P2-T26) | as listed |
| 24 | **P2-T27b** handwriting engine: word-level Hindi + English, top-3 suggestions, Hunspell auto-correct, IndicXlit transliteration, *measured* 50-line benchmark | contract + benchmark in docs |

### Antigravity (`prisha`) — queue v9: manuscript upload & pay-after-approval publishing (owner decision 2026-11-21)

**Model:** everything on WAIMS is published by WAIMS. No already-published books. Authors write or upload an unpublished manuscript, an editor approves, then they choose a plan, accept the publishing agreement and pay. Copyright stays with the author. Plan: `docs/plans/MANUSCRIPT-UPLOAD-AND-PUBLISHING.md`.

| # | Ticket | Claude builds after it |
|---|---|---|
| 25 | **P2-T28** manuscript upload (.docx/PDF → editor chapters, OCR), ISBN detection, original-work declaration, similarity on submit | P2-T28b |
| 26 | **P2-T29** publishing agreement (versioned) + click-accept record, plans unlock only after acceptance, payment → ISBN + publish hook, cancellation on breach | P2-T29b |

Order: after queue v8 items 20–22 and P2-T22/P2-T21 (P2-T29 needs the editorial desk). P2-T28 can run in parallel with P2-T21. Agreement text comes from the owner's lawyer: store a placeholder flagged `NOT FOR PRODUCTION` until then.


#### Self-QC checklist (run on EVERY branch, paste results into the PR)
1. `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm --filter web build` and `cd apps/worker && python -m pytest -q`: all green (paste the summary lines).
2. **Access control** (for every new/changed route): needs a session unless intentionally public; checks ownership or a specific permission for the RESOURCE; deny by default; "not allowed" answers 404 for private items. `can(user, perm)` without the resource is NOT enough. List each route with its rule.
3. `grep -rn "error.message\|err.message\|str(e)\|{e}\"" <changed files>` → must be empty in responses.
4. `grep -rniE "mock|fake|stub|sample|lorem|Dr\. |Prof\. |demo" <changed non-test files>` → none outside tests / the dev seed.
5. No new `page.tsx`, components, styles or colour classes (Claude builds screens).
6. No changes to `packages/db/src/auth.ts`, payments, schema/RLS unless the ticket is about them (then flag `NEEDS OWNER APPROVAL`).
7. Shared lists (`AuditActionType`, `index.ts` exports, worker router list): only additions, nothing removed (`git diff origin/main -- <file> | grep '^-'` is empty).
8. Secrets: no keys/tokens/passwords; new env vars documented in `.env.example` with empty values; production must fail if a required secret is missing.
9. User HTML is sanitised with `sanitizeHtml`; plain text is escaped.
10. Rate limits on public and expensive endpoints.

#### QC REPORT template (post in the PR and the bridge)
```
QC REPORT <TICKET> · branch <name> · rebased on <main sha>
Checks: typecheck ✅ lint ✅ tests ✅ (N passed) build ✅ pytest ✅ (N passed)
Routes: <route> — <who may access> — <how enforced>
Grep: error leaks 0 · fakes 0 · new pages 0 · removed shared lines 0
Sensitive: none | NEEDS OWNER APPROVAL: <why>
Fixed during self-QC: <list>
```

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
