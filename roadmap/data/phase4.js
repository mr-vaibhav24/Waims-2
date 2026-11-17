/* Phase 4: Institutions, team books & page builder (FULL DETAIL) */
window.ROADMAP.phases.push({
  id: 'P4',
  name: 'Phase 4 · Institutions, team books & page builder',
  detail: 'full',
  goal: 'Universities, colleges and enterprises create team books, manage scholars, approve chapters and design their own profile pages.',
  exit: 'An institution can invite 50 scholars, assign chapters, review/reorder/approve them with an audit trail, submit the book to WAIMS, publish it, and show it on a custom SDUI profile page with NAAC/NIRF-ready reports.',
  tickets: [
    {
      id: 'P4-T01', title: 'Institution accounts & yearly subscriptions', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 10,
      dependsOn: ['P2-T18', 'P1-T03'], branch: 'ticket-p4-t01-institutions', skills: [],
      goal: 'Institutions (universities, colleges, enterprises) sign up, get verified, buy a yearly Academic/Enterprise plan with quotas, and have one billing owner.',
      scope: ['Institution onboarding: name, type, address, GSTIN (optional), official email domain, authorised contact', 'Verification: domain email check + WAIMS admin approval queue', 'Yearly plans with pooled quotas (books, pages, team seats, audio credits) and usage meters', 'Billing owner role; members are never billed (Comment 14)'],
      tech: ['Drizzle', 'Payment adapter (subscriptions; Razorpay fallback if GoKwik lacks recurring)', 'pg-boss renewals'],
      steps: ['Institution + membership tables', 'Onboarding + verification flow', 'Plan quotas + meters', 'Billing owner + invoices'],
      acceptance: ['Unverified institutions cannot create team books', 'Quota usage shown and enforced', 'Only the billing owner sees invoices'],
      testing: ['Unit: quota maths', 'E2E: sign up → verify → buy plan (sandbox)'],
      security: ['A01: institution scoping on every query', 'A07: admin roles need 2FA', 'GSTIN/addresses treated as personal data (DPDP)'],
      refs: ['Notes: Comments 13, 14, A2'],
      subtickets: RM_sub('P4-T01', ['Onboarding + verification', 'Plan quotas', 'Billing owner'])
    },
    {
      id: 'P4-T02', title: 'Team invites & member logins', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P4-T01'], branch: 'ticket-p4-t02-team-invites', skills: [],
      goal: 'Institution admins invite scholars or staff (one by one or by CSV) so each gets their own login inside the institution.',
      scope: ['Invite by email or CSV (name, email, department, role); preview + error report before sending', 'Expiring single-use invite links (7 days), resend/revoke', 'Member roles: member, reviewer (can comment), institution admin', 'Seat count respects plan quota', 'Member list with search, deactivate (keeps their chapters)'],
      tech: ['Better Auth invitations', 'Notification service (P1-T15)', 'CSV parser with validation (papaparse)'],
      steps: ['Invite model + tokens', 'CSV import with validation report', 'Accept-invite flow (Google sign-in or email)', 'Member management UI hooks'],
      acceptance: ['Expired/revoked links fail safely', 'CSV with errors never sends partial invites without confirmation', 'Seat limit enforced'],
      testing: ['Unit: token expiry, CSV validation', 'E2E: invite → accept → appears in team'],
      security: ['A01: invite tokens bound to institution + email', 'A07: tokens hashed at rest, single use', 'A06: invite rate limits'],
      refs: ['Notes: Comment 13.6'],
      subtickets: RM_sub('P4-T02', ['Invite links', 'Bulk CSV', 'Member management'])
    },
    {
      id: 'P4-T03', title: 'Team book: chapters as projects', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 12,
      dependsOn: ['P4-T02', 'P2-T01'], branch: 'ticket-p4-t03-team-book', skills: [],
      goal: 'An institution creates a book of N chapters and assigns each chapter (a project) to a member who writes it in the normal editor.',
      scope: ['Create team book: title, theme, template, pages, number of chapters, deadlines', 'Chapter = project linked to the book; assign/reassign to members', 'Per-chapter status: not started / writing / submitted / changes requested / approved', 'Book progress (chapters, pages, % complete) for the admin'],
      tech: ['Drizzle', 'Existing project + editor model (P2-T01/T02)'],
      steps: ['Book ↔ chapter-project relations', 'Assignment + deadlines + reminders', 'Status machine', 'Progress aggregation'],
      acceptance: ['Members see only their assigned chapters', 'Reassignment keeps history', 'Progress matches chapter states'],
      testing: ['Unit: status transitions', 'E2E: create book with 3 chapters → assign → submit'],
      security: ['A01: chapter access = assignee + institution admins only'],
      refs: ['Notes: Comment 13.6'],
      subtickets: RM_sub('P4-T03', ['Book → chapters', 'Assignment', 'Progress view'])
    },
    {
      id: 'P4-T04', title: 'Institution admin review (reorder, trim, approve, audit log)', priority: 'P0', lane: 'B', assignee: 'claude', estimateHours: 14,
      dependsOn: ['P4-T03', 'P2-T04'], branch: 'ticket-p4-t04-institution-review', skills: ['frontend-design', 'web-design-guidelines'],
      goal: 'Level-2 verification: the institution admin reviews chapters, comments, trims, reorders and approves them, with every change recorded.',
      scope: ['Review queue of submitted chapters with filters', 'Inline comments, request changes, approve', 'Admin edits (trim/cut) create snapshots + audit entries showing before/after and who', 'Drag-and-drop chapter order for the book'],
      tech: ['Next.js panel UI', 'TipTap comments', 'Yjs snapshots (P2-T04)', 'audit() (P1-T04)'],
      steps: ['Queue UI', 'Comments + decisions', 'Admin edit with history', 'Reorder UI'],
      acceptance: ['Every admin edit is visible in history and audit log', 'Authors are notified of decisions', 'Order changes reflect in the paginated preview'],
      testing: ['E2E: submit → comment → change → approve', 'History diff check'],
      security: ['A01: only institution admins/reviewers of that institution', 'A09: all decisions audited'],
      refs: ['Notes: Comment 13.7'],
      subtickets: RM_sub('P4-T04', ['Review UI', 'Reorder/trim', 'Approve + history'])
    },
    {
      id: 'P4-T05', title: 'Submit team book to WAIMS (Level 3)', priority: 'P1', lane: 'A', assignee: 'antigravity', estimateHours: 6,
      dependsOn: ['P4-T04', 'P2-T13'], branch: 'ticket-p4-t05-book-submission', skills: [],
      goal: 'When all chapters are approved, the institution submits the whole book into WAIMS editorial review and Qrate.',
      scope: ['Submit button enabled only when every chapter is approved', 'Book-level submission in the editorial workflow (P2-T13) with per-chapter Qrate', 'Status visible to the institution and on the Super Admin dashboard', 'Proofreading included in the plan price (A3)'],
      tech: ['Editorial workflow (P2-T13)', 'Qrate (P2-T15)'],
      steps: ['Readiness check', 'Book submission record', 'Status sync + notifications'],
      acceptance: ['Cannot submit with unapproved chapters', 'WAIMS decisions flow back to the institution'],
      testing: ['E2E: approve all → submit → WAIMS approve'],
      security: ['A01: only institution admins submit'],
      refs: ['Notes: Comment 13.7, A3'],
      subtickets: RM_sub('P4-T05', ['Book submission', 'Status tracking'])
    },
    {
      id: 'P4-T06', title: 'SDUI profile page builder (Puck + Liquid)', priority: 'P1', lane: 'B', assignee: 'claude', estimateHours: 18,
      dependsOn: ['P1-T10'], branch: 'ticket-p4-t06-page-builder', skills: ['frontend-design', 'taste-skill', 'ui-ux-pro-max'],
      goal: 'Institutions and authors design their public front page from a fixed starting template by adding, ordering and editing allowed blocks.',
      scope: ['Block library: hero, about, stats, featured books (auto), scholars grid (auto), events, contact, rich text, gallery', 'Builder UI (Puck, MIT) with side-panel settings, server-driven JSON schema per block', 'Guardrails: design tokens only, image limits, no custom HTML/JS', 'Draft / publish with versions and rollback'],
      tech: ['Puck editor', 'LiquidJS for server rendering', 'JSON schema validation (Zod)'],
      steps: ['Block schema + renderers', 'Builder UI', 'Publish/versioning', 'Guardrails + validation'],
      acceptance: ['Published pages render server-side and pass Lighthouse a11y ≥ 95', 'Invalid block data rejected by the server', 'Rollback restores any previous version'],
      testing: ['Unit: schema validation', 'E2E: build → publish → rollback'],
      security: ['A05: no raw HTML/JS from users; sanitised rich text', 'A01: only page owners edit'],
      refs: ['Notes: Comment 8.7, 15.3', 'https://puckeditor.com'],
      subtickets: RM_sub('P4-T06', ['Block library', 'Builder UI (Puck)', 'Publish + versioning', 'Guardrails'])
    },
    {
      id: 'P4-T07', title: 'Institution research dashboard (NAAC/NBA/NIRF exports)', priority: 'P2', lane: 'B', assignee: 'claude', estimateHours: 12,
      dependsOn: ['P4-T03', 'P3-T09'], branch: 'ticket-p4-t07-institution-dashboard', skills: ['frontend-design', 'dataviz'],
      goal: 'Institutions see their research output in one place and export reports that help with NAAC, NBA and NIRF documentation.',
      scope: ['Bento dashboard: publications, ISBN/DOI outputs, Qrate distribution, scholars active, reads/listens', 'Filters by department, year, stream', 'Exports: CSV + PDF report templates (publication list with identifiers, author, year)'],
      tech: ['Next.js', 'Charts (dataviz rules)', 'PDF generation in the worker'],
      steps: ['Aggregate endpoints', 'Dashboard', 'Report templates + export'],
      acceptance: ['Exports list every publication with ISBN/DOI', 'Numbers match the database'],
      testing: ['Seeded institution snapshot tests'],
      security: ['A01: institution-scoped data only'],
      refs: ['Notes: Batch 3 (accreditation), should-have list'],
      subtickets: RM_sub('P4-T07', ['Metrics', 'Report templates', 'Export'])
    },
    {
      id: 'P4-T08', title: 'Phase 4 QA & release v0.4', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 6,
      dependsOn: ['P4-T05', 'P4-T06', 'P4-T07'], branch: 'ticket-p4-t08-release', skills: ['coderabbit-review', 'ux-heuristics'],
      goal: 'Pilot the full institution flow with one real institution and release v0.4.',
      scope: ['Institution pilot (5–10 scholars)', 'Cross-institution isolation tests', 'Owner sign-off'],
      tech: ['Playwright', 'OWASP ZAP'],
      steps: ['Pilot', 'Isolation/IDOR tests', 'Fixes', 'Tag v0.4'],
      acceptance: ['Pilot book completes end to end', 'No cross-institution data leaks', 'Sign-off recorded'],
      testing: ['Full regression + pilot feedback'],
      security: ['A01 multi-tenant isolation'],
      refs: ['Notes: Comment 19'],
      subtickets: RM_sub('P4-T08', ['Institution pilot', 'Sign-off'])
    }
  ]
});
