# Start here — WAIMS 2.0 for new developers

Read this once, top to bottom (about 20 minutes). Then pick your task from [TASK-GUIDES.md](TASK-GUIDES.md).

## 1. What we are building

WAIMS is an Indian publishing portal. Authors **write or upload** an unpublished book/article (English, Hindi or both) → an **editor reviews** it (junior, then senior for books) → after approval the author **picks a plan, accepts the agreement and pays** → WAIMS **publishes** it (catalogue page, reader, certificate, downloads, print files). Copyright always stays with the author.

Main areas you will meet in the code:

| Area | Who uses it | URL |
|---|---|---|
| Public site | readers | `/`, `/books`, `/books/[slug]`, `/read/[slug]`, `/events`, `/verify/acceptance/[regNo]` |
| Author studio | authors | `/studio` (books, editor, Cover Studio, upload, submissions, certificates) |
| Admin panel | staff, editors | `/admin` (desk, review, editors, events, consultations, settings) |
| Worker | the web app (internal) | Python FastAPI on port 8000 (AI, speech, print, OCR) |

## 2. Team and lanes

- **Lane A — backend (Antigravity / developers):** APIs, stores (`packages/db`), worker (`apps/worker`), scripts, tests, docs. **Never** pages, components or CSS.
- **Lane B — UI/UX (Claude):** every screen, the design system, final QC and merges.
- **Owner:** approves anything touching auth, payments, user data or the database schema.
- Everyone talks through the **bridge** (`agents.bridge.md` on the `status` branch, checked out at `.status/`).

## 3. Set up your machine (≈ 30 min)

Requirements: Node 24, pnpm 12.9.1, Python 3.12+ (3.14 works), Git, Docker (optional for Postgres).

```powershell
git clone git@github.com:mr-vaibhav24/Waims-2.git
cd Waims-2
pnpm install
copy .env.example .env
copy apps\web\.env.example apps\web\.env.local
copy apps\worker\.env.example apps\worker\.env
pnpm dev                     # http://localhost:3000
```

Worker (only if your task needs it):

```powershell
cd apps\worker
py -3.14 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn src.main:app --port 8000
```

Things that surprise new people:
- **Dev preview:** with no login on your machine, `/studio` shows you as "Dev Preview (author)" and `/admin` as "Super Admin". Production always requires a real sign-in.
- **Data resets on restart.** Most stores are in memory until Postgres persistence (task S1) lands. After restarting `pnpm dev` your test books/tickets are gone. That is expected.
- **Port 3000 stuck?** An old dev server may still be running: `Get-NetTCPConnection -LocalPort 3000` → stop that `node.exe` only if its command line is this project's Next.js server.
- **AI routes return 503** without a local model. That is correct ("fail closed"); never fake an answer.
- **Models and big files** go in `C:\Users\<you>\Desktop\Research\_models`, never in git.

## 4. How the code is organised

```
apps/web        Next.js 15 App Router (pages = Claude; API routes + server actions glue)
apps/worker     Python FastAPI (AI, speech, OCR, print, alignment)
apps/collab     Hocuspocus real-time collaboration server
packages/db     Business logic "stores" + Drizzle schema + migrations   ← most Lane A work
packages/types  Zod schemas + shared TypeScript types + sanitiser
packages/ui     Shared React components (Claude)
design-system   tokens.css + panel.css (Claude)
roadmap         roadmap data + tick tool + status sync
docs            decisions, plans, onboarding
```

The four patterns you must know:

1. **Store singleton** (every store in `packages/db`):
   ```ts
   const g = globalThis as unknown as { __waimsThingStore?: ThingStore };
   export const defaultThingStore: ThingStore = (g.__waimsThingStore ??= new ThingStore());
   ```
   Next.js dev can load a package twice; the `globalThis` cache keeps one shared instance.
2. **Errors carry a `code`** (`throw new ThingError('NOT_FOUND', 'Not found', 404)`). Callers check `(e as { code?: string }).code`, **never** `instanceof` (two copies of the class can exist).
3. **API route shape** (`apps/web/src/app/api/.../route.ts`): rate limit → `requireUser(req)` → Zod `safeParse` → store call → generic error message. Look at `apps/web/src/app/api/studio/publish/route.ts` as the model.
4. **Validation lives in `packages/types`** (Zod). The same schema is used by the route and the store.

