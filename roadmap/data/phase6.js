/* Phase 6: Services — Raw to Fine, consultations & website development (FULL DETAIL) */
window.ROADMAP.phases.push({
  id: 'P6',
  name: 'Phase 6 · Services: Raw to Fine, consultations & website development',
  detail: 'full',
  goal: 'Sell done-for-you services through one booking flow: Raw to Fine report finishing, website development, translation, copyright help and other consultations.',
  exit: 'Customers book any consultation (first call free), order Raw to Fine with tiered pricing and delivery, track service deals in a pipeline, and receive WhatsApp updates if they opt in.',
  tickets: [
    {
      id: 'P6-T01', title: 'Unified consultation booking (type dropdown, first call free)', priority: 'P1', lane: 'B', assignee: 'claude', estimateHours: 8,
      dependsOn: ['P5-T03'], branch: 'ticket-p6-t01-consultations', skills: ['frontend-design'],
      goal: 'One booking page for every consultation: publishing help, Raw to Fine, website development, legal, accreditation and other services.',
      scope: ['Consultation type dropdown routes to the right host calendar', 'First consultation free per customer per type; later ones priced', 'Pre-call form (requirement, files optional) stored with the booking', '"Other services" page links here'],
      tech: ['Next.js', 'Scheduler (P5-T03)', 'Panel + public UI'],
      steps: ['Booking page', 'Type routing', 'Free first call rule', 'Pre-call form'],
      acceptance: ['Free first call applied once per customer per type', 'Every booking reaches the correct host'],
      testing: ['E2E: book each type'],
      security: ['A06: abuse limits on free calls (per account + email)'],
      refs: ['Notes: A4, G5, Comment 16'],
      subtickets: RM_sub('P6-T01', ['Booking form', 'Type routing', 'Free first call logic'])
    },
    {
      id: 'P6-T02', title: 'Raw to Fine service flow', priority: 'P1', lane: 'A', assignee: 'antigravity', estimateHours: 12,
      dependsOn: ['P6-T01', 'P2-T05'], branch: 'ticket-p6-t02-raw-to-fine', skills: [],
      goal: 'Customers upload a raw report (Word/PDF), WAIMS assesses its level, quotes, does the work and delivers a finished document.',
      scope: ['Upload (virus-scanned) + optional booking of the free call', 'Level assessment: beginner / mid / ready, with AI pre-assessment and consultant confirmation', 'Quote from the fixed price list per level + pages; payment after acceptance of the quote', 'Work tracking for the WAIMS team (status, notes, revisions)', 'Delivery as PDF, Word and HTML; optional handoff into publishing (book placement)'],
      tech: ['Importers (P2-T05)', 'Export pipeline (P2-T12)', 'Payment adapter', 'pg-boss'],
      steps: ['Upload + level', 'Quote + payment', 'Work tracking', 'Delivery'],
      acceptance: ['Customer always sees status and expected delivery date', 'Delivered files downloadable via signed links', 'Price matches the published list'],
      testing: ['E2E with a sample DOCX through delivery'],
      security: ['A08: uploads scanned', 'A01: customer sees only their orders', 'Customer documents kept private (DPDP)'],
      refs: ['Notes: Comment 17'],
      subtickets: RM_sub('P6-T02', ['Upload + level', 'Quote + payment', 'Work tracking', 'Delivery'])
    },
    {
      id: 'P6-T03', title: 'Deal pipeline (CRM-lite) in admin', priority: 'P2', lane: 'A', assignee: 'antigravity', estimateHours: 10,
      dependsOn: ['P6-T01'], branch: 'ticket-p6-t03-deal-pipeline', skills: [],
      goal: 'WAIMS tracks every service lead from request to delivery, especially website-development deals.',
      scope: ['Stages: request → consultation → quote → won / lost → delivery → closed', 'Quotes with line items, tax, validity; PDF quote', 'Status emails to the customer', 'Pipeline board data for the admin UI'],
      tech: ['Drizzle', 'PDF generation', 'Notification service'],
      steps: ['Deal model + stages', 'Quotes', 'Emails', 'Board API'],
      acceptance: ['Every booking creates or links a deal', 'Won deals create an order for payment'],
      testing: ['Unit: stage transitions', 'E2E: lead → won → paid'],
      security: ['A01: consultants see assigned deals only', 'A09: stage changes audited'],
      refs: ['Notes: Comment 16.3'],
      subtickets: RM_sub('P6-T03', ['Pipeline board', 'Quotes', 'Status emails'])
    },
    {
      id: 'P6-T04', title: 'Translation add-on (Hindi ↔ English)', priority: 'P2', lane: 'C', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P2-T07'], branch: 'ticket-p6-t04-translation', skills: [],
      goal: 'Turn a published work into a second-language edition (Hindi ↔ English) with AI translation and human editor review.',
      scope: ['AI translation per chapter preserving structure, citations, formulas and names', 'Editor review UI: side-by-side, accept/edit per paragraph', 'Edition linking: both language versions link to each other on the PDP; separate ISBN per edition'],
      tech: ['AI gateway', 'TipTap side-by-side view', 'Publishing pipeline'],
      steps: ['Translation job', 'Editor review', 'Edition linking'],
      acceptance: ['No translated edition publishes without editor approval', 'Structure (headings, lists, citations) preserved'],
      testing: ['Golden tests on sample chapters (hi→en, en→hi)'],
      security: ['A05: content passed as data in prompts', 'A01: editors only'],
      refs: ['Notes: should-have list (translation)'],
      subtickets: RM_sub('P6-T04', ['Translation job', 'Editor review', 'Edition linking'])
    },
    {
      id: 'P6-T05', title: 'Copyright registration add-on', priority: 'P2', lane: 'B', assignee: 'claude', estimateHours: 4,
      dependsOn: ['P2-T18'], branch: 'ticket-p6-t05-copyright', skills: ['frontend-design'],
      goal: 'Authors who keep their copyright can order help registering it, and track the request.',
      scope: ['Order from the add-on catalogue (after publishing)', 'Document checklist and status tracker (submitted → filed → registered)', 'Clear note: WAIMS assists; the copyright stays with the author'],
      tech: ['Next.js', 'Deal pipeline (P6-T03) for tracking'],
      steps: ['Order flow', 'Tracker UI'],
      acceptance: ['Status visible to the author at every step'],
      testing: ['E2E order → status updates'],
      security: ['A01: author-only documents'],
      refs: ['Notes: B8, should-have list'],
      subtickets: RM_sub('P6-T05', ['Order flow', 'Tracking'])
    },
    {
      id: 'P6-T06', title: 'WhatsApp notifications channel', priority: 'P2', lane: 'A', assignee: 'antigravity', estimateHours: 6,
      dependsOn: ['P1-T15'], branch: 'ticket-p6-t06-whatsapp', skills: [],
      goal: 'Users who opt in receive key updates on WhatsApp (bookings, approvals, launches).',
      scope: ['Provider decision ticket note (paid item: why, monthly cost, fallback = email)', 'WhatsApp channel in the notification adapter with approved templates', 'Explicit opt-in/opt-out per user; quiet hours'],
      tech: ['WhatsApp Business Cloud API (or provider)', 'Notification adapter'],
      steps: ['Provider decision', 'Channel adapter', 'Opt-in UI hooks'],
      acceptance: ['No messages without opt-in', 'Fallback to email if WhatsApp fails'],
      testing: ['Sandbox template sends'],
      security: ['A04: provider token server-side', 'DPDP consent recorded'],
      refs: ['Notes: should-have list (WhatsApp)'],
      subtickets: RM_sub('P6-T06', ['Provider decision', 'Channel adapter', 'Opt-in'])
    },
    {
      id: 'P6-T07', title: 'Phase 6 QA & release v0.6', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 4,
      dependsOn: ['P6-T02', 'P6-T03'], branch: 'ticket-p6-t07-release', skills: ['coderabbit-review'],
      goal: 'Verify all service flows and release v0.6.',
      scope: ['Regression', 'Privacy check of customer documents', 'Owner sign-off'],
      tech: ['Playwright'],
      steps: ['Run suites', 'Fix or ticket findings', 'Tag v0.6'],
      acceptance: ['Every service flow completes end to end', 'Sign-off recorded'],
      testing: ['Full regression'],
      security: ['A01 document access tests'],
      refs: ['Notes: Comment 19'],
      subtickets: RM_sub('P6-T07', ['Regression', 'Sign-off'])
    }
  ]
});
