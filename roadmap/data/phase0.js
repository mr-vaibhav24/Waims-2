/* Phase 0: Foundation, governance & roadmap tracker (FULL DETAIL) */
window.RM_sub = (id, list) => list.map((title, i) => ({ id: `${id}-S${i + 1}`, title }));

window.ROADMAP.phases.push({
  id: 'P0',
  name: 'Phase 0 · Foundation, governance & roadmap tracker',
  detail: 'full',
  goal: 'Set up the repo, docs, AI-agent rules, dev environment, CI/CD, VPS, security baseline, design foundations and the live Roadmap page, so 2–3 developers with different AI agents can work in parallel safely.',
  exit: 'Repo with protected main, docs and skills committed, Docker dev env running, CI + security scans + Claude PR review green, staging deployed on the VPS over HTTPS, design tokens live, and the in-app Roadmap page reading GitHub Issues.',
  tickets: [
    {
      id: 'P0-T01', title: 'Create GitHub repository & governance', priority: 'P0', lane: 'R', assignee: 'claude', estimateHours: 4,
      dependsOn: [], branch: 'main (initial commit)', skills: ['gsd-builder'],
      goal: 'Create the single shared GitHub repository with the rules that keep multi-agent work safe: protected main, PR-only merges, issue/PR templates and labels.',
      scope: [
        'Private repo "waims-2" under the owner\'s GitHub account or organisation',
        'Branch protection on main: PR required, 1 approval, required status checks (added in P0-T06), no force-push, no direct pushes, linear history',
        'Labels: phase:P0…P8, lane:A/B/C/R, priority:P0/P1/P2, type:feature/bug/chore/docs/security, status:blocked, suggestion',
        'Issue templates: Ticket (goal/scope/acceptance/testing), Bug, Suggestion',
        'PR template with acceptance-criteria checklist, testing evidence, screenshots, security checklist',
        'CODEOWNERS (owner + Claude review path), conventional commits guide, .gitignore, .editorconfig, LICENSE (proprietary)',
        'GitHub Project (v2) board with fields: Phase, Lane, Priority, Estimate (h), Depends on, Status; Board + Roadmap views'
      ],
      tech: ['GitHub (repo, Issues, Projects v2, branch protection rulesets)', 'Conventional Commits', 'gh CLI'],
      steps: [
        'Create the private repository and the default main branch with a README',
        'Add .gitignore (Node, Python, env files, OS files), .editorconfig, LICENSE',
        'Create labels and issue/PR templates under .github/',
        'Add CODEOWNERS and CONTRIBUTING.md (branch naming ticket-<id>-<slug>, 1 ticket = 1 PR, conventional commits)',
        'Create the GitHub Project with the custom fields and Board/Roadmap views',
        'Configure the branch ruleset for main (checks are attached later in P0-T06)'
      ],
      acceptance: [
        'Direct push to main is rejected; PR merge requires approval',
        'Issue and PR templates appear when creating issues/PRs',
        'Project board shows the custom fields and both views',
        'CONTRIBUTING.md documents branch naming and the PR flow'
      ],
      testing: ['Try a direct push to main from a test clone (must fail)', 'Open a dummy PR and confirm template + required review'],
      security: ['A01/A08: protected main prevents unreviewed code reaching production', 'Enable secret scanning + push protection and Dependabot alerts'],
      refs: ['Notes: Comments 19, 26, 30', 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets'],
      subtickets: RM_sub('P0-T01', ['Create private repo + README', 'Add .gitignore/.editorconfig/LICENSE', 'Labels + issue/PR templates', 'CODEOWNERS + CONTRIBUTING.md', 'GitHub Project with fields and views', 'Branch ruleset on main + secret scanning'])
    },
    {
      id: 'P0-T02', title: 'Monorepo scaffold (Next.js + Python worker + shared packages)', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P0-T01'], branch: 'ticket-p0-t02-monorepo', skills: ['react-best-practices', 'composition-patterns'],
      goal: 'Create the project skeleton every later ticket builds on: a TypeScript monorepo with the web app, a Python worker and shared packages.',
      scope: [
        'pnpm workspaces + Turborepo',
        'apps/web: Next.js (App Router, TypeScript strict, Tailwind CSS, shadcn/ui ready)',
        'apps/worker: Python 3.12 FastAPI service for AI/content jobs (uv or Poetry), with a /health endpoint',
        'packages/ui (shared React components), packages/db (Drizzle schema + client), packages/config (eslint, tsconfig, tailwind preset), packages/types (shared Zod schemas)',
        'ESLint, Prettier, Ruff (Python), Vitest, Pytest set up with one sample test each',
        'Env handling: .env.example per app, typed env validation (zod) — no real secrets committed'
      ],
      outOfScope: ['Real features, database tables (P1-T01), auth (P1-T02)'],
      tech: ['pnpm', 'Turborepo', 'Next.js (latest stable)', 'TypeScript strict', 'Tailwind CSS', 'shadcn/ui', 'Drizzle ORM', 'Zod', 'Python 3.12', 'FastAPI', 'Ruff', 'Vitest', 'Pytest'],
      steps: [
        'Initialise pnpm workspace and Turborepo with pipelines: lint, typecheck, test, build, dev',
        'Create apps/web with Next.js App Router + Tailwind; add a placeholder home page',
        'Create apps/worker FastAPI with /health and a sample job endpoint, plus Dockerfile',
        'Create packages/ui, packages/db, packages/config, packages/types and wire TS path aliases',
        'Add lint/format configs and one passing test per package/app',
        'Document commands in README (dev, build, test)'
      ],
      acceptance: [
        '`pnpm dev` starts web (and worker via Docker or uv) with no errors',
        '`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` all pass from root',
        'Python `ruff check` and `pytest` pass in apps/worker',
        '.env.example exists; no secrets in git history'
      ],
      testing: ['Run all root scripts in a fresh clone', 'Hit GET /health on the worker'],
      security: ['A03: lockfiles committed (pnpm-lock.yaml, uv.lock)', 'A04: env validated at startup; app refuses to start with missing required vars'],
      refs: ['Notes: F22, Comment 28, H1', 'Research report: stack section', 'https://turbo.build/repo/docs'],
      subtickets: RM_sub('P0-T02', ['pnpm + Turborepo pipelines', 'apps/web Next.js + Tailwind', 'apps/worker FastAPI + /health', 'Shared packages (ui, db, config, types)', 'Lint/format/test tooling', 'README commands + .env.example'])
    },
    {
      id: 'P0-T03', title: 'Docker dev environment & dev container', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 6,
      dependsOn: ['P0-T02'], branch: 'ticket-p0-t03-docker-dev', skills: [],
      goal: 'Give every developer and AI agent the identical local environment with one command.',
      scope: [
        'docker-compose.yml with: PostgreSQL 16 + pgvector, object storage (Garage or SeaweedFS; MinIO only if licence is acceptable), Mailpit (email testing), the Python worker',
        'Optional profiles: languagetool (P2-T09), clamav (P2-T06)',
        '.devcontainer/devcontainer.json for VS Code / Codespaces-compatible setups',
        'Seed script placeholder and `pnpm db:up` / `pnpm db:down` helpers'
      ],
      tech: ['Docker', 'Docker Compose', 'PostgreSQL 16 + pgvector image', 'Garage/SeaweedFS (S3-compatible)', 'Mailpit', 'Dev Containers spec'],
      steps: [
        'Write docker-compose.yml with named volumes and health checks',
        'Pick the S3-compatible store after checking licences; document the choice in ARCHITECTURE.md',
        'Add devcontainer config that installs Node, pnpm, Python, uv',
        'Add helper scripts and update README'
      ],
      acceptance: [
        '`docker compose up` brings all services to healthy state',
        'Web app connects to Postgres and storage using .env values',
        'Mailpit UI shows a test email sent from the app',
        'Dev container opens and runs `pnpm dev` successfully'
      ],
      testing: ['Fresh machine test: clone → compose up → pnpm dev', 'Restart containers and confirm data persists in volumes'],
      security: ['A02: services bound to localhost only in dev; default passwords only in .env.example placeholders'],
      refs: ['Notes: Comment 19 (Docker), Comment 28 (open source)'],
      subtickets: RM_sub('P0-T03', ['Compose: Postgres + pgvector', 'Compose: S3-compatible storage (licence checked)', 'Compose: Mailpit + worker', 'Dev container config', 'Helper scripts + README'])
    },
    {
      id: 'P0-T04', title: 'Project documentation set (AGENTS.md, PRD, ARCHITECTURE, DESIGN, RULES, MEMORY, SECURITY, ROADMAP)', priority: 'P0', lane: 'R', assignee: 'claude', estimateHours: 12,
      dependsOn: ['P0-T01'], branch: 'ticket-p0-t04-docs', skills: ['frontend-design', 'ui-ux-pro-max', 'impeccable'],
      goal: 'Write the documents every AI agent reads before working, so all agents build the same product the same way.',
      scope: [
        'AGENTS.md (root): entry point; read-order of docs; repo map; commands; rules summary; skills list and when to use them',
        'CLAUDE.md: contains `@AGENTS.md` only',
        'docs/PRD.md: vision, 9 roles, user journeys, features per portal, business model (from notes Comments 1–31 + decisions H, A–G)',
        'docs/ARCHITECTURE.md: system diagram, app flow, data model overview, API/webhooks/MCP, payment adapter, AI gateway, job queue, folder structure',
        'docs/DESIGN.md: tokens (white base, navy primary) + dark theme, CTA hover shine (slow light sweep), gradients/spotlight, glassmorphism + hover rules, Bento grid, typography (Montserrat, Open Sans, Devanagari pair), spacing, radii, shadows, motion rules incl. reduced motion, components, "where effects go / where to stay calm" rule',
        'docs/RULES.md: do\'s and avoid\'s, coding standards, open-source-first, naming rules (no "impact factor", no "Dr." titles), AI-disclosure rules',
        'docs/SECURITY.md: OWASP Top 10:2025 checklist per PR, vulnerability reporting',
        'docs/MEMORY.md: status log + decisions + MOM template',
        'docs/ROADMAP.md: phase overview linking to GitHub Project',
        'agents.bridge.md (root): multi-agent communication channel: agent registry, claims board, assignments, append-only messages (START/PROGRESS/DONE/HANDOFF…), templates; AGENTS.md tells every agent to read and update it; progress ticked via `node roadmap/tick.mjs`'
      ],
      tech: ['Markdown', 'Mermaid diagrams'],
      steps: [
        'Draft PRD.md from book-launch-portal-notes.md (all comments and final decisions)',
        'Draft ARCHITECTURE.md with Mermaid diagrams and the folder structure from P0-T02',
        'Draft DESIGN.md using UI/UX Pro Max to expand the brand into full tokens; validate contrast (WCAG AA)',
        'Draft RULES.md, SECURITY.md, MEMORY.md, ROADMAP.md',
        'Write AGENTS.md and CLAUDE.md; owner reviews and approves'
      ],
      acceptance: [
        'All 9 files exist and are linked from AGENTS.md',
        'PRD covers every locked decision (section H, Comments 27–31)',
        'DESIGN.md colour pairs pass WCAG AA contrast',
        'Owner approves PRD and DESIGN.md'
      ],
      testing: ['Ask a fresh AI agent session to summarise the product from AGENTS.md only; it must match the PRD', 'Contrast check tool on the token table'],
      security: ['Docs must never contain secrets, real customer data or internal business notes (public repo)', 'SECURITY.md defines private vulnerability reporting'],
      refs: ['book-launch-portal-notes.md', 'reports/WAIMS 2 market and tech research.md', 'waims-skills-list.md', 'https://agents.md'],
      subtickets: RM_sub('P0-T04', ['PRD.md', 'ARCHITECTURE.md (+ diagrams, folder structure)', 'DESIGN.md (tokens, effects, typography, motion)', 'RULES.md', 'SECURITY.md', 'MEMORY.md (+ MOM template)', 'ROADMAP.md', 'AGENTS.md + CLAUDE.md', 'Owner review & approval', 'agents.bridge.md + tick CLI'])
    },
    {
      id: 'P0-T05', title: 'Add reviewed AI agent skills to the repo', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 6,
      dependsOn: ['P0-T01', 'P0-T04'], branch: 'ticket-p0-t05-skills', skills: [],
      goal: 'Commit the reviewed UI/UX, planning and review skills so every agent (Claude Code, Antigravity) uses the same skills.',
      scope: [
        'Copy the 15 "adding now" skills from waims-skills-list.md into .claude/skills/ and .agents/skills/',
        'Adapt taste-skill (WAIMS design read), ralph-loop (stop at PR, never merge), api-vault-sync (security rewrite: metadata only, no secret values in UI/repo)',
        'Evaluate Interface Design, Scroll-Craft, Hooked UX, Superpowers; add only if useful',
        'List every skill in AGENTS.md with "when to use"'
      ],
      tech: ['Agent skills (SKILL.md format)', 'Claude Code skills directory', 'Antigravity .agents directory'],
      steps: [
        'Read each skill\'s files fully (no scripts that make network calls or install packages)',
        'Remove references to other projects (Jewelment, Shiprocket, etc.)',
        'Apply the three adaptations and commit',
        'Update AGENTS.md skills table'
      ],
      acceptance: [
        'All adopted skills present in both directories with identical content',
        'No secret values, other-project references or unreviewed scripts',
        'AGENTS.md lists each skill with its trigger/phase'
      ],
      testing: ['Start a Claude Code session and confirm skills are listed', 'grep for "Jewelment", "Shiprocket" returns nothing'],
      security: ['A03 supply chain: only reviewed files, pinned by commit; licences recorded'],
      refs: ['waims-skills-list.md', 'Notes: Comment 32'],
      subtickets: RM_sub('P0-T05', ['Review & copy 15 skills', 'Adapt taste-skill', 'Adapt ralph-loop', 'Rewrite api-vault-sync securely', 'Evaluate 4 candidate skills', 'Update AGENTS.md skills table'])
    },
    {
      id: 'P0-T06', title: 'CI pipeline with tests and security scans', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P0-T02'], branch: 'ticket-p0-t06-ci', skills: [],
      goal: 'Every PR is automatically linted, type-checked, tested, built and security-scanned before it can merge.',
      scope: [
        'GitHub Actions workflow on pull_request and push to main',
        'Jobs: install (cached), lint, typecheck, unit tests (Vitest, Pytest), build, Playwright smoke test',
        'Security jobs: gitleaks (secrets), Semgrep (SAST), OSV-Scanner + pnpm audit + pip-audit (dependencies), Trivy (Docker images)',
        'Mark required checks on the main ruleset',
        'Renovate or Dependabot for dependency update PRs'
      ],
      tech: ['GitHub Actions', 'Vitest', 'Pytest', 'Playwright', 'gitleaks', 'Semgrep CE', 'OSV-Scanner', 'Trivy', 'Renovate/Dependabot'],
      steps: [
        'Write .github/workflows/ci.yml with Turborepo caching',
        'Write .github/workflows/security.yml',
        'Add a Playwright smoke test (home page loads)',
        'Attach required checks to the main ruleset',
        'Configure Renovate/Dependabot grouping rules'
      ],
      acceptance: [
        'A PR with a lint error, failing test or committed fake secret is blocked',
        'All jobs green on a clean PR in under ~10 minutes',
        'Dependency update PRs are opened automatically'
      ],
      testing: ['Open 3 deliberate failing PRs (lint, test, fake secret) and confirm each is blocked'],
      security: ['A03 dependency + image scanning', 'A04 secret scanning', 'A05/A06 SAST rules'],
      refs: ['Notes: Comment 31 (OWASP tooling)'],
      subtickets: RM_sub('P0-T06', ['ci.yml: lint/typecheck/test/build', 'Playwright smoke test', 'security.yml: gitleaks, Semgrep, OSV, Trivy', 'Required checks on main', 'Renovate/Dependabot'])
    },
    {
      id: 'P0-T07', title: 'Automated Claude PR review', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 3,
      dependsOn: ['P0-T06', 'P0-T04'], branch: 'ticket-p0-t07-claude-review', skills: ['coderabbit-review'],
      goal: 'Every PR gets an automatic Claude review against AGENTS.md, RULES.md, DESIGN.md and the OWASP checklist.',
      scope: [
        'Install the Claude GitHub app and add the claude-code-action workflow',
        'Review prompt that loads AGENTS.md, RULES.md, SECURITY.md, DESIGN.md and the ticket\'s acceptance criteria',
        'Inline comments + a summary verdict; @claude mentions trigger follow-up fixes on the branch'
      ],
      tech: ['anthropics/claude-code-action', 'GitHub Actions'],
      steps: ['Run /install-github-app or install the app manually', 'Add .github/workflows/claude-review.yml', 'Store the API key/token as a repository secret', 'Test on a sample PR'],
      acceptance: ['A new PR receives inline review comments and a summary', 'Review references the OWASP checklist and acceptance criteria', 'Secrets stored only as GitHub secrets'],
      testing: ['Open a PR with a deliberate issue (missing auth check) and confirm the review flags it'],
      security: ['A04: API key only in GitHub secrets', 'Workflow permissions limited to contents:read, pull-requests:write'],
      refs: ['https://github.com/anthropics/claude-code-action', 'Notes: Comment 19'],
      subtickets: RM_sub('P0-T07', ['Install GitHub app', 'claude-review.yml workflow', 'Review prompt with docs + OWASP', 'Test on sample PR'])
    },
    {
      id: 'P0-T08', title: 'Provision & harden the Hostinger VPS', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: [], branch: 'ticket-p0-t08-infra', skills: [],
      goal: 'A secure Linux server that runs the whole stack in Docker with HTTPS for staging and production.',
      scope: [
        'Hostinger KVM VPS (size chosen for Next.js + Postgres + worker; document RAM/CPU)',
        'Ubuntu LTS, non-root deploy user, SSH keys only, root login disabled, UFW firewall (22/80/443), fail2ban, unattended security upgrades',
        'Docker Engine + Compose; reverse proxy with automatic HTTPS (Caddy or Traefik)',
        'Domains/subdomains: staging and production; DNS records',
        'infra/ folder in repo with compose files and a server setup runbook'
      ],
      tech: ['Hostinger KVM VPS', 'Ubuntu LTS', 'UFW', 'fail2ban', 'Docker', 'Caddy (Let\'s Encrypt)'],
      steps: ['Order/confirm the VPS plan with the owner (cost ticket note)', 'Harden the OS per checklist', 'Install Docker and the reverse proxy', 'Point DNS for staging/prod and verify HTTPS', 'Write infra/RUNBOOK.md'],
      acceptance: ['SSH password login refused; root login refused', 'Only ports 22/80/443 open', 'https://staging.<domain> serves a placeholder with a valid certificate', 'Runbook reproduces the setup'],
      testing: ['External port scan (nmap) shows only allowed ports', 'SSL Labs test grade A or better'],
      security: ['A02 misconfiguration: hardened OS, no exposed DB/storage ports', 'A04: HTTPS everywhere'],
      refs: ['Notes: H1, Comment 31', 'Research report: Hostinger limits'],
      subtickets: RM_sub('P0-T08', ['Confirm VPS plan + cost with owner', 'OS hardening (user, SSH, UFW, fail2ban, upgrades)', 'Docker + Caddy reverse proxy', 'DNS + HTTPS for staging/prod', 'infra/RUNBOOK.md'])
    },
    {
      id: 'P0-T09', title: 'Deployment pipeline, backups & uptime monitoring', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P0-T06', 'P0-T08', 'P0-T03'], branch: 'ticket-p0-t09-deploy', skills: [],
      goal: 'Merges to main deploy to staging automatically; tagged releases deploy to production; the database is backed up and uptime is monitored.',
      scope: [
        'Build Docker images in CI and push to GitHub Container Registry (GHCR)',
        'Deploy job: SSH to the VPS, pull images, `docker compose up -d`, run DB migrations, health check, automatic rollback on failure',
        'Staging on merge to main; production on version tag (vX.Y.Z) with manual approval',
        'Nightly Postgres backups (pg_dump or pgBackRest) encrypted and copied off-server; monthly restore test',
        'Uptime Kuma for uptime alerts; basic log collection'
      ],
      tech: ['GitHub Actions', 'GHCR', 'Docker Compose', 'pgBackRest or pg_dump + age encryption', 'Uptime Kuma'],
      steps: ['Write Dockerfiles for web and worker (multi-stage, non-root user)', 'Write deploy workflow with environments (staging, production)', 'Add migration + health-check + rollback steps', 'Set up backups and an off-server copy', 'Install Uptime Kuma and alerts (email/Telegram)'],
      acceptance: ['Merging a PR updates staging within minutes', 'A failed health check rolls back automatically', 'A backup can be restored to a fresh DB', 'Downtime triggers an alert'],
      testing: ['Deploy a deliberately broken build to staging and confirm rollback', 'Run a restore drill'],
      security: ['A08 integrity: images built only by CI; deploy uses a restricted SSH key', 'A04: encrypted backups', 'A09: alerts on downtime'],
      refs: ['Notes: Comment 19, 26.3'],
      subtickets: RM_sub('P0-T09', ['Production Dockerfiles (non-root)', 'GHCR image push', 'Staging auto-deploy + migrations', 'Production deploy on tag with approval', 'Rollback on failed health check', 'Encrypted nightly backups + restore test', 'Uptime Kuma alerts'])
    },
    {
      id: 'P0-T10', title: 'Design system foundations (tokens, effects, base components)', priority: 'P0', lane: 'B', assignee: 'claude', estimateHours: 16,
      dependsOn: ['P0-T02', 'P0-T04'], branch: 'ticket-p0-t10-design-system', skills: ['frontend-design', 'ui-ux-pro-max', 'taste-skill', 'impeccable', 'emil-design-eng', 'web-design-guidelines'],
      goal: 'Turn DESIGN.md into code: tokens, signature effects and a base component library used by every screen.',
      scope: [
        'Tailwind preset with tokens: colours (white base, navy scale), typography (Montserrat headings, Open Sans body, Devanagari fallback e.g. Noto Sans Devanagari/Mukta), spacing, radii, shadows',
        'Signature effects as utilities/components: moving-spotlight animated gradient, glass panel, hover-lift + glass combo, dark navy gradient for footer/side panels/announcement bar',
        'CTA hover SHINE: a slow light sweep (~1.5s) across every CTA/button on hover (disabled under reduced motion)',
        'Light + dark theme tokens with a theme toggle (system default, user choice remembered)',
        'Base components (packages/ui, built on shadcn/ui + Radix): Button/CTA, Input, Select, Card (glass), Bento grid, Badge/Chip, Progress bar, Tabs, Modal, Toast, Tooltip, Avatar, Skeleton',
        'Motion rules: one orchestrated hero moment, micro-interactions on actions, prefers-reduced-motion respected',
        '/design showcase page listing all tokens and components (dev-only)'
      ],
      tech: ['Tailwind CSS', 'shadcn/ui', 'Radix UI', 'Framer Motion (motion)', 'next/font (self-hosted Google fonts)'],
      steps: ['Encode tokens in packages/config tailwind preset', 'Build effect utilities and test performance (GPU-friendly, no layout thrash)', 'Build base components with accessible defaults', 'Create /design showcase', 'Run accessibility + contrast checks'],
      acceptance: ['All components keyboard-accessible with visible focus', 'Contrast AA on glass and gradient surfaces', 'Animations disabled under reduced motion', 'Lighthouse accessibility ≥ 95 on /design'],
      testing: ['axe-core automated scan in Playwright', 'Manual keyboard pass', 'Reduced-motion emulation check'],
      security: ['A05: components escape content by default; no dangerouslySetInnerHTML without sanitising', 'A03: UI dependencies pinned and scanned'],
      refs: ['Notes: Comment 20, 32.3 (design tension rule)', 'docs/DESIGN.md'],
      subtickets: RM_sub('P0-T10', ['Tailwind tokens preset', 'Fonts incl. Devanagari', 'Spotlight gradient + glass + hover effects', 'Navy gradient zones (footer/sides/announce)', 'Base components set', '/design showcase page', 'Accessibility + contrast audit'])
    },
    {
      id: 'P0-T11', title: 'GitHub sync service (tickets, branches, PRs, Build & Sync buttons)', priority: 'P1', lane: 'A', assignee: 'antigravity', estimateHours: 14,
      dependsOn: ['P0-T01', 'P0-T02', 'P0-T06'], branch: 'ticket-p0-t11-github-sync', skills: [],
      goal: 'A server-side service that reads and writes the GitHub data the Roadmap page needs, without exposing tokens to the browser.',
      scope: [
        'GitHub App (preferred) or fine-grained token stored server-side only',
        'Read: issues, Project v2 fields (phase, lane, priority, estimate, depends-on, status), branches, PRs, CI check runs, preview/staging URLs',
        'Write: create issue from a suggestion (label "suggestion"), close/reopen issue, trigger the CI build workflow (workflow_dispatch), create PR from a branch, merge an approved PR whose checks passed',
        'Webhook receiver (signature verified) to refresh cached data in Postgres',
        'All write actions restricted to Super Admin and logged in the audit log'
      ],
      outOfScope: ['Direct pushes to main (never allowed)'],
      tech: ['GitHub App + Octokit', 'GitHub GraphQL (Projects v2)', 'Next.js route handlers', 'Postgres cache tables'],
      steps: ['Create the GitHub App with minimal permissions', 'Implement read sync + cache', 'Implement webhook endpoint with HMAC verification', 'Implement the write actions with role checks', 'Write tests with mocked GitHub API'],
      acceptance: ['Roadmap data refreshes within a minute of an issue/PR change', '"Merge to main" refuses unless checks are green and review approved', 'Token never appears in client bundles or logs', 'Every write action creates an audit-log entry'],
      testing: ['Unit tests with mocked Octokit', 'Integration test on a sandbox repo'],
      security: ['A01: Super Admin only for write actions', 'A04: token server-side only', 'A08: webhook signature verification', 'A09: audit log'],
      refs: ['Notes: Comment 26.2, 26.3', 'https://docs.github.com/en/apps'],
      subtickets: RM_sub('P0-T11', ['GitHub App with minimal permissions', 'Read sync: issues/fields/branches/PRs/checks', 'Webhook receiver (verified)', 'Write: suggestion → issue, close/reopen', 'Write: trigger build workflow', 'Write: create PR / merge approved PR', 'Audit logging + tests'])
    },
    {
      id: 'P0-T12', title: 'Roadmap page in the app (live version of this page)', priority: 'P1', lane: 'B', assignee: 'claude', estimateHours: 16,
      dependsOn: ['P0-T10', 'P0-T11'], branch: 'ticket-p0-t12-roadmap-page', skills: ['frontend-design', 'taste-skill', 'web-design-guidelines', 'emil-design-eng'],
      goal: 'Rebuild this roadmap as a protected page inside WAIMS that updates automatically from GitHub.',
      scope: [
        'Route /admin/dev/roadmap inside the admin panel ("Development" section), visible to Super Admin and the dev team only; works on localhost in dev (reads roadmap data files when GitHub is not connected)',
        'Light and dark mode toggle; same visual style as the prototype (aurora/spotlight background, glass, glow borders, slow CTA shine)',
        'Overall progress bar at the top; Bento stats (total, pending, in progress, finished, ready, blocked, hours)',
        'Phase list with phase progress bars; tickets with their own progress bars, status, priority, lane, estimate, dependencies',
        'Ticket detail with full description, sub-task checkboxes (linked to issue task lists), "View" CTA to PR preview/staging',
        'Tabs: Single AI order, Multi-agent lanes (ready/blocked), Team & branches (who is working where, PR + CI status), Suggestions (creates GitHub issues)',
        'Build / Pre-compile and Sync to GitHub buttons wired to P0-T11'
      ],
      tech: ['Next.js server components', 'packages/ui components', 'P0-T11 service'],
      steps: ['Port the layout from roadmap/roadmap.html to React components', 'Load data from the GitHub cache tables', 'Wire checkboxes to issue task lists', 'Wire buttons and suggestions', 'Add role guard and tests'],
      acceptance: ['Page shows the same tickets as the GitHub Project', 'Ticking a sub-task updates GitHub and progress bars', 'Single/multi-agent tabs match dependency data', 'Unauthorised users get 404/403'],
      testing: ['Playwright: guard, progress maths, tab switching', 'Manual: complete a sandbox ticket end to end'],
      security: ['A01: role guard on the route and every action'],
      refs: ['roadmap/roadmap.html (this prototype)', 'Notes: Comment 26'],
      subtickets: RM_sub('P0-T12', ['Port layout + design to React', 'Overall/phase/ticket progress from GitHub data', 'Ticket detail + checkboxes', 'Single AI + Multi-agent tabs', 'Team & branches tab', 'Suggestions → GitHub issues', 'Build/Sync buttons', 'Role guard + tests'])
    },
    {
      id: 'P0-T13', title: 'Import all planned tickets into GitHub Issues & Project', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 4,
      dependsOn: ['P0-T11'], branch: 'ticket-p0-t13-import-tickets', skills: ['gsd-builder'],
      goal: 'Make GitHub the single source of truth by importing every ticket from roadmap/data/*.js.',
      scope: ['Script that reads the roadmap data files and creates issues with labels, Project fields, task lists (sub-tasks) and the agent prompt in the body', 'Idempotent: re-running updates instead of duplicating'],
      tech: ['Node script + Octokit', 'GitHub GraphQL'],
      steps: ['Write scripts/import-roadmap.ts', 'Dry-run mode printing the plan', 'Run against the repo', 'Spot-check 10 issues'],
      acceptance: ['Every ticket exists once as an issue with correct fields', 'Sub-tasks appear as task-list checkboxes', 'Re-running makes no duplicates'],
      testing: ['Run twice; compare issue counts'],
      security: ['A04: GitHub token used only from a local env var, never committed', 'A01: script creates issues only in mr-vaibhav24/Waims-2'],
      refs: ['roadmap/data/'],
      subtickets: RM_sub('P0-T13', ['Import script with dry-run', 'Run import', 'Verify fields + idempotency'])
    },
    {
      id: 'P0-T14', title: 'Security baseline in code', priority: 'P0', lane: 'A', assignee: 'antigravity', estimateHours: 8,
      dependsOn: ['P0-T02', 'P0-T06'], branch: 'ticket-p0-t14-security-baseline', skills: ['coderabbit-review'],
      goal: 'Put the OWASP Top 10:2025 controls that every feature relies on into the codebase from day one.',
      scope: [
        'Security headers via Next.js middleware: CSP (nonce-based), HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors',
        'Input validation helpers (Zod) for every route handler/server action',
        'Rate limiting utility (Postgres- or memory-backed) for auth, AI, reviews, webhooks',
        'Central error handler: safe messages to users, full details only in server logs (fail closed)',
        'HTML sanitisation helper (DOMPurify/isomorphic) for any rendered user content',
        'Threat model document for the key flows (auth, payments, publishing, AI)'
      ],
      tech: ['Next.js middleware', 'Zod', 'DOMPurify', 'pino logging'],
      steps: ['Implement headers + CSP', 'Implement validation, rate limit, error handler, sanitiser utilities', 'Write unit tests', 'Write docs/THREAT-MODEL.md'],
      acceptance: ['securityheaders.com grade A on staging', 'Utilities covered by tests', 'Errors never leak stack traces to clients'],
      testing: ['OWASP ZAP baseline scan against staging: no high findings'],
      security: ['A02, A05, A06, A09, A10'],
      refs: ['Notes: Comment 31', 'https://top10.owasp.org/2025/', 'https://cheatsheetseries.owasp.org/'],
      subtickets: RM_sub('P0-T14', ['Security headers + CSP', 'Zod validation helpers', 'Rate limiter', 'Safe error handling', 'HTML sanitiser', 'Threat model doc', 'ZAP baseline scan'])
    },
    {
      id: 'P0-T15', title: 'Phase 0 review, merge verification & sign-off', priority: 'P1', lane: 'R', assignee: 'claude', estimateHours: 4,
      dependsOn: ['P0-T09', 'P0-T12', 'P0-T13', 'P0-T14', 'P0-T05', 'P0-T07'], branch: 'ticket-p0-t15-review', skills: ['coderabbit-review'],
      goal: 'Verify everything from Phase 0 works together on staging and record the status before Phase 1 starts.',
      scope: ['Check every Phase 0 acceptance criterion on main/staging', 'Fix integration issues between branches', 'Update docs/MEMORY.md (status + MOM)', 'Owner sign-off'],
      tech: ['GitHub', 'Staging environment'],
      steps: ['Run the full CI on main', 'Walk through each ticket\'s acceptance list', 'Record results in MEMORY.md', 'Owner demo + sign-off'],
      acceptance: ['All Phase 0 tickets Done with evidence', 'Owner signs off in MEMORY.md'],
      testing: ['Full CI + ZAP scan on staging'],
      security: ['Full CI + ZAP baseline must be green before sign-off', 'Verify no secrets in the merged history (gitleaks)'],
      refs: ['Notes: Comment 19'],
      subtickets: RM_sub('P0-T15', ['Integration check on staging', 'Acceptance walkthrough', 'MEMORY.md status + MOM', 'Owner sign-off'])
    }
  ]
});
