# Contributing to WAIMS 2.0

This repo is worked on by 2–3 developers, each with an AI agent (Claude Code, Google Antigravity), coordinated through [`agents.bridge.md`](agents.bridge.md) and the roadmap.

> ⚠️ **This repository is public.** Never commit secrets, API keys, tokens, passwords, `.env` files, personal data, customer data or internal business notes. Use `.env.example` with placeholder values only.

## Roles
- **Antigravity:** features, core logic, reasoning (lanes A + C). Every DONE includes a QC report.
- **Claude (architect):** all UI/UX (lane B), tickets and briefs, QC + security review of every PR, fixes, merges.
- **Owner:** product decisions; approves merges touching payments, authentication, user data or database migrations.

## Workflow (one ticket = one branch = one PR)
1. Pull `main` and read `agents.bridge.md` (newest messages at the bottom of §5).
2. **Claim** a Ready ticket in the bridge's Claims board and post a `START` message.
3. Create the branch named on the ticket from `main`: `ticket-<id>-<short-slug>`, e.g. `ticket-p1-t03-rbac`.
4. Build. Run lint, type-check, tests and build locally.
5. Tick finished sub-tasks: `node roadmap/tick.mjs P1-T03-S1 P1-T03-S2`
6. Post a `DONE` message with the QC report in the bridge; update `docs/MEMORY.md`.
7. Push the branch and open a pull request using the template. **Never push to `main`.**
8. Claude reviews; issues are fixed on the branch (`FIXED` message). After approval the PR is merged.

## Commits
[Conventional Commits](https://www.conventionalcommits.org/), prefixed with the ticket ID:
```
P1-T03 feat(auth): add role guard for admin routes
P2-T10 fix(pagination): keep Hindi words on one line
P0-T06 chore(ci): add OSV-Scanner job
```
Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `ci`, `security`.

## Pull requests
- Small and focused (one ticket). Include screenshots for UI (light + dark, 360/768/1280px).
- Fill in every section of the PR template: acceptance criteria with evidence, QC report, OWASP and design checklists.
- CI and review must pass before merge. Squash-merge into `main`.

## Design rules (summary, full spec in `docs/DESIGN.md`)
- Use existing classes and tokens only (`design-system/tokens.css`, `panel.css`). No new colours or one-off styles.
- Shopify-admin base, charcoal + navy/blue, Inter, stroke icons only, glass cards, Bento only for dashboards.
- Pink → orange highlight box at most once per screen.

## Security rules (summary, OWASP Top 10:2025)
- Check access on the server for every route and action (deny by default).
- Validate all input (Zod), sanitise rendered HTML, never build SQL by hand.
- Secrets only in environment variables / secret manager; never in code, logs or the bridge.
- Fail closed on errors; log sensitive actions to the audit log.
- Report vulnerabilities privately to the owner, never in a public issue.

## Labels
Defined in [`.github/labels.yml`](.github/labels.yml): `phase:*`, `lane:*`, `priority:*`, `type:*`, `status:blocked`, `suggestion`, `qc:needs-fix`. Create them once in **Settings → Labels** (or with the GitHub CLI once it is logged in).

## Running the dev pages
```bash
cd roadmap
npm start
```
Roadmap: http://localhost:4321/admin/dev/roadmap/ · Design system: http://localhost:4321/admin/dev/design/
