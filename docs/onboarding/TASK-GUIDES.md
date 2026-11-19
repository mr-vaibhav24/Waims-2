# Task guides — step by step

Read [START-HERE.md](START-HERE.md) first. Work in this order (also in [`../plans/antigravity-round6.json`](../plans/antigravity-round6.json) → `order`):

**S1 → D1 → D2 → D3 → S2 → S3 → S4 → S5 → S6 → S7 → S8 → S10 → S11 → S12 → S9 → S13 → S14 → S15 → S16 → S17**

Every task follows the same routine: branch from `main` with the exact name given → read the "Read first" files → do the steps → write the tests → run all checks → rebase → PR → bridge DONE + QC REPORT + contract → tick sub-tasks. 🔒 = needs owner approval before merge (open the PR anyway and write "NEEDS OWNER APPROVAL").

---

## S1 · Real database storage for the new features 🔒
**Branch:** `ticket-r12-postgres-persistence` · **Roadmap:** R12 · **Size:** large (3–5 days)

**Goal.** Today the editorial desk, editors, tracked edits, manuscripts, agreements, certificates, covers, downloads and scheduling live in memory and vanish on restart. Save them in Postgres when `DATABASE_URL` is set; keep memory as the fallback.

**Why the first attempt was rejected.** The tables didn't match the real records (wrong work types and stage names, ticket number and history missing), nothing was connected, tests only checked tables existed, and "rollback" was comments.

**Read first.** `packages/db/src/persistence/` (existing pattern from earlier persistence work: auth, books, commerce, editorial, history, qrate) · each store folder listed in the JSON · `packages/db/drizzle/` migrations.

**Steps.**
1. For **one** store first (editorial desk): open its record type (`ReviewTicketRecord` in `packages/types/src/editorial-desk.ts`). Write the Drizzle table with **every** field; arrays/objects (e.g. `history`) as `jsonb`; enums exactly as the type (`new | junior_review | senior_review | changes_requested | approved | rejected`; 7 work types).
2. Write a repository class (`EditorialDeskPgRepository`) with the same methods the store uses (`save`, `get`, `list…`).
3. In the store, choose the repository at first use: `process.env.DATABASE_URL ? pgRepo : memory`.
4. Migration `00NN_lane_b_persistence.sql` with an **UP** and a runnable **DOWN** (`DROP TABLE …` statements, not comments).
5. Round-trip test: create a ticket → new store instance (same DB) → load → `toEqual` the original. Run against Postgres from `pnpm db:up`.
6. Repeat for the other 8 stores, one commit each.

**Done when.** With `DATABASE_URL` set, restarting `pnpm dev` keeps desk tickets, certificates etc. Round-trip test per store. DOWN migration runs.
**Watch out.** Never change a store's public methods (the screens call them). Timestamps as ISO strings in records.

---

## D1 · Voice dictation: which engine is best? (bake-off)
**Branch:** `ticket-p2-t30-dictation-bakeoff` · **Roadmap:** P2-T30 · **Size:** 2 days

**Goal.** Measure, don't guess, which open-source speech-to-text is most accurate and fast for **Hindi, English and Hinglish** author dictation.

**Read first.** [`../plans/VOICE-DICTATION.md`](../plans/VOICE-DICTATION.md) (research + targets).

**Steps.**
1. Test set: 300 short recordings (100 Hindi, 100 English, 100 Hinglish), from people who agreed in writing; quiet and noisy rooms; Indian accents. Keep a `transcripts.csv` with the exact words. Store audio outside git (`Research/_models/dictation-testset/`).
2. Engines (install in `apps/worker/.venv`):
   - AI4Bharat **IndicConformer 600M** (MIT)
   - **Whisper large-v3-turbo** through **faster-whisper** (MIT), `compute_type="int8"` on CPU
   - **Oriserve Whisper-Hindi2Hinglish-Prime** (Apache-2.0)
   - **Nemotron 3.5 ASR** and **Trelis Tara**: first open their licence page; include only if commercial use is allowed.
3. Script `apps/worker/scripts/dictation_bakeoff.py`: for each file + engine record text, time to first word, total time, peak memory. Compute **WER** (word error rate) per language with `jiwer`.
4. Write the results table into `VOICE-DICTATION.md` section 1 (replace "to confirm" where you checked). Recommend one default per language.
5. Note any open-source speech **MCP server** worth reusing (with licence).

**Done when.** Table with WER + latency + licence link per engine; defaults chosen. Targets: WER ≤ 12% Hindi, ≤ 8% English, ≤ 15% Hinglish; first words < 1 s.

---

## D2 · Live dictation service
**Branch:** `ticket-p2-t31-dictation-service` · **Roadmap:** P2-T31 · **Size:** 4 days · needs D1

**Goal.** The editor streams microphone audio; text comes back live in the right language; spoken commands work.

