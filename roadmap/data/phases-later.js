/* Phases 3–8: OUTLINE. Full detail (goal, scope, tech, steps, acceptance, testing) is written before each phase starts. */
(function () {
  const T = (id, title, lane, estimateHours, dependsOn, summary, subs, priority = 'P1') =>
    ({ id, title, lane, estimateHours, dependsOn, summary, priority, subtickets: RM_sub(id, subs) });

  window.ROADMAP.phases.push(
    {
      id: 'P3', name: 'Phase 3 · Reading experience, AI audio, membership & reviews', detail: 'outline',
      goal: 'Readers can read, listen (read-along), review and subscribe; authors get audio add-ons.',
      exit: 'Free and paid books work with WAIMS membership; AI audio + read-along live in Hindi and English; reviews and live counters on every PDP.',
      tickets: [
        T('P3-T01', 'TTS bake-off: open models vs low-cost APIs (Hindi + English)', 'C', 10, ['P2-T07'], 'Blind listening test: AI4Bharat Indic Parler-TTS (open) vs Sarvam Bulbul vs ElevenLabs vs Azure Neural. Decide default engine under the open-source-first rule; record cost per 50k-word book.', ['Prepare Hindi/English test passages', 'Generate samples per engine', 'Blind listening panel', 'Decision + cost note'], 'P0'),
        T('P3-T02', 'Audio generation pipeline (full audiobook + summary)', 'C', 20, ['P3-T01', 'P2-T19'], 'Chunk text, generate audio via the chosen engine on the worker (GPU rented only while generating if open model), stitch chapters, page-turn sounds/interjections as separate clips, 2 generations/day cap, spoken AI disclosure at start (IT Rules 2026).', ['Chunking + job queue', 'Engine adapter', 'Stitching + effects', 'Rate cap', 'AI disclosure clip', 'Storage + CDN']),
        T('P3-T03', 'Forced alignment for read-along timings', 'C', 10, ['P3-T02'], 'WhisperX / aeneas to align audio with text, producing word/sentence timings independent of the TTS vendor.', ['Alignment job', 'Timing format', 'Accuracy check']),
        T('P3-T04', 'Read-along player in the flip-book', 'B', 14, ['P3-T03', 'P2-T11'], 'Lyrics-style highlighting synced to audio, auto page-turn with sound, speed 0.5–2x in the player, narrator choice (male/female), language switch.', ['Player UI', 'Highlight sync', 'Auto page-turn', 'Speed/narrator/language controls']),
        T('P3-T05', 'Audio add-ons in author dashboard', 'B', 8, ['P3-T02', 'P2-T18'], 'Order audiobook / audio summary, choose language, narrator, speed; status + verification checkpoint.', ['Order flow', 'Options UI', 'Status + checkpoint']),
        T('P3-T06', 'Membership & paywall (free vs paid books)', 'A', 14, ['P2-T18', 'P2-T19'], 'WAIMS membership subscription; paid books show first/most engaging chapter as preview; members unlock full read/listen + watermarked PDF download.', ['Membership plans', 'Paywall + preview chapter', 'Watermarked PDF downloads', 'Access checks']),
        T('P3-T07', 'Public reviews & ratings', 'B', 12, ['P1-T09', 'P1-T02'], 'Signed-in reviews with stars, Verified-reader badge, author replies, helpful votes, report button, AI spam pre-filter + moderation queue, AggregateRating SEO. Separate from Qrate.', ['Review model + API', 'Review UI', 'Verified reader logic', 'Moderation queue', 'SEO markup']),
        T('P3-T08', 'Audio panel & availability badges', 'B', 6, ['P3-T02'], 'Dedicated audio listing and format icons (book / audio / summary) across catalog cards.', ['Audio listing page', 'Badges on cards']),
        T('P3-T09', 'Author analytics dashboard', 'B', 10, ['P1-T16'], 'Reads, listen time, completion, sources, trends per publication; live counters.', ['Data endpoints', 'Charts + Bento layout', 'Export CSV']),
        T('P3-T10', 'Phase 3 QA & release v0.3', 'R', 6, ['P3-T04', 'P3-T06', 'P3-T07', 'P3-T09'], 'Regression, audio quality checks, paywall security tests, owner sign-off.', ['Regression', 'Security tests on paywall', 'Sign-off'])
      ]
    },
    {
      id: 'P4', name: 'Phase 4 · Institutions, team books & page builder', detail: 'outline',
      goal: 'Universities, colleges and enterprises create team books, manage scholars and design their own profile pages.',
      exit: 'An institution can invite 50 scholars, assign chapters, approve and reorder them, submit to WAIMS, and publish, with a custom SDUI profile page.',
      tickets: [
        T('P4-T01', 'Institution accounts & yearly subscriptions', 'A', 10, ['P2-T18', 'P1-T03'], 'Institution onboarding, verification, Academic/Enterprise plans with quotas.', ['Onboarding + verification', 'Plan quotas', 'Billing owner'], 'P0'),
        T('P4-T02', 'Team invites & member logins', 'A', 8, ['P4-T01'], 'Expiring invite links, bulk CSV invites, member roles; members are never billed.', ['Invite links', 'Bulk CSV', 'Member management']),
        T('P4-T03', 'Team book: chapters as projects', 'A', 12, ['P4-T02', 'P2-T01'], 'Create book → N chapter projects → assign to members; progress per chapter.', ['Book → chapters', 'Assignment', 'Progress view']),
        T('P4-T04', 'Institution admin review (reorder, trim, approve, audit log)', 'B', 14, ['P4-T03', 'P2-T04'], 'Level-2 verification with full edit history of admin changes.', ['Review UI', 'Reorder/trim', 'Approve + history']),
        T('P4-T05', 'Submit team book to WAIMS (Level 3)', 'A', 6, ['P4-T04', 'P2-T13'], 'Whole-book submission into the editorial workflow; status on Super Admin portal.', ['Book submission', 'Status tracking']),
        T('P4-T06', 'SDUI profile page builder (Puck + Liquid)', 'B', 18, ['P1-T10'], 'Institutions/authors design their front page from a fixed starting template with allowed blocks.', ['Block library', 'Builder UI (Puck)', 'Publish + versioning', 'Guardrails']),
        T('P4-T07', 'Institution research dashboard (NAAC/NBA/NIRF exports)', 'B', 12, ['P4-T03', 'P3-T09'], 'Publications, ISBN/DOI outputs, Qrate scores, scholars\' work; exportable reports.', ['Metrics', 'Report templates', 'Export']),
        T('P4-T08', 'Phase 4 QA & release v0.4', 'R', 6, ['P4-T05', 'P4-T06', 'P4-T07'], 'Pilot with one real institution; sign-off.', ['Institution pilot', 'Sign-off'])
      ]
    },
    {
      id: 'P5', name: 'Phase 5 · Promotion: LinkedIn, broadcasts, events & awards', detail: 'outline',
      goal: 'Help authors get visibility and recognition with credible, free nominations.',
      exit: 'Authors share generated LinkedIn posts; broadcasts can be requested and scheduled; the yearly award event runs with free nominations, a named jury, tickets and verifiable certificates.',
      tickets: [
        T('P5-T01', 'LinkedIn post generator + 1-click share', 'C', 8, ['P2-T19', 'P2-T07'], 'Generate post text + image card; author edits and shares with LinkedIn share URL.', ['Post generation', 'Share card image', 'Share flow']),
        T('P5-T02', 'Broadcast requests, Qrate gating & question generation', 'C', 12, ['P2-T15'], 'Request broadcast (enabled by Qrate), auto-generate interview questions from the work.', ['Eligibility', 'Request flow', 'Question generation']),
        T('P5-T03', 'Scheduling & bookings (self-hosted Cal.com or own)', 'A', 10, ['P1-T15'], 'Meeting slots, Google Calendar + Meet links, reminders; reused by consultations.', ['Scheduler', 'Calendar/Meet integration', 'Reminders']),
        T('P5-T04', 'Broadcast publishing (portal + YouTube) & audio interview summary', 'B', 10, ['P5-T02', 'P3-T02'], 'Media team uploads video; portal page; audio version and summary.', ['Media upload', 'Broadcast page', 'Audio summary']),
        T('P5-T05', 'Events module (Super Admin)', 'A', 12, ['P1-T11'], 'Create events, categories, venues, live-stream links.', ['Event CRUD', 'Categories', 'Event pages']),
        T('P5-T06', 'Free nominations with Qrate filters & named jury', 'A', 12, ['P5-T05', 'P2-T15'], 'Find nominees by Qrate/parameters, approve, send nomination email; jury management; published criteria and counts.', ['Nominee search', 'Jury management', 'Nomination emails', 'Transparency page']),
        T('P5-T07', 'Event ticketing (open to anyone)', 'A', 10, ['P5-T05', 'P2-T17'], 'Paid tickets for nominees, guests and sponsors; QR tickets; check-in.', ['Ticket types', 'Checkout', 'QR check-in']),
        T('P5-T08', 'Verifiable certificates (Open Badges 3.0) & QR verify page', 'C', 12, ['P5-T06', 'P2-T15'], 'Signed certificates for awards (Fellow of WAIMS, Lifetime Achievement, Award of Excellence) and Qrate cards; public verification page; "not an academic degree" wording.', ['Credential issuing', 'Verify page', 'Certificate design']),
        T('P5-T09', 'Press release add-on', 'B', 6, ['P2-T18'], 'Order a press release for a launch or award; publish to a newsroom page.', ['Order flow', 'Newsroom page']),
        T('P5-T10', 'Phase 5 QA & release v0.5', 'R', 6, ['P5-T07', 'P5-T08', 'P5-T04'], 'Regression + sign-off.', ['Regression', 'Sign-off'])
      ]
    },
    {
      id: 'P6', name: 'Phase 6 · Services: Raw to Fine, consultations & website development', detail: 'outline',
      goal: 'Done-for-you services sold through one booking flow.',
      exit: 'Customers can book any consultation (first call free), order Raw to Fine with tiered pricing, and website-development deals move through a pipeline.',
      tickets: [
        T('P6-T01', 'Unified consultation booking (type dropdown, first call free)', 'B', 8, ['P5-T03'], 'Publishing, Raw to Fine, website dev, legal, accreditation, other services.', ['Booking form', 'Type routing', 'Free first call logic']),
        T('P6-T02', 'Raw to Fine service flow', 'A', 12, ['P6-T01', 'P2-T05'], 'Upload Word/PDF, raw-level assessment (beginner/mid/ready), quote, payment, delivery as PDF/Word/HTML.', ['Upload + level', 'Quote + payment', 'Work tracking', 'Delivery']),
        T('P6-T03', 'Deal pipeline (CRM-lite) in admin', 'A', 10, ['P6-T01'], 'Request → consultation → quote → won/lost → delivery for services and website development.', ['Pipeline board', 'Quotes', 'Status emails']),
        T('P6-T04', 'Translation add-on (Hindi ↔ English)', 'C', 8, ['P2-T07'], 'AI draft + human editor review; delivered as a new language edition.', ['Translation job', 'Editor review', 'Edition linking']),
        T('P6-T05', 'Copyright registration add-on', 'B', 4, ['P2-T18'], 'Order and track copyright registration support after publishing.', ['Order flow', 'Tracking']),
        T('P6-T06', 'WhatsApp notifications channel', 'A', 6, ['P1-T15'], 'Add WhatsApp to the notification adapter (provider TBD; paid-item ticket required).', ['Provider decision', 'Channel adapter', 'Opt-in']),
        T('P6-T07', 'Phase 6 QA & release v0.6', 'R', 4, ['P6-T02', 'P6-T03'], 'Regression + sign-off.', ['Regression', 'Sign-off'])
      ]
    },
    {
      id: 'P7', name: 'Phase 7 · AI assistant, recommendations, open API, MCP & distribution', detail: 'outline',
      goal: 'Make WAIMS smart and connected: RAG voice/chat help, recommendations, public API/webhooks, MCP server, DOIs and distribution.',
      exit: 'Users can ask by voice/text about any book or author; recommendations live; partners use the API; DOIs registered; AI audio distributed to Google Play/Spotify/Kobo.',
      tickets: [
        T('P7-T01', 'RAG index (BGE-M3 + pgvector, hybrid search, citations)', 'C', 14, ['P2-T19', 'P1-T08'], 'Contextual chunks of published works; hybrid keyword + vector with reciprocal rank fusion; per-title AI opt-in respected.', ['Chunking + embeddings', 'Hybrid retrieval', 'Opt-in filter', 'Eval set'], 'P0'),
        T('P7-T02', '"Ask this book" & voice/chat help centre', 'C', 18, ['P7-T01', 'P3-T02'], 'Chat + voice (Whisper STT, TTS reply) in Hindi/English; answers with citations, plays audio summaries, redirects to pages; FAQ + handoff to booking/human.', ['Chat UI', 'Voice in/out', 'Answer + citations', 'Handoff']),
        T('P7-T03', 'Recommendations ("more like this", co-author, for you)', 'C', 12, ['P7-T01', 'P1-T16'], 'Content-based first, hybrid later; editorial picks; A/B tests. No LLM retraining on user data.', ['Content-based recs', 'Signals pipeline', 'A/B framework']),
        T('P7-T04', 'Public REST API (OpenAPI) + API keys', 'A', 12, ['P1-T03'], 'Documented API for catalog, authors, Qrate cards; keys hashed; rate limits.', ['OpenAPI spec', 'Key management', 'Docs page']),
        T('P7-T05', 'Webhooks for partners', 'A', 8, ['P7-T04'], 'Events: published, Qrate issued, nomination, payment; signed deliveries with retries.', ['Event catalogue', 'Signed delivery + retries', 'Partner UI']),
        T('P7-T06', 'MCP server', 'A', 8, ['P7-T04'], 'Expose search/books/authors/Qrate to AI assistants via the TypeScript MCP SDK.', ['Tools design', 'Server', 'Auth + limits']),
        T('P7-T07', 'Crossref DOI registration & Google Scholar checks', 'A', 8, ['P2-T19'], 'Automate DOI deposit; verify Scholar indexing requirements.', ['Crossref membership (paid-item ticket)', 'Deposit automation', 'Scholar check']),
        T('P7-T08', 'Distribution: print-on-demand, stores, audio platforms', 'A', 14, ['P2-T12', 'P3-T02'], 'Print partners, Amazon/Flipkart/Google Books, AI audio to Google Play/Spotify/Kobo; Audible only for human narration.', ['Print partner integration', 'Ebook stores', 'Audio distribution']),
        T('P7-T09', 'Journal & magazine content types', 'B', 10, ['P1-T09'], 'ISSN journal issues and ENDEAVOR-style magazine as catalog types.', ['Issue model', 'Pages', 'Calls for papers']),
        T('P7-T10', 'Phase 7 QA & release v0.7', 'R', 6, ['P7-T02', 'P7-T06', 'P7-T08'], 'RAG evals, API security tests, sign-off.', ['RAG evals', 'API security tests', 'Sign-off'])
      ]
    },
    {
      id: 'P8', name: 'Phase 8 · Hardening, compliance & public launch', detail: 'outline',
      goal: 'Make WAIMS 2.0 production-ready and launch publicly.',
      exit: 'Security, performance and accessibility audits passed; DPDP obligations met; old site redirected; public launch done.',
      tickets: [
        T('P8-T01', 'Security audit (OWASP ASVS level 2 checklist + pen-test)', 'R', 16, ['P7-T10'], 'Full ASVS walkthrough, external/independent pen-test if budget allows, fix all high/critical.', ['ASVS checklist', 'Pen-test', 'Fixes'], 'P0'),
        T('P8-T02', 'Performance & load testing', 'A', 10, ['P7-T10'], 'k6 load tests, DB tuning, caching/CDN, Core Web Vitals.', ['Load tests', 'Tuning', 'CWV pass']),
        T('P8-T03', 'Accessibility audit (WCAG 2.2 AA)', 'B', 8, ['P7-T10'], 'Full audit and fixes; accessibility statement page.', ['Audit', 'Fixes', 'Statement page']),
        T('P8-T04', 'DPDP compliance pass (May 2027 obligations)', 'A', 8, ['P1-T17'], 'Notices, consent manager readiness, breach process, retention policy.', ['Gap review', 'Fixes', 'Breach runbook']),
        T('P8-T05', 'Content seeding & launch marketing', 'R', 12, ['P7-T10'], 'Seed books, invite first authors, launch event plan, press release.', ['Seed content', 'Author outreach', 'Launch plan']),
        T('P8-T06', 'Old site retirement & redirects', 'A', 4, ['P8-T05'], 'Redirect waims.co.in to WAIMS 2.0 (map key URLs).', ['URL map', 'Redirects', 'Monitoring']),
        T('P8-T07', 'Production launch v1.0', 'R', 6, ['P8-T01', 'P8-T02', 'P8-T03', 'P8-T04', 'P8-T06'], 'Go-live checklist, monitoring, rollback plan, owner sign-off.', ['Go-live checklist', 'Launch', 'Post-launch review'], 'P0')
      ]
    }
  );
})();
