/* WAIMS 2.0 roadmap: meta, agent lanes and guide.
   Each phase file pushes into window.ROADMAP.phases. Edit tickets there. */
Object.assign(window.ROADMAP.meta, {
  version: '0.2 (all phases detailed)',
  updated: '2026-11-20',
  subtitle: 'Phase-wise implementation plan for the WAIMS 2.0 publishing portal. All 9 phases in full detail, with agent attribution (Claude / Antigravity) and QC status.',
  announce: 'WAIMS 2.0 · Implementation Roadmap v0.1 · Open source first · OWASP Top 10:2025 baseline',
  guideHTML: `
  <h2 style="margin-top:0;color:var(--navy-900)">How to use this roadmap</h2>
  <h4>Structure</h4>
  <ul>
    <li><b>Phases → Tickets → Sub-tasks.</b> Every ticket has a goal, scope, technology, steps, acceptance criteria, testing method, security notes, references and a ready-to-copy <b>Agent prompt</b>.</li>
    <li><b>Progress</b> is calculated from sub-task checkboxes: ticket bar → phase bar → overall bar at the top. Ticket status is automatic (0 sub-tasks = Pending, some = In progress, all = Done).</li>
    <li><b>Priority:</b> P0 = critical / blocking, P1 = high, P2 = normal.</li>
    <li><b>Estimates</b> are focused hours for one developer working with an AI agent.</li>
  </ul>
  <h4>Single AI vs Multi-agent</h4>
  <ul>
    <li><b>Single AI tab:</b> one agent does everything in the listed order (dependencies always come first).</li>
    <li><b>Multi-agent tab:</b> work is split into lanes (Platform, Frontend, AI pipeline, Review). A ticket is <b>Ready</b> when all tickets it depends on are done. Pick Ready tickets from your lane first; you may take a Ready ticket from another lane if your lane is empty and nobody has claimed it.</li>
    <li><b>Claiming:</b> once the GitHub repo exists (P0-T01), assign yourself on the GitHub Issue and create the branch named on the ticket before starting. That prevents two agents doing the same work.</li>
  </ul>
  <h4>Agent communication: agents.bridge.md</h4>
  <ul>
    <li>Every agent reads <code>agents.bridge.md</code> before working, <b>claims</b> its ticket there, and posts START → PROGRESS → DONE messages.</li>
    <li>Tick sub-tasks from the terminal: <code>node roadmap/tick.mjs P0-T02-S1</code> (<code>--undo</code> to revert, <code>--list P0-T02</code> to check).</li>
    <li>Commit <code>agents.bridge.md</code> and <code>roadmap/state/progress.json</code> on your branch, so Claude can verify the branch and update the roadmap.</li>
  </ul>
  <h4>Workflow for every ticket</h4>
  <ol>
    <li>Copy the ticket's Agent prompt into your AI tool (Claude Code, Antigravity…).</li>
    <li>Create the branch from <code>main</code> (name shown on the ticket).</li>
    <li>Build the feature, then run lint, type-check, tests and build locally.</li>
    <li>Update <code>docs/MEMORY.md</code> with what was done.</li>
    <li>Open a Pull Request. CI + Claude review run automatically; fix findings.</li>
    <li>The owner approves → merge to <code>main</code>. Then tick the sub-tasks here (or, on the live page, they tick automatically from GitHub).</li>
  </ol>
  <h4>Buttons</h4>
  <ul>
    <li><b>View ↗</b> opens the ticket's preview link (PR preview / staging page) once it exists.</li>
    <li><b>Build / Pre-compile</b> and <b>Sync to GitHub</b> switch on in the app version after P0-T11 and P0-T12. Sync to main only merges an approved, passing PR (never a direct push).</li>
    <li><b>Light / dark mode:</b> toggle at the top right (remembers your choice).</li>
    <li><b>Export / Import</b> moves progress between machines.</li>
    <li><b>Suggestions:</b> on localhost they save straight into <code>roadmap/state/suggestions.json</code>, where Claude picks them up.</li>
  </ul>
  <h4>Running it on localhost</h4>
  <ul>
    <li>Run the web app (<code>pnpm dev</code>) and open <code>http://localhost:3000/admin/dev/roadmap</code> (Super Admin; the dev preview works locally). The design system is at <code>/admin/dev/design</code>. The old roadmap server (<code>node roadmap/server.mjs</code>, port 4321) still works but is no longer needed.</li>
    <li>Ticks and suggestions save to <code>roadmap/state/</code> (progress.json, suggestions.json). The server listens on 127.0.0.1 only.</li>
    <li><b>Auto-refresh:</b> the server watches <code>roadmap/</code>, <code>design-system/</code> and <code>docs/</code>. CSS changes swap in instantly, progress ticks update the charts live, any other change reloads the page and keeps your scroll position and open phases.</li>
    <li>In the real WAIMS app this page moves to <code>/admin/dev/roadmap</code> in the admin panel (ticket P0-T12), visible to Super Admin and the dev team.</li>
  </ul>
  <h4>Files</h4>
  <ul>
    <li><code>roadmap/roadmap.html</code>: this page · <code>roadmap/server.mjs</code>: local server · <code>roadmap/data/*.js</code>: the tickets (one file per phase group).</li>
    <li>Source documents (kept on the owner's machine, not in the public repo): product notes with all decisions, the market and tech research report, and the skills list.</li>
  </ul>`
});

window.ROADMAP.lanes = [
  { id: 'A', name: 'Lane A · Platform & Backend', desc: 'Antigravity. Infrastructure, database, auth & roles, API, payments, business logic. Claude QCs and merges.' },
  { id: 'B', name: 'Lane B · Frontend & UI/UX', desc: 'Claude. Design system, pages, editor and reader UI, dashboards, animations.' },
  { id: 'C', name: 'Lane C · AI & Content Pipeline', desc: 'Antigravity. AI gateway, Qrate logic, grammar, plagiarism, pagination/PDF/EPUB, audio. Claude QCs and merges.' },
  { id: 'R', name: 'Lane R · Review, QC & Integration', desc: 'Claude + owner. Docs, QC of Antigravity work, security review, fixes, merges to main, releases.' }
];
