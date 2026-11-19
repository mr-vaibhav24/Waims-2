# Antigravity (`prisha`) work plan — single source of truth

Written by Claude, 2026-11-22. **This replaces queues v5–v9 in `docs/TEAM.md`.** Work top to bottom. Every item: branch from the latest `main` → build → self-QC checklist (`docs/TEAM.md`) → **open a PR** → post the QC REPORT and the API contract in the bridge → tick sub-tasks with `--by prisha`. Never push to `main`. Never build pages, components or styles (Claude builds every screen).

## Done and waiting for Claude's final QC + merge

| Ticket | Branch | Claude then builds |
|---|---|---|
| P2-T22 editor roles & profiles | `ticket-p2-t22-editor-roles` | P2-T22b editor team screens |
| P2-T21 editorial desk engine | `ticket-p2-t21-editorial-desk` (on top of P2-T22) | P2-T21b board, workload, my queue |

## To do, in order

| # | Ticket | What to build | Done when | Unblocks (Claude) |
|---|---|---|---|---|
| 1 | Process | From now on every branch gets a real PR (if `gh` is not signed in, post `BLOCKED: gh` so the owner signs in). Rebase on `main` before the PR. | PR links in the bridge | — |
| 2 | P3-T04 fix | Read-along API: add `timingSource: 'estimated' \| 'aligned'`; today it is `estimated`. | Contract updated | Read-along label |
| 3 | Scheduling extras | Port into the v6 scheduling store (not the old branches): event categories, publish / close, booking `.ics`, and a **staff API to set host availability** (today no host has slots, so nobody can book). Close `ticket-p5-t03-scheduling` and `ticket-p5-t05-events`. | Owner can open consultation slots; tests for timezone + double booking | Admin events + availability screens |
| 3b | Grammar fallback | The in-process fallback (`GrammarService`) misses common English misspellings ("recieve", "sentense"): add Hunspell en_IN / en_US to the fallback, like the Hindi dictionary. | Test with 20 common misspellings | Better checks when the worker is offline |
| 4 | **P2-T23b** | Edit log & suggestion trail API + version diff (word level). | Contract in bridge | P2-T23 tracked edits UI |
| 5 | **P2-T28** | Manuscript upload: .docx / PDF → editor chapters (extends P2-T05), OCR for scans, ISBN detection, original-work declaration record, similarity on request-review. | Contract in bridge | P2-T28b |
| 6 | **P2-T29** | Publishing agreement (versioned; placeholder marked `NOT FOR PRODUCTION` until the owner's lawyer text), click-accept record, plans unlock only after acceptance, payment → ISBN + publish hook, cancellation on breach. | Contract in bridge | P2-T29b |
| 7 | **P2-T24** | Acceptance certificate engine: registration number, PDF + share images, email, verify page data, revoke. ISBN only when assigned; no DOI yet. | Contract in bridge | P2-T24b |
| 8 | **P2-T25b** | Cover designs storage, upload pipeline, spine / DPI maths, render job. | Contract in bridge | P2-T25 Cover Studio |
| 9 | **P2-T26** | Downloads (entitlements, digital PDF, EPUB) + print-ready PDF/X with bleed, marks, CMYK via Ghostscript (separate process, FOGRA39), preflight. No offline flip-book. | Contract in bridge | P2-T26b |
| 10 | **P3-T03** | Real forced alignment for read-along timings (open-source aligner with a licence that allows commercial use). | `timingSource: 'aligned'` | Better highlight |
| 11 | **P2-T27b** | Handwriting engine: word-level Hindi + English, top-3 suggestions, Hunspell auto-correct, IndicXlit transliteration, measured 50-line benchmark. | Benchmark in docs | P2-T27 pen strip v2 |

Items 4 and 5 may run in parallel (different files). At most 3 open PRs at a time.

## Round 2 (posted 2026-11-22) — after items 1–11

Items 1–11 above are reported DONE; Claude is QC-merging them (P2-T29 waits for the owner's approval). Work this list top to bottom, same rules.

| # | Ticket | What to build | Done when | Unblocks (Claude) |
|---|---|---|---|---|
| 0 | Process | Sign in `gh` (or ask the owner) and open real PRs for all 10 pushed branches; rebase `ticket-p2-t24-acceptance-certificate` on `main`. Fix anything Claude's QC reports first. | PR links in the bridge | Merges |
| 12 | Persistence | Postgres tables + migrations for the new stores (editorial desk, editor profiles, edit log, manuscripts, agreements/acceptances, certificates, covers, downloads). Keep the in-memory store as the fallback when `DATABASE_URL` is unset. **Schema change: post the migration plan and wait for owner approval before merging.** | Data survives a dev-server restart; reversible migrations; tests | Stable test data |
| 13 | P3-T01 / P3-T02 | Server TTS (open model first) + audiobook/summary audio pipeline. Check the old `ticket-p3-t01-tts` / `ticket-p3-t02-audio-pipeline` branches first; port, don't rebuild. | Contract in bridge | Read-along server voice, audio add-ons |
| 14 | P3-T06 | Membership & paywall: finish from `ticket-p3-t06-membership` if usable. Payments → owner approval. | Contract in bridge | Paywall screens |
| 15 | P3-T07 | Public reviews & ratings API (one review per verified reader, moderation, report abuse). | Contract in bridge | Reviews UI |
| 16 | P3-T09 | Author analytics data (reads, listens, sales, earnings by period). Aggregates only, no reader PII. | Contract in bridge | Analytics dashboard |
| 17 | P4-T01..T05 | Institutions: accounts + yearly subscription, team invites, team book chapters as projects, institution admin review, submit to WAIMS. Auth/user-data parts → owner approval. | Contracts in bridge | Phase 4 screens |

Before starting any item, check whether an old branch already has it and say so in the START message.

## Round 3 — FINAL assignment (posted 2026-11-19) · replaces the Round 2 order

The roadmap shows almost every Antigravity ticket as done. What is left is getting that work **into `main`**, then persistence, then backend support for Claude's remaining screens. Work top to bottom.

| # | Task | What to do | Done when |
|---|---|---|---|
| F0 | GitHub PRs | Sign in `gh` (or post `BLOCKED: gh` for the owner). Every branch below gets a real PR. Max 3 open at a time. | PR links in the bridge |
| F1 | Rebase the 6 current branches | `ticket-p2-t24-acceptance-certificate`, `ticket-p2-t25b-cover-api`, `ticket-p2-t26-downloads-print`, `ticket-p2-t27b-handwriting-mixed`, `ticket-p2-t29-publishing-agreement`, `ticket-v8-scheduling-extras-port`: rebase on `main`, re-run typecheck + tests, QC report. **P2-T27b:** its latest commit mixes scheduling tests, read-along routes and grammar changes that belong to other branches: remove them so the branch only holds handwriting work. | Each branch 0 behind `main`, green, PR open |
| F2 | Triage the 25 old branches | For each old branch (p0-t03, p0-t06, p0-t14, p1-t01, p1-t02, p1-t03, p1-t04, p1-t08, p1-t12, p1-t15, p1-t16, p2-t04, p2-t05, p2-t06, p2-t07, p2-t08, p2-t09, p2-t09-grammar-v2, p2-t10, p2-t12, p2-t13, p2-t14, p2-t15, p2-t17, p2-t18, p3-t01, p4-t01, p5-t03, p5-t05, p6-t04, p7-t04): compare with `main`. If everything is already on `main` → say so in the bridge and delete the branch on GitHub. If something is missing → port only that into a fresh branch from `main` + PR. `p5-t03` and `p5-t05` are replaced by `scheduling-extras-port`: delete. | One bridge table: branch → "on main, deleted" or "ported in PR #" |
| F3 | P2-T21 last sub-task | Finish the open sub-task on the editorial desk engine. | Ticked + Claude verifies |
| F4 | Postgres persistence | Tables + reversible migrations for the in-memory stores (desk, editors, edit log, manuscripts, agreements, certificates, covers, downloads, scheduling). In-memory fallback when `DATABASE_URL` is empty. **Schema change: post the plan, wait for owner approval before merge.** | Data survives a dev-server restart |
| F5 | APIs for Claude's remaining screens | For each screen ticket, confirm the API exists on `main` and post its contract, or build what is missing: P3-T05 audio add-ons · P3-T07 reviews & ratings · P3-T08 audio badges · P3-T09 author analytics · P4-T04 institution review · P4-T06 profile builder data · P4-T07 research exports · P5-T04 broadcast publishing · P5-T09 press release · P6-T01 unified booking · P6-T05 copyright add-on · P7-T09 journal & magazine types. | One contract per ticket in the bridge |
| F6 | Release support | Keep CI green; unit + integration tests for every merged store; help Claude with P8-T01 security checklist (backend items) and phase QA tickets. | CI green on `main` |

Automatic download: the owner's machine downloads every branch every 15 minutes (`scripts/sync-branches.ps1`). Just push your branch; no need to tell anyone to fetch.

## Round 4 — ALL remaining Antigravity work (posted 2026-11-19) · start now, top to bottom

Round 3 (F0–F6) status: F2 triage, F3, F5 contracts done; F4 plan waits for owner approval. Everything still open for Antigravity is below. Same rules: branch from `main`, tests, QC REPORT + contract in the bridge, PR, tick with `--by prisha`. Never build pages/components/styles.

| # | Task | What to do | Done when |
|---|---|---|---|
| R1 | **Publish → downloads (F7)** | Register every **published** book in `defaultDownloadsPrintStore` (owner, chapters, isPaid, buyers, members), keyed by the id the public book page uses. Fix the preflight CMYK wording for the failing case. | Download menu works on a published book; test |
| R2 | **Publish pipeline backend (P2-T19)** | On final approval + (when approved by owner) payment: create the public catalog entry, link the acceptance certificate, register downloads (R1), set `allowDownload` from the author's choice. | Approved test book appears in `/api/catalog` |
| R3 | **F5 clean-up** | `ScreenApisStore` uses "mock fallbacks": remove all invented data; return empty lists / 404 so screens show real empty states. Then PR `ticket-f5-screen-apis`. | Grep shows no sample data outside the dev seed |
| R4 | **Hindi handwriting model** | Claude is testing `paudelanil/trocr-devanagari-2` (MIT tentative, trained on IIIT-INDIC-HW-WORDS-Hindi). (a) Confirm the model + dataset licences allow commercial use; (b) if not, pick a commercially licensed Hindi dataset and fine-tune a TrOCR checkpoint; (c) run the 50-line benchmark and publish real numbers in `docs/HINDI-ENGLISH-HANDWRITING-BENCHMARK.md`. | Licence note + measured accuracy |
| R5 | **Worker dev setup** | `apps/worker/README.md` + `scripts/dev-worker.ps1`: venv, CPU torch, model download to `Research/_models`, env vars (`HANDWRITING_*`, `WORKER_URL`), `/health`. Model weights never in git. | Owner can start the worker with one command |
| R6 | **Read-along server voice (P3-T01)** | Make the worker TTS run locally with an open model (Hindi + English), returning audio + word timings for the reader. | Listen uses server voice when the worker is up |
| R7 | **AI assistant in dev (open source first)** | AI gateway provider for a local open model (e.g. Ollama) so the writing assistant works without paid keys; paid providers stay optional. | Assistant answers in dev with no paid key |
| R8 | **Cover images stored server-side** | Store cover image bytes (private object storage or DB) with DPI data; accept the browser-downscaled copy + original pixel size so uploads are fast (today 5 MB takes ~20 s). Serve via signed URL to the owner. | Cover image reloads without the draft copy; upload < 3 s |
| R9 | **ISBN barcode** | EAN-13 barcode generator (open-source, SVG/PNG) for the back cover when an ISBN is assigned. | Function + test; Claude places it in Cover Studio |
| R10 | **Bookings: emails + reminders** | Booking confirmation + reminder emails with the `.ics`, cancellation notice; sign-in flow tested end to end. | Test with a signed-in guest |
| R11 | **Playwright e2e for every Lane B screen** | Editors, desk (board/workload/ticket), grammar panel, tracked edits, upload, certificates + verify, events, consultations, Cover Studio, downloads & print, pen strip. Keep the CI audit (axe + Lighthouse) green. | Specs in CI, green |
| R12 | **Postgres persistence (F4)** | Implement behind `DATABASE_URL` with in-memory fallback, reversible migrations — **merge only after owner approval**. | Data survives restart |
| R13 | **P2-T29 publishing agreement** | Keep rebased on `main`; **merge only after owner approval** (payments + legal). | Ready for approval |

## Round 5 (posted 2026-11-19 evening) · start now · Claude does the final review of everything

Round 4 result: R1–R11 + P2-T29 (clean commit) merged after QC. Claude fixed 3 security issues (downloads failed open, AI route open, checkout published without verified payment). R12 was not merged (see S1).

| # | Task | What to do | Done when |
|---|---|---|---|
| S1 | **R12 redo: real persistence** | Schema must match the real records (desk ticket: 7 work types, real columns new/junior_review/…, ticketNumber, history; same for every store). Wire each store to Postgres when `DATABASE_URL` is set (in-memory fallback otherwise). Real DOWN migration (not comments). Round-trip tests: save → restart store → load equals. | Tests prove save/load per store; owner approves merge |
| S2 | **Payment flow for publishing** | Create the publishing order via `defaultPaymentEngine.createCheckout` (Razorpay/GoKwik test mode), return the checkout session to the UI, and confirm via the verified webhook route → then call checkout with that `paymentReference`. Contract in the bridge. | End-to-end test in provider test mode |
| S3 | **Dev seed for UI testing** | `pnpm dev:seed`: clearly labelled DEMO books, editors, desk tickets, submissions, certificates, events, bookings (dev only, never in production builds). | After a dev restart, every Lane B screen has data in one command |
| S4 | **Playwright expansion (R11)** | For each Lane B screen: one happy path + one access-denied test; include certificate verify (valid + revoked), payment refused without verified payment. | ≥ 2 specs per screen, CI green |
| S5 | **Pre-QC audit for Claude** | Run axe + Lighthouse on every screen at phone (375) and desktop width; post one table: screen · issue · severity. Do NOT change UI code; Claude fixes. | Table in the bridge |
| S6 | **APIs for Claude's next 10 screens** | Confirm or build + post contracts: catalog filters + search (P1-T07), book page data incl. reviews/audio badge (P1-T09/P3-T07/P3-T08), author analytics (P3-T09), audio add-ons (P3-T05), unified booking types + first call free (P6-T01), institution review (P4-T04), desk filters/search (P2-T21b). | One contract per screen |
| S7 | **R4 licence links** | Exact licence page for IIIT-INDIC-HW-WORDS-Hindi and the model's LICENSE file, or mark "to confirm". | Doc updated |
| S8 | **Phase 8 backend prep** | OWASP ASVS L2 checklist for backend items (auth, sessions, access control, input, crypto, logging) with pass/fail + fixes; load test plan for catalog, reader, checkout. | Checklist doc + fixes as PRs |

## Round 6 — FULL backlog for Antigravity (posted 2026-11-19 night) · supersedes the order of Round 5

Machine-readable spec with context files, steps, "done when", branch names and approvals: **`docs/plans/antigravity-round6.json`**. Work by `priority`. S1–S11 carry over from Round 5 (none started yet); S12–S17 are new. Claude reviews every PR before merge; tasks with `ownerApproval` wait for the owner.

| Pri | ID | Task | Owner approval |
|---|---|---|---|
| 1 | S1 | Real Postgres persistence (redo R12) | yes |
| 2 | S2 | Live payment session (provider test mode) | yes |
| 3 | S3 | `pnpm dev:seed` demo data | — |
| 4 | S4 | Playwright 2+ specs per Lane B screen | — |
| 5 | S5 | axe + Lighthouse audit table (no UI edits) | — |
| 6 | S6 | APIs for Claude's next screens (catalogue facets, reviews, analytics CSV, audio add-ons, unified booking, institution review, desk filters) | — |
| 7 | S7 | Hindi model + dataset licence links | — |
| 8 | S8 | OWASP ASVS L2 backend checklist + fixes + load-test plan | — |
| 9 | S10 | Follow API | — |
| 10 | S11 | DPDP rights engine real + IP-salt fix | yes |
| 11 | S12 | Editor schema/validation/paste/Hindi tests + projects API | — |
| 12 | S9 | Framework upgrade (one major at a time; Tailwind 4 needs Claude visual QC) | — |
| 13 | S13 | ISBN/DOI assignment API | — |
| 14 | S14 | Backends: profile builder, research dashboard, broadcasts, press release, copyright add-on, journals | — |
| 15 | S15 | QA automation: link check, structured-data validation, phase regression packs | — |
| 16 | S16 | GitHub tooling: issues import, Project views, Claude PR review | yes (tokens) |
| 17 | S17 | Documentation drafts (PRD, ARCHITECTURE, RULES, SECURITY, MEMORY, ROADMAP) | review |

### Update 2026-11-20 · voice dictation added (owner priority)
Pen/handwriting is paused. New tasks **D1** dictation bake-off (P2-T30), **D2** streaming dictation service (P2-T31), **D3** Beautify API (P2-T32) go right after S1. Plan: `docs/plans/VOICE-DICTATION.md`. New order: **S1 → D1 → D2 → D3 → S2 → S3 → S4 → S5 → S6 → S7 → S8 → S10 → S11 → S12 → S9 → S13 → S14 → S15 → S16 → S17**.

### Prompt to paste into Antigravity
```text
You are Antigravity (agent key: prisha) on WAIMS 2.0 (github.com/mr-vaibhav24/Waims-2). Lane A only: APIs, stores, workers, scripts, tests, docs — never pages, components or styles.
1. git checkout main && git pull; pull the .status worktree; read AGENTS.md, docs/TEAM.md and the newest bridge messages.
2. Open docs/plans/antigravity-round6.json. Follow "globalRules" exactly. Take tasks in "priority" order; for each: create the branch named in "branch" from main, read every file in "context", do every "steps" item, meet every "doneWhen".
3. After each task: typecheck + lint (0 errors) + tests green, post QC REPORT + API contract in agents.bridge.md, open the PR (or post "BLOCKED: gh"), tick sub-tasks with --by prisha.
4. Tasks with "ownerApproval": true — open the PR and say "NEEDS OWNER APPROVAL"; do not merge.
5. Fail closed everywhere; never invent data; pin every GitHub Action to a SHA; read secrets at first use.
Order: S1 → D1 → D2 → D3 → S2 → S3 … (see "order" in the JSON). Start with S1 now and post a START message in the bridge.
```

## Always

- Keep Playwright e2e specs current for every screen Claude merges; the CI audit job (axe + Lighthouse) must stay green.
- Keep the store singleton pattern (`globalThis.__name ??= new Store()`); check error **codes**, not `instanceof`, across package boundaries.
- Shared lists (`AuditActionType`, `index.ts` exports, worker router list): add only; one semicolon at the end of the union.
- No secrets, no sample data outside the dev seed, generic error messages, `sanitizeHtml` for user HTML.

## Waiting on the owner (do not block on these; keep them configurable)

- Publishing agreement text (lawyer) · publishing plan prices · WAIMS registration with the Indian ISBN agency.