**Steps.**
1. Worker WebSocket route `/dictation/stream` (FastAPI). First message: `{ "token": "<short-lived signed token>", "lang": "auto"|"hi"|"en" }`. Then binary frames of 16 kHz mono PCM16.
2. **Silero VAD** (MIT) cuts speech into utterances.
3. Per utterance: language ID (Whisper's detector + Devanagari check) → engine from D1.
4. Send events (JSON):
   ```json
   { "type": "partial", "text": "मैं घर जा", "lang": "hi" }
   { "type": "final", "text": "मैं घर जा रहा हूँ।", "lang": "hi", "start": 1.2, "end": 3.4 }
   { "type": "command", "name": "new_paragraph" }
   ```
5. Commands (English | Hindi): new paragraph | नया पैराग्राफ · full stop | पूर्ण विराम · comma | अल्पविराम · question mark | प्रश्नचिह्न · heading | शीर्षक · delete that | हटाओ · undo | वापस · stop dictation | बंद करो. Recognise them only when spoken alone (not inside sentences).
6. Audio stays in RAM; never written to disk or logs. 503 if no model. Rate-limit per user. Web app issues the short-lived token from a server action (signed-in authors only).
7. Tests: pytest with recorded WAV fixtures for each command and language; load test 20 parallel streams.

**Done when.** First words < 1 s, final < 2 s on the reference machine; contract posted.

---

## D3 · Beautify API (AI cleanup)
**Branch:** `ticket-p2-t32-beautify-api` · **Roadmap:** P2-T32 · **Size:** 2 days · needs D2

**Steps.**
1. Server action/API `beautify(text, lang)` → AI gateway → local model via Ollama (R7).
2. Prompt rules: remove fillers ("um", "मतलब", repeated words), fix punctuation/grammar, **keep the language** (Hindi stays Devanagari, Hinglish stays mixed), **never add facts or new sentences**.
3. Convert the model's output into **edit-log suggestions** (`packages/db/src/edit-log`): diff original vs cleaned at word level; one suggestion per changed span.
4. Evaluation set: 50 dictated paragraphs + expected outputs; golden-file tests check no new nouns/numbers appear.

**Done when.** Contract posted; evaluation passes; 503 when no model.

---

## S2 · Live payments (test mode) 🔒
**Branch:** `ticket-s2-publish-payment-flow` · **Size:** 2–3 days

**Read first.** `packages/db/src/payments/` · `packages/db/src/publishing-agreement/engine.ts` (`completeCheckoutAndPublish` payment gate) · `apps/web/src/app/studio/submissions/[id]/publish-actions.ts`.

**Steps.** 1) Razorpay test API (keys from env; owner provides) in the adapter `createCheckoutSession` (today it returns a placeholder URL). 2) Webhook route verifies the signature then calls `handleWebhook`. 3) Return what the UI needs to open the Razorpay checkout. 4) **Do not weaken the gate** (paid + author's own + amount ≥ total incl. GST + not reused). 5) End-to-end test in test mode.
**Done when.** Pay → webhook → publish works in test mode; unpaid still 402. Claude then removes the dev-only "Simulate payment" button.

---

## S3 · One-command demo data
**Branch:** `ticket-s3-dev-seed` · **Size:** 1 day

**Steps.** Extend `scripts/seed-demo.mjs` (`pnpm seed:demo`) to create, through the real stores: 2 junior + 1 senior editor, desk tickets in **every** column, submissions, one certificate (and one revoked), one event with categories, 3 consultation bookings, one **free** and one **paid** published book (with chapters, downloads on), all titles prefixed "DEMO ·". Refuse to run when `NODE_ENV=production` unless `--force-demo` (and never in CI deploys).
**Done when.** Fresh dev server + one command → every screen in [LANE-B-PLAN](../LANE-B-PLAN.md) shows data.

---

## S4 · Browser tests (Playwright)
**Branch:** `ticket-s4-e2e-lane-b` · **Size:** 3 days · uses S3

For **each** screen: one happy path + one "not allowed" path. List: editors · desk (board, workload drag, ticket decision) · grammar panel · tracked edits (suggest → accept → compare) · upload (choose → chapters → declaration → sent) · certificates + public verify (valid **and** revoked) · events admin · consultations · Cover Studio (template, seal, 3D, print wrap) · downloads & print (switch, preflight fail/pass) · publish step (refused before payment, published after) · public book page (Cite this, certificate badge) · public reader (`#p=` deep link, paid preview). Put specs in `apps/web/e2e/`, one file per screen.
**Done when.** CI green; ≥ 2 specs per screen.

---

## S5 · Accessibility + Lighthouse audit (report only)
**Branch:** `ticket-s5-a11y-audit` · **Size:** 1 day

Run axe (via Playwright) and Lighthouse at 375 px and 1366 px on every public and panel page. Post **one** table in the bridge: `screen | issue | WCAG ref | severity | suggested fix`. **Do not change UI code**; Claude fixes.

---

## S6 · APIs for Claude's next screens
**Branch:** `ticket-s6-screen-apis-next10` · **Size:** 3–4 days

For each, check if an API exists (`ScreenApisStore`, earlier F5 work); build what's missing; post a contract: catalogue facets + search · reviews & ratings (model, verified-reader rule, moderation queue) · author analytics series + CSV export · audio add-ons order flow · unified booking (types, routing, first call free) · institution chapter review (reorder, trim, approve, history) · desk filters + search. Tests per route; no invented data (empty lists are fine).

---

## S7 · Licence proof for the Hindi handwriting model
**Branch:** `ticket-s7-licence-links` · **Size:** 1 hour
Add exact links to the licence of `IIIT-INDIC-HW-WORDS-Hindi` and the LICENSE file of `paudelanil/trocr-devanagari-2` in `docs/HINDI-ENGLISH-HANDWRITING-BENCHMARK.md`, or write "to confirm".

## S8 · Security checklist (OWASP ASVS L2, backend)
**Branch:** `ticket-s8-asvs-backend` · **Size:** 2–3 days
Create `docs/security/ASVS-L2.md`: one row per ASVS L2 requirement in auth, sessions, access control, validation, crypto, logging, files, API → pass/fail + file reference. Fix each failure in its own small PR. Add a load-test plan (k6) for catalogue, reader, checkout.

## S10 · Follow API
**Branch:** `ticket-s10-follow-api` · **Size:** 1 day
Table already in `packages/db/src/schema/engagement.ts`. Store + routes: follow, unfollow, count, isFollowing; signed-in only; idempotent; rate-limited; tests. Claude builds the button.

## S11 · Data rights (DPDP) made real 🔒
**Branch:** `ticket-s11-dpdp-rights` · **Size:** 3 days
In `packages/db/src/dpdp`: per-user request list, staff queue with status changes, access/export built from the **real** stores (delete `UserPersonalDataMock`), correction, deletion (anonymise vs purge per retention policy, audit tombstone), notifications. **Fix:** `consent_manager.ts` IP salt from an env var read at first use (fail closed in production).

## S12 · Editor backend + projects API
**Branch:** `ticket-s12-editor-backend` · **Size:** 3 days
Server-side list of allowed editor nodes/marks (image = inline PNG only; colour = the 3 ink colours) · validate every saved draft against it · paste rules · Hindi tests (matras, conjuncts, ZWJ/ZWNJ survive save/load) · projects CRUD API for the author dashboard.

## S9 · Framework upgrade
**Branch:** `ticket-s9-framework-upgrade` · **Size:** 3–5 days
Replaces Dependabot PR #21. One major version at a time, full checks after each: Zod 4 → Vitest 5 → TypeScript 7 → Tiptap 3 → Next 16 → **Tailwind 4 last** (stop and ask Claude to visually check every screen before merge).

## S13 · ISBN / DOI assignment
**Branch:** `ticket-s13-isbn-doi-backend` · **Size:** 1–2 days
Admin API to set an ISBN (checksum-validated) and DOI on a published book → updates catalogue, downloads record, certificate and publishing order; audit event; tests. Claude adds the admin screen; the barcode then appears on covers automatically.

## S14 · Backends for later screens
**Branch:** `ticket-s14-phase-backends` · confirm or build + contracts: profile builder (publish, versioning, guardrails) · research dashboard (metrics, NAAC/NBA/NIRF exports) · broadcasts (media upload, audio summary) · press release order · copyright add-on (order, tracking) · journals (issues, calls for papers).

## S15 · QA automation
**Branch:** `ticket-s15-qa-automation` · link checker for the public site · structured-data validator for book/event pages · regression + security packs for each phase sign-off (paywall, API security, RAG evaluations). Results table in the bridge.

## S16 · GitHub tooling 🔒 (needs owner tokens)
**Branch:** `ticket-s16-github-tooling` · import roadmap tickets into GitHub Issues + Project (with `--dry-run`, idempotent) · Project fields and views · Claude PR-review workflow (API key as a repo secret set by the owner). Post the dry-run output; the owner runs the real import.

## S17 · Documentation drafts
**Branch:** `ticket-s17-docs-set` · draft `PRD.md`, refresh `ARCHITECTURE.md` (diagram + folder map), `RULES.md`, `SECURITY.md`, `MEMORY.md` (+ meeting-notes template), `ROADMAP.md` from the code and roadmap. Claude reviews; owner approves.

---

## For reference: Lane B (Claude builds these UIs)
Dictation mic UI (P2-T31b) · Beautify review (P2-T32b) · desk filters · reviews & ratings · author analytics · audio add-ons · unified booking · institution review · follow button · "Your data" (DPDP) · ISBN admin screen · accessibility fixes from S5 · remaining Phase 4–7 screens.

## QC REPORT template (paste in the bridge)
```
QC REPORT <task id> · branch <name> · rebased on <main sha>
Checks: typecheck ✅ · lint 0 errors ✅ · tests <n>/<n> ✅ · build ✅ · pytest ✅
What it does: <3 lines>
API contract: <routes / events, auth, request, response, errors>
Security: fail closed ✅ · rate limit ✅ · no secrets ✅ · sanitised ✅
Owner approval needed: yes/no
Known limits: <list>
```
