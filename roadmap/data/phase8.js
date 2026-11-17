/* Phase 8: Hardening, compliance & public launch (FULL DETAIL) */
window.ROADMAP.phases.push({
  id: 'P8',
  name: 'Phase 8 · Hardening, compliance & public launch',
  detail: 'full',
  goal: 'Make WAIMS 2.0 production-ready: security, performance, accessibility and DPDP compliance audited, content seeded, old site redirected, public launch.',
  exit: 'ASVS L2 checklist passed with no open high/critical issues, performance and WCAG 2.2 AA budgets met, DPDP obligations in place, waims.co.in redirected, v1.0 live with monitoring and a rollback plan.',
  tickets: [
    {
      id: 'P8-T01', title: 'Security audit (OWASP ASVS L2 checklist + pen-test)', priority: 'P0', lane: 'R', assignee: 'claude', estimateHours: 16,
      dependsOn: ['P7-T10'], branch: 'ticket-p8-t01-security-audit', skills: ['coderabbit-review'],
      goal: 'Prove WAIMS is safe to launch: walk the OWASP ASVS level 2 checklist, run automated and manual penetration tests, fix every high/critical issue.',
      scope: ['ASVS L2 walkthrough (auth, sessions, access control, validation, crypto, errors/logging, data protection, API, files, config)', 'Automated: ZAP full scan on staging, Semgrep, dependency + image scans, secret scan of full git history (public repo)', 'Manual: IDOR across roles/institutions, paywall bypass, payment webhook forgery, prompt injection, upload attacks', 'Optional independent pen-test if budget allows (paid-item note)'],
      tech: ['OWASP ASVS 4.x', 'OWASP ZAP', 'Semgrep', 'gitleaks (history)', 'Trivy'],
      steps: ['Checklist + evidence sheet', 'Automated scans', 'Manual tests', 'Fix + re-test', 'Security report'],
      acceptance: ['No open high/critical findings', 'Evidence recorded per ASVS item', 'Git history contains no secrets'],
      testing: ['Re-run all scans after fixes'],
      security: ['All OWASP Top 10:2025 categories covered'],
      refs: ['https://owasp.org/www-project-application-security-verification-standard/', 'Notes: Comment 31'],
      subtickets: RM_sub('P8-T01', ['ASVS checklist', 'Pen-test', 'Fixes'])
    },
    {
      id: 'P8-T02', title: 'Performance & load testing', priority: 'P1', lane: 'A', assignee: 'antigravity', estimateHours: 10,
      dependsOn: ['P7-T10'], branch: 'ticket-p8-t02-performance', skills: ['react-best-practices'],
      goal: 'WAIMS stays fast at launch traffic on the chosen VPS.',
      scope: ['k6 load tests: catalog, PDP, reader, search, checkout (target: p95 < 500 ms API at expected peak)', 'Postgres tuning (indexes, pooling), caching (Next.js + HTTP), image/CDN settings', 'Core Web Vitals on key pages (LCP < 2.5 s on 4G, CLS < 0.1)', 'Capacity note: when to scale the VPS'],
      tech: ['k6', 'pg_stat_statements', 'Lighthouse CI'],
      steps: ['Load scripts', 'Tuning', 'CWV fixes', 'Capacity note'],
      acceptance: ['Targets met with headroom', 'No error spike under 2× expected load'],
      testing: ['Load runs on staging'],
      security: ['A06: rate limits still effective under load'],
      refs: ['Notes: F19, H1'],
      subtickets: RM_sub('P8-T02', ['Load tests', 'Tuning', 'CWV pass'])
    },
    {
      id: 'P8-T03', title: 'Accessibility audit (WCAG 2.2 AA)', priority: 'P1', lane: 'B', assignee: 'claude', estimateHours: 8,
      dependsOn: ['P7-T10'], branch: 'ticket-p8-t03-accessibility', skills: ['web-design-guidelines', 'ux-heuristics'],
      goal: 'Everyone, including screen-reader and keyboard users, can use WAIMS.',
      scope: ['Automated axe scans on every route', 'Manual keyboard + NVDA/VoiceOver passes on key journeys (sign up, write, publish, read, listen, pay)', 'Hindi lang attributes, reader text layer, captions/transcripts for broadcasts', 'Accessibility statement page'],
      tech: ['axe-core', 'Playwright', 'Screen readers'],
      steps: ['Automated scans', 'Manual passes', 'Fixes', 'Statement page'],
      acceptance: ['No AA violations on key journeys', 'Statement page live'],
      testing: ['axe in CI', 'Manual checklist'],
      security: ['—'],
      refs: ['https://www.w3.org/TR/WCAG22/', 'docs/DESIGN.md §12'],
      subtickets: RM_sub('P8-T03', ['Audit', 'Fixes', 'Statement page'])
    },
    {
      id: 'P8-T04', title: 'DPDP compliance pass (May 2027 obligations)', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P1-T17'], branch: 'ticket-p8-t04-dpdp', skills: [],
      goal: 'Meet India\'s DPDP Act and Rules before the main obligations apply.',
      scope: ['Gap review: notices, consent records, purpose limits, retention, children\'s data, data-principal rights (access, correction, erasure)', 'Consent-manager readiness', 'Breach response runbook (72-hour reporting) and contact', 'Retention jobs (delete/anonymise after purpose ends)'],
      tech: ['Drizzle', 'pg-boss retention jobs'],
      steps: ['Gap review', 'Fixes', 'Breach runbook', 'Retention jobs'],
      acceptance: ['Every collection point has a notice and consent record', 'Erasure requests completed end to end', 'Runbook tested in a drill'],
      testing: ['E2E rights requests', 'Retention job tests'],
      security: ['A09: breach detection alerts', 'Personal data minimised in logs'],
      refs: ['Research report: DPDP Rules timeline', 'Notes: Comment 24'],
      subtickets: RM_sub('P8-T04', ['Gap review', 'Fixes', 'Breach runbook'])
    },
    {
      id: 'P8-T05', title: 'Content seeding & launch marketing', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 12,
      dependsOn: ['P7-T10'], branch: 'ticket-p8-t05-launch-content', skills: ['frontend-design'],
      goal: 'Launch with real books, real authors and a clear story, not an empty site.',
      scope: ['Seed 10–20 pre-launched themed books with intro pages and covers', 'Invite the first authors and institutions (owner\'s network)', 'Launch plan: date, event, press release, social posts, email', 'Final copy review on the home page and pricing'],
      tech: ['Admin tools', 'Press release add-on'],
      steps: ['Seed content', 'Author outreach', 'Launch plan'],
      acceptance: ['Home page shows real launched/open books', 'Launch plan approved by the owner'],
      testing: ['Content QA walkthrough'],
      security: ['No test or personal data left in production seed'],
      refs: ['Notes: Comment 4, B9'],
      subtickets: RM_sub('P8-T05', ['Seed content', 'Author outreach', 'Launch plan'])
    },
    {
      id: 'P8-T06', title: 'Old site retirement & redirects', priority: 'P1', lane: 'A', assignee: 'antigravity', estimateHours: 4,
      dependsOn: ['P8-T05'], branch: 'ticket-p8-t06-redirects', skills: [],
      goal: 'Retire waims.co.in without losing visitors or search ranking.',
      scope: ['URL map from old pages to new pages (services → Other services, journal → journal type, etc.)', '301 redirects at the web server', 'Search Console change-of-address, sitemap submit, 404 monitoring for 30 days'],
      tech: ['Caddy/Traefik redirects', 'Google Search Console'],
      steps: ['URL map', 'Redirects', 'Monitoring'],
      acceptance: ['Top 50 old URLs redirect to relevant pages', '404 rate monitored and fixed'],
      testing: ['Crawl old URLs and check status codes'],
      security: ['No open redirects (fixed target list only)'],
      refs: ['Notes: G3, G5'],
      subtickets: RM_sub('P8-T06', ['URL map', 'Redirects', 'Monitoring'])
    },
    {
      id: 'P8-T07', title: 'Production launch v1.0', priority: 'P0', lane: 'R', assignee: 'claude', estimateHours: 6,
      dependsOn: ['P8-T01', 'P8-T02', 'P8-T03', 'P8-T04', 'P8-T06'], branch: 'ticket-p8-t07-launch', skills: ['coderabbit-review'],
      goal: 'Go live safely with monitoring and a tested rollback plan.',
      scope: ['Go-live checklist: backups verified, monitoring/alerts on, secrets rotated, DNS/HTTPS, payments live mode (owner switches keys)', 'Launch-day watch (errors, payments, performance)', 'Post-launch review after 7 days'],
      tech: ['Deployment pipeline (P0-T09)', 'Uptime Kuma', 'Logs'],
      steps: ['Go-live checklist', 'Launch', 'Post-launch review'],
      acceptance: ['v1.0 tagged and live', 'Rollback tested before launch', 'Owner sign-off'],
      testing: ['Smoke tests on production after deploy'],
      security: ['Live payment keys only entered by the owner; never in repo or agents'],
      refs: ['Notes: Comment 19'],
      subtickets: RM_sub('P8-T07', ['Go-live checklist', 'Launch', 'Post-launch review'])
    }
  ]
});
