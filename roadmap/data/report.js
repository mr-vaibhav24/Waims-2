/* WAIMS 2.0 project report (MOM + status). Shown under "Project report" on the roadmap page. */
Object.assign(window.ROADMAP.meta, {
  reportHTML: `
  <h2 style="margin-top:0;color:var(--navy-900)">Project report · updated 2026-11-20</h2>
  <p class="p-muted">Written by Claude (UI/UX, QC, merges, docs). Live progress bars come from the ticked sub-tasks; this page explains what happened and what comes next.</p>


  <h4>Update · 2026-11-20</h4>
  <ul>
    <li><b>New UI (Claude):</b> sign in, register, password help and 2-step pages redesigned (brand panel, glass card, show/hide password, live password rules) · pricing rebuilt (3 author plans, 2 institution plans, bento add-ons, cart: plan + add-ons, “Choose plan” scrolls to add-ons) · checkout rebuilt (style-guide fields, recommended add-ons you can tick, live GST) · all 18 browser-default dropdowns replaced by the style-guide dropdown.</li>
    <li><b>Honesty fixes:</b> checkout no longer shows “Paid” or a made-up invoice before payment · no false “GoKwik &amp; PayPal” claim · password help no longer claims an email was sent · register offers only Reader/Author · prices marked indicative until the owner approves them.</li>
    <li><b>Merged after QC:</b> P6-T01 unified booking (removed an open lookup that exposed anyone’s booking history) · S3 demo data (fixed a production-lock bypass) · S10 follows (rate limits) · S12 editor backend · S5 accessibility report · S7 licence links · S8 security checklist (to spot-check). S13 already on main.</li>
    <li><b>Rejected or held in QC (un-ticked on the roadmap):</b> P4-T04 institution review, P3-T07 reviews, P3-T08 audio library (invented people/data, open APIs) · P3-T05 audio add-ons (missing audio, unapproved prices) · P2-T30 dictation bake-off (nothing measured yet; only the licence check counts).</li>
    <li><b>Security items sent to Prisha:</b> notifications API lets anyone read others’ notifications (high) · payment API trusts the amount from the browser (medium). Both need owner approval.</li>
    <li><b>Next:</b> Claude: notifications + admin review pages restyle, remaining backend QC (D2, D3, S4, S6, S14). Owner: approve S1/S2/S11, plan prices, Razorpay test keys.</li>
  </ul>

  <h4>Update · 2026-11-19 evening</h4>
  <ul>
    <li><b>Claude built (Lane B):</b> acceptance certificate (P2-T24b) with public verify page · Events admin + Consultation availability · Cover Studio (P2-T25) · Downloads &amp; print (P2-T26b) · Pen strip v2 (P2-T27) · tracked edits (P2-T23) · manuscript upload (P2-T28b) · UX fixes (alignment, solid menus, less transparent glass).</li>
    <li><b>Antigravity round 4 merged after QC:</b> R1 published-book downloads · R2 publish pipeline · R3 no made-up data · R4 honest Hindi report (0/5 measured) · R5 worker setup · R6 server voice · R7 local AI assistant · R8 cover storage · R9 ISBN barcode · R10 booking emails · R11 first e2e tests. Tests: types 34 · db 415 · web 89.</li>
    <li><b>Security fixed in QC:</b> paid books downloadable for free (now fails closed) · AI writing route open to anyone (now sign-in + rate limit).</li>
    <li><b>Waiting on the owner:</b> R12 Postgres persistence · R13 payments + agreement (branch must be cleaned first) · lawyer agreement text · plan prices · ISBN registration.</li>
    <li><b>Deferred:</b> Hindi handwriting → text (no usable open model yet; Hindi kept as the writer's ink) · full testing pass.</li>
  </ul>

  <h4>Update · 2026-11-19 night</h4>
  <ul>
    <li><b>GitHub:</b> everything on <code>main</code>; branches 75 → 4 (main, status, R12 redo, framework-upgrade PR #21); CI + Semgrep green after fixes (lint config, lazy secret, pinned actions, container hardening, updated worker tests).</li>
    <li><b>Claude built:</b> publish step (P2-T29b) · paid book goes live (catalogue + certificate badge + reader) · public reader with paid preview · cover seal + barcode + cover in flip-book · Cite this + Book JSON-LD · Scholar tags + llms.txt · reader deep links.</li>
    <li><b>Antigravity Round 6:</b> 17 tasks assigned (docs/plans/antigravity-round6.json): persistence, live payments, dev seed, Playwright, a11y audit, next-screen APIs, ASVS, follow, DPDP, editor backend, framework upgrade, ISBN/DOI, later backends, QA automation, GitHub tooling, docs.</li>
    <li><b>Needs owner:</b> approve S1/S2/S11 when ready · tokens for S16 · lawyer agreement text · plan prices · ISBN registration · Razorpay test keys.</li>
  </ul>

  <h4>1. Minutes of meeting (owner decisions)</h4>
  <ul>
    <li><b>Publishing model:</b> everything on WAIMS is published by WAIMS. No already-published books and no other publishers' listings. An author writes or uploads an <b>unpublished</b> manuscript → an editor approves → only then the author picks a plan, accepts the publishing agreement and pays. Copyright stays with the author.</li>
    <li><b>Team split:</b> Claude builds every screen (Lane B) and does final QC + merges. Antigravity (Prisha) builds APIs, logic and tests only, with a QC report for each branch. The owner approves auth, payments, user-data and schema changes.</li>
    <li><b>Single plan for Antigravity:</b> <code>docs/plans/ANTIGRAVITY-WORKPLAN.md</code> replaces the older queues.</li>
    <li><b>Design rule:</b> the style guide is the only source of truth. Shopify-like admin, glass effects, hover lift, brand gradients, global UX standards, every funnel clear for the user.</li>
    <li><b>Deferred (do later):</b> the full testing pass (Playwright e2e, accessibility and Lighthouse audits, phone-width checks) and the Postgres migration. Until the migration, dev data resets when the dev server restarts.</li>
  </ul>

  <h4>2. Done in this period</h4>
  <table class="p-table" style="width:100%">
    <thead><tr><th>Area</th><th>What</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>Merges</td><td>46-branch merge train, then P2-T22 editor roles, P2-T21 editorial desk engine, P2-T23b edit log API, P2-T28 manuscript upload, English spell-check fallback, read-along timing + aligner</td><td>On main, tests green</td></tr>
      <tr><td>P2-T22b</td><td>Editor team screens: list, profile, tier (Super Admin only), last-senior protection, dedicated editors for clients</td><td>Built + browser tested</td></tr>
      <tr><td>P2-T21b</td><td>Editorial desk: board, ticket cards with deadline chips, workload lanes with drag-to-reassign, ticket timeline, decision, My queue</td><td>Built + browser tested (filters still to add)</td></tr>
      <tr><td>Grammar</td><td>Spelling & grammar panel in the editor (click to highlight, one-tap fix, ignore word)</td><td>Built + browser tested</td></tr>
      <tr><td>P2-T23</td><td>Tracked edits: editor suggests from a text selection, author accepts or rejects (one or all), conversation, word-level compare</td><td>Built, browser + unit tested</td></tr>
      <tr><td>P2-T28b</td><td>Write-or-upload chooser, drop-zone upload (.docx / PDF / .txt), chapter check, ISBN warning, originality declaration, send for review or open in editor</td><td>Built + browser tested end to end</td></tr>
      <tr><td>Studio home</td><td>Redesign: connected progress tracker with next-step hint, glass stat cards, green gradient for done steps, even spacing</td><td>Done (owner feedback applied)</td></tr>
      <tr><td>Also</td><td>Users & roles, institutions, settings / announcement bar, earnings, server-synced drafts with conflict handling, consultation booking, events pages</td><td>On main</td></tr>
      <tr><td>Security</td><td>Fixed: public sign-up accepted a role from the browser (anyone could become Super Admin). Sign-up now creates reader/author only; tests added.</td><td>Fixed</td></tr>
      <tr><td>Bugs</td><td>Version history store was not a shared singleton (accepted edits were lost); tick tool rejected IDs like P2-T22b</td><td>Fixed</td></tr>
    </tbody>
  </table>

  <h4>3. Current status</h4>
  <ul>
    <li><b>Antigravity:</b> all 11 round-1 workplan items are reported done. Merged so far: P2-T23b, P2-T28, grammar fallback, read-along. <b>Waiting for Claude QC + merge</b> (merged one by one as their screens are built): scheduling extras, P2-T24 certificates, P2-T25b covers, P2-T26 downloads/print, P2-T27b handwriting, P2-T29 publishing agreement (<b>needs owner approval</b>: payments + legal).</li>
    <li><b>Known gaps:</b> no GitHub PRs yet (<code>gh</code> not signed in on Prisha's machine); AI writing assistant needs AI gateway keys; read-along server voice needs the worker voice model.</li>
  </ul>

  <h4>4. Next for Antigravity (FINAL, round 3 — see ANTIGRAVITY-WORKPLAN.md)</h4>
  <p>F0 GitHub PRs · F1 rebase the 6 current branches (clean up the mixed P2-T27b commit) · F2 triage the 25 old branches · F3 P2-T21 last sub-task · F4 Postgres persistence (owner approval) · F5 API contracts for the remaining screens · F6 CI + release support. Earlier round-2 list kept below for history.</p>
  <ol>
    <li>Sign in <code>gh</code>, open PRs for all pushed branches, rebase P2-T24 on main, fix anything Claude's QC finds.</li>
    <li>Postgres persistence for the new stores (desk, editors, edit log, manuscripts, agreements, certificates, covers, downloads). Schema change: migration plan first, owner approval before merge.</li>
    <li>P3-T01 / P3-T02 server text-to-speech + audiobook pipeline (port the old branches).</li>
    <li>P3-T06 membership & paywall (payments need owner approval).</li>
    <li>P3-T07 reviews & ratings API.</li>
    <li>P3-T09 author analytics data (aggregates only).</li>
    <li>P4-T01 to P4-T05 institutions backend.</li>
  </ol>

  <h4>5. Next for Claude (Lane B, in order)</h4>
  <ol>
    <li>P2-T24b acceptance certificate: share images, download, public verify page, revoke.</li>
    <li>Admin events + consultation availability (so people can book).</li>
    <li>P2-T25 Cover Studio · P2-T26b download menu + print check · P2-T27 pen strip v2.</li>
    <li>P2-T29b publish step (plans, agreement, payment), after owner approval.</li>
    <li>Desk filters + search (P2-T21b), then the deferred testing pass.</li>
  </ol>

  <h4>6. Automatic download</h4>
  <p>Every 15 minutes this machine downloads all branches from GitHub, updates <code>main</code> when it is clean, and removes local copies of branches already merged (<code>scripts/sync-branches.ps1</code>, Windows task "WAIMS branch sync").</p>
  <h4>7. Waiting on the owner</h4>
  <ul>
    <li>Publishing agreement text from the lawyer · plan prices · WAIMS registration with the Indian ISBN agency.</li>
    <li>Approval to merge P2-T29 (payments) and, later, the Postgres migration.</li>
    <li>AI gateway keys for development (AI writing assistant).</li>
  </ul>
  `,
});
