## Ticket
Closes #<!-- issue number --> · **Ticket:** P?-T?? · **Branch:** `ticket-p?-t??-…` · **Agent:** <!-- claude-architect / antigravity / name -->

## What changed
<!-- Short summary. Screenshots for any UI change (light + dark, 360 / 768 / 1280px). -->

## Acceptance criteria
<!-- Copy each criterion from the ticket and say how it was verified. -->
- [ ] … → verified by …

## QC report (required for Antigravity / feature work)
- **Logic:** how it works, key decisions, edge cases
- **Tests:** added / updated, all passing
- **Data / migrations:** tables changed, migration reversible?
- **Known limitations:**

## Security checklist (OWASP Top 10:2025)
- [ ] A01 Access control checked on the server for every new route/action
- [ ] A04 / A08 No secrets, keys, tokens or personal data committed (this repo is **public**)
- [ ] A05 Inputs validated (Zod) and output sanitised; no raw SQL
- [ ] A06 Rate limits / business rules where relevant
- [ ] A09 Sensitive actions write to the audit log
- [ ] A10 Errors fail closed and show safe messages

## Design checklist (docs/DESIGN.md)
- [ ] Uses existing classes/tokens only (no new colours or ad-hoc styles)
- [ ] Stroke icons only; alignment via flex/grid gap
- [ ] Works in light and dark mode; keyboard + focus visible

## Housekeeping
- [ ] Sub-tasks ticked: `node roadmap/tick.mjs …`
- [ ] DONE message posted in `agents.bridge.md`
- [ ] Lint, type-check, tests and build pass locally