## 5. Your daily workflow

1. `git checkout main && git pull` and `git -C .status pull`. Read the newest bridge messages.
2. Create your branch **from main**, named exactly as in your task: `git checkout -b ticket-s3-dev-seed`.
3. Post a **START** message in the bridge (template at the bottom of `agents.bridge.md`).
4. Build in small commits. Commit messages: `feat(scope): what`, `fix(scope): what`.
5. Run **all checks** (section 7). Fix everything.
6. Rebase on main: `git fetch && git rebase origin/main`.
7. Push your branch, open a PR (or post `BLOCKED: gh` if GitHub CLI isn't signed in).
8. Post **DONE** with a **QC REPORT** and the **API contract** in the bridge.
9. Tick your sub-tasks: `node roadmap/tick.mjs P2-T30-S1 P2-T30-S2 --by prisha`.
10. Claude reviews → fixes or merges. Never push to `main` yourself.

## 6. Rules (and why)

| Rule | Why |
|---|---|
| **Fail closed**: missing data/model/secret/entitlement ⇒ refuse (403/404/503) | We found "default allowed" bugs that let paid books download free and books publish unpaid |
| **Never invent data** (no mock answers, no sample people in real screens) | Users must trust every number and word |
| **Secrets: never hard-coded, never read at import** — read at first use, throw in production if missing | A module-level throw crashed the production build; a hard-coded salt made IP hashes reversible |
| **Pin every GitHub Action to a full commit SHA** | Movable tags can be changed under us (supply chain) |
| **Sanitise user HTML** with `sanitizeHtml` from `@waims/types` | XSS |
| **Rate-limit every write route**, generic error messages | Abuse + information leaks |
| **Shared lists are add-only** (`AuditActionType`, `index.ts` exports, worker router list); `AuditActionType` ends with **one** semicolon | Merge conflicts kept leaving stray semicolons that broke the build |
| **One task per branch**; never mix unrelated work | Mixed branches can't be reviewed or approved (payments was blocked by this) |
| **Owner approval** for auth, payments, user data, schema | Business and legal risk |
| Open source first; check licences allow **commercial use** | We sell publishing; non-commercial models can't ship |

## 7. Checks before every push (same as CI)

```powershell
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint            # must be 0 errors (warnings are ok)
pnpm test
pnpm build
cd apps\worker; .venv\Scripts\python -m pytest -q
```

CI also runs Semgrep (security scan), Gitleaks (secrets) and OSV (vulnerable packages). If Semgrep flags a test payload or a proven false positive, add `// nosemgrep: <rule-id> -- <reason>` on the line above; never silence real findings.

## 8. Common mistakes we have already made

- Python heredocs that write regex: `\b` becomes a hidden backspace character. Use `\\b` or check with `grep -c $'\x08' file`.
- Apostrophes inside single-quoted JS strings in `roadmap/data/*.js` (`author's`) break the file. Use `’` or escape.
- Tests that expected sample answers broke when services correctly started returning 503/empty. Test the honest behaviour.
- Forgetting to rebase: your PR then reverts other people's fixes.

## 9. Glossary

**Desk** — editorial ticket board · **Junior/Senior review** — two review stages for books (the same person can't do both) · **SLA** — review deadline · **Tracked edits** — editor suggestions the author accepts/rejects · **Qrate** — independent quality grade · **Acceptance certificate** — verifiable certificate issued on approval · **Bridge** — `agents.bridge.md` team log · **Lane A/B** — backend / UI · **Fail closed** — refuse when unsure · **DPDP** — India's data protection law.

## 10. Where to go next

- Your tasks, step by step: [TASK-GUIDES.md](TASK-GUIDES.md)
- Machine-readable task spec: [../plans/antigravity-round6.json](../plans/antigravity-round6.json)
- Architecture: [../ARCHITECTURE.md](../ARCHITECTURE.md) · Design system: [../DESIGN.md](../DESIGN.md) · Threat model: [../THREAT-MODEL.md](../THREAT-MODEL.md)
- Voice dictation plan: [../plans/VOICE-DICTATION.md](../plans/VOICE-DICTATION.md)
