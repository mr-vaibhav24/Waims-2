# WAIMS 2.0 — Engineering Rules & Conventions

> Mandatory standards, architecture invariants, security rules, and workflow guidelines for all developers and AI agents.

---

## 1. Lane Discipline & Separation of Concerns

1. **Lane A (Antigravity / `prisha`)**:
   - Owns APIs, database schemas, repository stores, worker pipelines, CLI scripts, tests, and documentation.
   - **Strict prohibition**: NEVER create or edit frontend pages (`page.tsx`), UI components (`components/`), or styles (`*.css`). Claude owns every screen.
2. **Lane B (Claude)**:
   - Owns all user interfaces, React components, design system tokens, responsive layouts, and visual styling.
3. **Branching & Commit Policy**:
   - **Never push directly to `main`**. Every change must originate on a dedicated branch branched from the latest `origin/main`.
   - Name branches strictly according to the task assignment: `ticket-<id>-<slug>`.
   - Rebase on `origin/main` before opening a Pull Request or pushing final updates.
   - Every commit must include the mandatory agent trailer:
     ```
     Agent: prisha
     ```

---

## 2. Core Architecture Rules

### 2.1. The Fail-Closed Principle
- If data, an AI model, a credential, or a user entitlement is missing or unverified, the system **must fail closed**:
  - Unauthenticated access: `HTTP 401 Unauthorized`.
  - Forbidden or missing entitlement: `HTTP 403 Forbidden` (or `HTTP 402 Payment Required` for paywalled chapters).
  - Unconfigured service or missing AI weight: `HTTP 503 Service Unavailable`.
- **Never default to "allowed"**. In early drafts, missing records previously allowed unpaid downloads—this is strictly forbidden.

### 2.2. Zero Invented Data
- Never commit mock answers, synthetic personas, or hardcoded users into production source code.
- Sample data is restricted entirely to the dev seed script (`scripts/seed-demo.mjs`) and must be prefixed with `DEMO ·`.
- In production mode, seed scripts and mock generators must refuse to run.

### 2.3. Singleton Store Convention
- Every store in `@waims/db` must follow the global singleton pattern to guarantee state continuity across imports:
  ```typescript
  declare global {
    var __myStore: MyStore | undefined;
  }
  export const defaultMyStore = (globalThis.__myStore ??= new MyStore());
  ```

### 2.4. Cross-Package Error Checking
- Never use `instanceof` across package boundaries (e.g. between `@waims/db`, `@waims/types`, and `apps/web`). Separate bundler passes create distinct prototype references.
- Always check string error codes:
  ```typescript
  // Recommended
  if (err.code === 'INSUFFICIENT_ENTITLEMENT' || err.message.includes('NOT_FOUND')) { ... }
  ```

### 2.5. Add-Only Shared Unions
- Shared type lists (such as `AuditActionType`, exports in `packages/db/src/index.ts`, and `packages/types/src/index.ts`) must be strictly **add-only**.
- Never remove or reorder existing union members.
- The `AuditActionType` union in `packages/db/src/audit.ts` must terminate with exactly one semicolon.

---

## 3. Security & Privacy Rules

1. **Secrets Handling**:
   - Secrets and API keys must never be hard-coded in source files.
   - Secrets must never be evaluated at module load time. Read them inside runtime handlers using `process.env` or dedicated config loaders.
   - In production environments, throw an explicit configuration error if a required secret is absent.
2. **HTML Sanitization**:
   - All user-submitted HTML (from manuscript uploads, TipTap editor output, or review notes) must pass through `sanitizeHtml` before rendering or persisting.
3. **Rate Limiting**:
   - Every mutating route (`POST`, `PUT`, `PATCH`, `DELETE`) must enforce token-bucket or sliding-window rate limiting.
4. **Generic Error Messages**:
   - API error responses returned to clients must be generic (e.g. `{"error": "Invalid request payload"}`).
   - Never leak internal stack traces, SQL query strings, or filesystem paths in client responses.
5. **DPDP Compliance**:
   - No personal data or phone numbers may be used for automated notifications without verified opt-in records.

---

## 4. Third-Party Libraries & Dependencies

1. **Open Source First**:
   - Prefer battle-tested, permissive open-source packages (MIT, Apache 2.0, BSD-3-Clause).
   - Never introduce proprietary or non-commercial (CC-BY-NC) libraries into core publishing flows.
2. **GitHub Actions Pinning**:
   - Every GitHub Action used in `.github/workflows/` must be pinned to an immutable 40-character commit SHA with a trailing version comment:
     ```yaml
     uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.2.2
     ```
3. **Model Weights**:
   - Neural network weights (e.g. IndicConformer, TrOCR, faster-whisper) must reside in `Research/_models` or be fetched via runtime caches. They must **never be committed to git**.

---

## 5. Definition of Done (DoD)

A task or ticket is considered **DONE** only when all of the following criteria are met:
1. `pnpm turbo run typecheck` completes with 0 errors across all 6 workspace packages.
2. `pnpm turbo run lint` reports 0 errors.
3. All unit and integration test suites pass (`pnpm turbo run test` and `pytest`).
4. A complete **QC REPORT** and **API contract** are posted to `.status/agents.bridge.md`.
5. The branch is rebased on `origin/main` and pushed to GitHub.
6. A real GitHub Pull Request is opened (or `BLOCKED: gh` is posted if authentication is pending).
7. Roadmap sub-tasks are ticked via `node roadmap/tick.mjs <ID> --by prisha`.

