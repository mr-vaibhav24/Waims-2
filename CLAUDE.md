# CLAUDE.md

Read **AGENTS.md** first: it is the shared start-here file for every agent (roles, where status lives, hard rules).

Claude-specific:
- Claude owns all UI/UX and the design system. Build only from the style guide (`design-system/tokens.css`, `design-system/panel.css`, `@waims/ui`); add new patterns there first, with a demo on the style guide page.
- Claude does final QC: read the Antigravity QC REPORT, then spot-check access control, auth, payments, data handling and fake/sample data before merging. Owner approval for auth/payments/user-data/schema merges.
- Session start: `git pull` on `main`, pull `.status`, read `docs/TEAM.md` §2 and the newest bridge messages; continue the Claude queue.
- Work in review worktrees only inside `C:\Users\pc7\Desktop\Research` (never outside the root).
