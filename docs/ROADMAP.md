# WAIMS 2.0 — Milestone Roadmap (Phases 0 – 8)

> Consolidated milestone roadmap, phase exit criteria, ticket accounting, and live governance tracking for WAIMS 2.0.

---

## 1. Roadmap Architecture & Tracking

The WAIMS 2.0 roadmap is tracked through an atomic, decentralized system:
1. **Interactive Dashboard**: Served locally at `http://localhost:4321/admin/dev/roadmap/`.
2. **Progress Store**: Atomic JSON records stored on the `.status` Git worktree (`roadmap/progress/<TICKET>.json`) ensuring zero merge conflicts between AI agents.
3. **Tick CLI**: Sub-task completion is marked via:
   ```bash
   node roadmap/tick.mjs <TICKET-ID>-<SUBTASK-ID> --by <agent-key>
   ```
4. **GitHub Project v2**: Automatically synchronized via `scripts/github-roadmap-sync.mjs`.

---

## 2. Phase-by-Phase Milestone Summary

```mermaid
flowchart LR
    P0["Phase 0<br>Scaffolding"] --> P1["Phase 1<br>Public Site"]
    P1 --> P2["Phase 2<br>Author Studio"]
    P2 --> P3["Phase 3<br>Reader & Audio"]
    P3 --> P4["Phase 4<br>Institutions"]
    P4 --> P5["Phase 5<br>Community"]
    P5 --> P6["Phase 6<br>Services"]
    P6 --> P7["Phase 7<br>AI & RAG"]
    P7 --> P8["Phase 8<br>Release & QA"]
```

---

### Phase 0 · Scaffolding & Engineering Governance
- **Goal**: Establish the monorepo foundation, CI/CD pipelines, agent bridge, and documentation.
- **Exit Criteria**: Monorepo boots cleanly with `pnpm dev`, CI executes typecheck and tests on every push, and agent communication channels are live.
- **Tickets**: `P0-T01` to `P0-T15` (15 tickets).
- **Key Deliverables**: Turborepo scaffold, Drizzle ORM, Docker services, GitHub Actions CI, local roadmap server, and design tokens.

### Phase 1 · Foundation & Public Site
- **Goal**: Launch the public discovery portal, catalog, author directory, and statutory compliance framework.
- **Exit Criteria**: Public catalog live with glass filters, PDP book pages, pricing, DPDP cookie consent, and XML sitemaps.
- **Tickets**: `P1-T01` to `P1-T18` (18 tickets).
- **Key Deliverables**: Glass bento homepage, catalog search, scrypt auth, RBAC guards, and Schema.org structured data.

### Phase 2 · Author Studio, Editorial Desk & Originality
- **Goal**: Provide authors with an ergonomic manuscript editor and provide editors with an automated review desk.
- **Exit Criteria**: TipTap editor supports offline handwriting and tracked edits; Editorial Desk manages review queues with automated SLA timers; Qrate scorecards calculate academic merit.
- **Tickets**: `P2-T01` to `P2-T32` (43 tickets).
- **Key Deliverables**: TipTap canvas, Editorial Desk Kanban, Qrate rubric, TrOCR handwriting engine, Cover Studio, and print-ready PDF/X renderer.

### Phase 3 · Reader, Audio & Paywall
- **Goal**: Deliver a 3D flip-book reader with synchronized karaoke read-along and paywall chapter protection.
- **Exit Criteria**: Readers can preview chapter 0 of paid books; chapters 1+ require payment; read-along synchronizes text with speech.
- **Tickets**: `P3-T01` to `P3-T10` (10 tickets).
- **Key Deliverables**: Flip-book 3D reader, forced alignment speech pipeline, audio add-on catalog, and paywall security gates.

### Phase 4 · Institutional Subscriptions & Research
- **Goal**: Enable universities and research centers to manage multi-author monograph projects and export accreditation metrics.
- **Exit Criteria**: Institutional admins can invite department members, review team book chapters, and export NAAC/NIRF reporting data.
- **Tickets**: `P4-T01` to `P4-T08` (8 tickets).
- **Key Deliverables**: Institutional billing, team book project management, Puck custom profile builder, and research accreditation exports.

### Phase 5 · Community, Events & Broadcasts
- **Goal**: Engage academic audiences through scholarly webinars, book launch events, and annual award nominations.
- **Exit Criteria**: Authors can host live broadcasts with interactive Q&A; attendees can book event tickets with ICS calendar sync.
- **Tickets**: `P5-T01` to `P5-T10` (10 tickets).
- **Key Deliverables**: Broadcast studio, event scheduling with Google Meet links, nomination forms, and LinkedIn announcement cards.

### Phase 6 · Professional Services & Consultations
- **Goal**: Monetize professional academic services including Raw to Fine manuscript finishing, translation, and copyright assistance.
- **Exit Criteria**: Authors book 1-on-1 consultations with the first call free; Raw to Fine orders generate instant quotes based on transparent page pricing.
- **Tickets**: `P6-T01` to `P6-T07` (7 tickets).
- **Key Deliverables**: Unified consultation booking, Raw to Fine pricing engine, CRM deal pipeline, and WhatsApp opt-in notifications.

### Phase 7 · AI Knowledge & Developer APIs
- **Goal**: Provide semantic research discovery via RAG vector search and expose developer APIs for academic integration.
- **Exit Criteria**: Semantic search returns answers grounded in published monographs with citations; developer APIs enforce Bearer token authentication and rate limits.
- **Tickets**: `P7-T01` to `P7-T10` (10 tickets).
- **Key Deliverables**: pgvector RAG pipeline, AI research assistant, developer API portal, and CrossRef DOI automated registration.

### Phase 8 · Hardening, Security Audits & Release v1.0
- **Goal**: Perform comprehensive penetration testing, accessibility audits, and statutory DPDP compliance verification for production launch.
- **Exit Criteria**: ASVS Level 2 checklist verified; zero critical vulnerabilities; Lighthouse score ≥ 90 across all categories; production deployment automation verified.
- **Tickets**: `P8-T01` to `P8-T07` (7 tickets).
- **Key Deliverables**: ASVS L2 verification, automated axe/Lighthouse CI audits, DPDP data rights center, and production Caddy redirects.

---

## 3. Milestone Summary Metrics

| Phase | Milestone Name | Total Tickets | Lane A (Backend) | Lane B (Frontend) | Lane C/R (Worker/Gov) |
|---|---|---|---|---|---|
| **Phase 0** | Scaffolding & Setup | 15 | 4 | 3 | 8 |
| **Phase 1** | Foundation & Public Site | 18 | 7 | 8 | 3 |
| **Phase 2** | Studio, Desk & Originality | 43 | 18 | 15 | 10 |
| **Phase 3** | Reader, Audio & Paywall | 10 | 4 | 4 | 2 |
| **Phase 4** | Institutional Accounts | 8 | 3 | 4 | 1 |
| **Phase 5** | Community & Events | 10 | 4 | 4 | 2 |
| **Phase 6** | Services & Consultations | 7 | 3 | 2 | 2 |
| **Phase 7** | AI, RAG & Public API | 10 | 5 | 3 | 2 |
| **Phase 8** | Audits & v1.0 Release | 7 | 2 | 3 | 2 |
| **Total** | **WAIMS 2.0 Platform** | **128** | **50** | **46** | **32** |

