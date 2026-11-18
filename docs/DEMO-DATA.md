# WAIMS 2.0 — Dev & Staging Persona & Demo Data Pack

This document describes the shared local/staging demo dataset used by developers, Claude UI verification, Playwright E2E tests, and product demos.

> **Production Safety Guarantee:** Sample data **never** loads in production (`NODE_ENV=production` or `WAIMS_ENVIRONMENT=production` permanently disables `isSampleSeedEnabled()`, even if `WAIMS_SEED_SAMPLE_DATA=1` is set). Every seeded record carries `isSample: true` so the UI always displays a clear sample banner and SEO excludes sample items from sitemaps and search indexing.

---

## Quick Start (One Command, Idempotent)

```bash
pnpm seed:demo
```

Running `pnpm seed:demo`:
1. Verifies the environment is **not** production.
2. Generates fresh, cryptographically random passwords for all 9 `@example.test` demo personas.
3. Writes credentials **only** to the gitignored local file:
   - `apps/web/.demo-accounts.local.json` (mode `0600`, ignored by `.gitignore`)
4. Never prints passwords to stdout, git history, `.status/agents.bridge.md`, or chat logs.

Re-running `pnpm seed:demo` safely rotates local demo passwords and keeps Postgres records idempotent (`onConflictDoNothing`).

---

## Demo Personas (1 Account per RBAC Role)

All personas use fictional Indian academic names and the RFC 6761 reserved domain `@example.test`.

| Role | Name | Email | What They Can Do | Linked Sample Records Owned / Assigned |
|---|---|---|---|---|
| `reader` | Aarav Deshpande `[Sample]` | `reader@example.test` | Public catalog, free preview chapters, reader memberships, open event ticketing | Public reader (denied `/admin`) |
| `author` | Dr. Meenakshi Kulkarni `[Sample]` | `author@example.test` | Author workspace, draft books/chapters, submit for review, broadcast requests, LinkedIn share cards | Published Qrate book (`sample-book-01`, `00000000-0000-4000-8000-000000000101`), open book (`sample-book-07`), in-review book (`sample-book-13-urban-water-governance`), shortlisted award nomination |
| `institution_admin` | Prof. Harishankar Iyer `[Sample]` | `inst.admin@example.test` | Institution profile, invite faculty members, allocate pooled quotas, submit Level-3 team books | Verified institution (`sample-institute-applied-sciences`), open institutional book (`sample-book-07`) |
| `institution_member` | Dr. Niharika Sen `[Sample]` | `inst.member@example.test` | Write assigned chapters in institutional books, submit award nominations | Verified institution member, submitted award nomination (`00000000-0000-4000-8000-000000000512`) |
| `proofreader` | Sushma Chatterjee `[Sample]` | `proofreader@example.test` | Editorial review queue (`/admin/review`), anchored comments, revision requests & sign-off | Assigned submission `00000000-0000-4000-8000-000000000401` (`under_review`) |
| `qrate_assessor` | Prof. Devendra Pratap Singh `[Sample]` | `qrate.assessor@example.test` | 8-dimension Qrate rubric (`/admin/review/qrate`), confirm official grades, handle appeals | Confirmed Qrate cards (`sample-qrate-01..06`), active review submission `00000000-0000-4000-8000-000000000401` |
| `broadcast_media` | Rohan Malhotra `[Sample]` | `broadcast@example.test` | Broadcast interview pipeline, AI interview question generation & versioned editing, prep call scheduling | Broadcast pipeline operator |
| `admin` | Ananya Joshi `[Sample]` | `admin@example.test` | Books, editorial oversight, Raw to Fine orders, commerce refunds, deal pipeline | Annual Awards event (`sample-waims-annual-awards-2026`) |
| `super_admin` | Vikramaditya Rao `[Sample]` | `super.admin@example.test` | Full system access: role management (`/admin/users`), audit log, events/awards governance, webhooks, API keys, settings | Platform governance across all sample institutions & events |

---

## Linked Sample Records Summary

Every record is flagged `isSample: true`:
- **13 Sample Books (English, Hindi & Bilingual):**
  - **6 Published Books** (`published`) with **6 Assessor-Confirmed Qrate Cards** (`A+`, `A`, `B+`)
  - **6 Open Themed Books** (`accepting_chapters`) with live page capacity progress bars
  - **1 Book Under Editorial Review** (`review` — `sample-book-13-urban-water-governance`) linked to an active editorial submission
- **2 Sample Institutions** (verified `sample-institute-applied-sciences` + second sample university)
- **2 Sample Submissions** (1 `under_review` assigned to `proofreader@example.test` + `qrate.assessor@example.test`, 1 `accepted`)
- **1 Sample Annual Award Event** (`sample-waims-annual-awards-2026`) with **2 Linked Nominations** (`shortlisted` + `submitted`)

---

## Local Credentials File Format (`apps/web/.demo-accounts.local.json`)

```json
{
  "generatedAt": "2026-11-20T12:00:00.000Z",
  "warning": "LOCAL DEV/STAGING ONLY — GITIGNORED. NEVER COMMIT OR SHARE IN CHAT/BRIDGE.",
  "accounts": [
    {
      "id": "00000000-0000-4000-8000-000000000902",
      "role": "author",
      "name": "Dr. Meenakshi Kulkarni [Sample]",
      "email": "author@example.test",
      "password": "<randomly-generated-at-seed-time>",
      "isSample": true
    }
  ]
}
```
