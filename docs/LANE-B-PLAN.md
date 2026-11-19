# Lane B · Frontend & UI/UX: implementation plan

Owner: Claude. Updated: 2026-11-18 (night). 17 of 17 done (first pass).

## Rules for every screen

- **Single source of truth.** Build only from the style guide: `design-system/tokens.css`, `design-system/panel.css` and `@waims/ui`. The live guide is at http://localhost:4321/admin/dev/design/. A change there reflects site-wide. New patterns go into the guide first.
- **Look.** Shopify-admin base, crisp. Glass only where it helps (dropdowns, select sections, overlays). Hover lift and smooth motion that respects `prefers-reduced-motion`.
- **Standards:**
  - WCAG 2.2 AA: contrast, focus rings, keyboard use, labels, `aria-*`.
  - Core Web Vitals: server components first, next/font, no layout shift.
  - Mobile-first.
- **SEO/AEO (public pages).** Each page has:
  - `generateMetadata`, a canonical URL and Open Graph;
  - JSON-LD (Book, Person, Organization, FAQPage, BreadcrumbList);
  - semantic headings, an entry in `sitemap.ts`, and answer-first FAQ blocks.
- **Security.**
  - Server-side access checks, deny by default.
  - No sample data outside dev.
  - Sanitised HTML.
  - Generic error messages.
- **Libraries.** Open source, pinned to exact versions, with no keys in the repo.

## Funnel

Visitor → home/catalogue (discover) → book page (convince) → sign up / buy → author: submit → review → publish → share.
Every page has one primary CTA, and every empty state points to the next step.

## Progress

| # | Area | Screen / work | Status |
|---|------|---------------|--------|
| 1 | Foundation | Design system in code (P0-T10), tokens, UI kit, fonts | ✅ Done |
| 2 | Public | Header/mega menu, footer, announcement bar | ✅ Done |
| 3 | Public | Home: hero, how it works, bento, services, FAQ + JSON-LD | ✅ Done |
| 4 | Public | Catalogue with glass filters (P1-T09) | ✅ Done |
| 5 | Public | Book page, author & institution profiles (P1-T09/T10) | ✅ Done |
| 6 | Public | Policies (P1-T13), SEO files (P1-T14), cookie consent (P1-T17) | ✅ Done* |
| 7 | Panel | Shell, RBAC menu, guard, dashboard bento | ✅ Done |
| 8 | Panel | Editorial review queue + submission detail/decision (P2-T13) | ✅ Done |
| 9 | Panel | Qrate assessor checklist screen | ✅ Done |
| 10 | Author | Author studio `/studio`: dashboard, funnel tracker, submissions | ✅ Done (earnings waits for royalties API) |
| 11 | Reader | Flip-book reader (P2-T11): 3D page turn, shading, paper sound, chapter jump | ✅ Done (author preview) |
| 12 | Author | Book editor (P2-T02): outline, autosave, 5 fonts, ink colours, Pen mode (on-device handwriting to text), key/pen sounds | ✅ Done (saves on device until books API) |
| 13 | Author | Publish flow: details → cover → pricing → review → submit | ✅ Done |
| 14 | Panel | Books, orders, audit log, developer API portal | ✅ Done (settings waits for a settings store) |
| 15 | Reader | Read-along: word highlight, auto page turn, speed, voice | ✅ Done (browser voices; worker TTS later) |
| 16 | Public | Services ×4 (incl. team books), Qrate, about, events, contact + admin inbox | ✅ Done (events/bookings wait for a scheduling store) |
| 17 | QA | Audits: 20 pages a11y/SEO basics, mobile overflow, lint, tests | ✅ First pass (see below) |

\* Policies have `[TO CONFIRM]` items that need the owner: legal entity, contact, retention, refunds, jurisdiction.

## Dependencies on Antigravity (Lane A)

- Page-data APIs and the dev demo seed: needed to verify the catalogue, book and profile pages with data.
- Persona/demo pack (`pnpm seed:demo`): needed to test each role's screens.
- Postgres persistence and a real Hocuspocus server: needed before the editor (#12) goes live.
- E2E tests (Playwright): written by Antigravity, final QC by Claude.

## Open issues found in QC

- `admin/users` and `admin/institutions` pages (built by an agent) contain hard-coded sample people. They must read from the stores; rebuild pending.
- Drafts live in the browser until Lane A ships a books/drafts API.

## Audit results (2026-11-18)

- Accessibility/SEO basics on 20 public, studio and panel pages: one H1, title, lang, meta description, labelled controls, named links/buttons, image alt, unique ids. All pass.
- Mobile (375 px): no horizontal scroll on home, services, Qrate, contact, studio.
- Lint: 0 errors. Typecheck: clean. Web tests: 17/17. Packages: all pass except the known `broadcasts.test.ts` failure (Antigravity queue item 0).
- Security fix found by tests: the Developer API menu let authors into the staff panel; it now needs `api_keys.manage.any`.
- Not yet done: Lighthouse/Core Web Vitals on a production build, colour-contrast tooling (axe), screen-reader pass. Recommended for Antigravity (Playwright + axe in CI).

## Wiring merged APIs into screens (2026-11-21)

| Screen | Status |
|---|---|
| Users & roles: real accounts, search, role change (Super Admin, audited, last Super Admin protected) | ✅ |
| Institutions list + detail: real records, plan usage | ✅ |
| Book detail in the panel (team books) | ✅ |
| Settings: announcement bar with live preview, safe links only | ✅ |
| Studio earnings: royalties, payouts | ✅ |
| Drafts saved on the server (local-first, conflict handling) | ✅ |
| Consultation booking picker (only offered slots, sign-in to book) | ✅ |
| Event cards + event detail with Event structured data | ✅ |
| Read-along with the server voice (fallback to the browser voice) | ⏳ waits for the worker TTS model on a server |
| Removed agent-built off-design pages under admin/books/[id] (AI assist, grammar, import, preview) | ✅ (features return inside the studio editor) |

Next (when Antigravity's APIs land): P2-T22b editor team → P2-T21b desk board → P2-T23 tracked edits → P2-T24b certificate → P2-T25 Cover Studio → P2-T26b downloads → P2-T28b Write-or-Upload + manuscript upload → P2-T29b publish step (pay after approval, agreement) → P2-T27 pen strip v2.

Publishing model (owner, 2026-11-21): everything on WAIMS is published by WAIMS; no already-published books. See docs/plans/MANUSCRIPT-UPLOAD-AND-PUBLISHING.md.

## 2026-11-22

| Screen | Status |
|---|---|
| P2-T22b Editors: team list, add editor, profile (capacity, languages, availability, tier for Super Admin), dedicated editors | ✅ |
| P2-T21b Editorial desk: board, workload with drag-to-reassign, ticket timeline + decision + reassign, My queue; author submissions open desk tickets | ✅ |
| Spelling & grammar panel in the editor (replaces the removed admin page) | ✅ (English spelling needs the worker's Hunspell; built-in fallback catches grammar and repeats) |
| AI writing assistant in the editor | ⏳ needs AI gateway keys in dev |
| Security fix: sign-up could choose a staff role | ✅ fixed + tests |

Next: P2-T23 tracked edits (after P2-T23b) · P2-T28b manuscript upload (after P2-T28) · P2-T29b publish step (after P2-T29) · admin events + availability screens (after scheduling extras).

## Deferred by the owner (2026-11-22) — do later, not now

- **Testing pass:** Playwright e2e for every Lane B screen (editors, desk, grammar panel and everything after), axe + Lighthouse audit, phone-width checks.
- **Migration:** Postgres persistence for the in-memory stores (Antigravity round-2 item 12; schema change needs owner approval). Until then dev data resets when Next.js recycles its worker.
- Full QC of Antigravity's round-1 branches beyond what each screen needs (merged one at a time when its screen is built). P2-T29 (payments/agreement) waits for owner approval.

## 2026-11-19
- Done: P2-T23 tracked edits (admin review page + /studio/submissions/[id]), P2-T28b write-or-upload (/studio/books/new chooser, /studio/upload), studio home redesign (owner feedback: spacing, glass, green gradient).
- Design system: `p-grad-ok`, `p-line-ok`, `p-line-todo`.
- Next: P2-T24b certificate, admin events + availability, P2-T25, P2-T26b, P2-T27, P2-T29b (owner approval), desk filters.
- Project report for the owner: roadmap page → "Project report" (`roadmap/data/report.js`).
- **Hindi handwriting → text (deferred, owner 2026-11-19):** tested `paudelanil/trocr-devanagari-2` on real pen writing: 0/5 words. Pen strip keeps Hindi as the writer's own ink until Antigravity R4 delivers a commercially licensed model with ≥ 85% word accuracy. Test again then.

## Lane B UI/UX queue (2026-11-19 evening) — next 10, in order
1. **P2-T29b Publish step** — plans unlock after approval → agreement (plain summary + full text, click-accept) → pay (provider checkout) → status (published, ISBN requested). Needs Antigravity S2 for the live payment session.
2. **P2-T19 Public reading after publish** — book page + reader for pipeline-published books, Download button (author's choice), certificate badge.
3. **Cover polish** — certificate seal + ISBN barcode on the cover (P2-T24b S4, P2-T25 S4), cover in flip-book preview (P2-T25 S5).
4. **P2-T21b Desk filters + search** — editor, work type, client, overdue, text search; saved filters.
5. **P1-T09 Book page (PDP)** — layout polish, reviews & ratings (P3-T07), audio badge (P3-T08), structured data.
6. **P1-T07 Catalogue filters** — facet filters, sort, search, empty states, SEO-safe URLs.
7. **P3-T09 Author analytics** — reads, listens, downloads, earnings over time (charts per design system).
8. **P3-T05 Audio add-ons** — order AI narration / human narration / read-along sync from the author dashboard.
9. **P6-T01 Unified consultation booking** — type dropdown, first call free, routing.
10. **P4-T04 Institution admin review** — reorder, trim, approve chapters, audit log.

Later: P4-T06 profile builder · P4-T07 research dashboard · P5-T04 broadcasts · P5-T09 press release · P6-T05 copyright add-on · P7-T09 journals & magazines · P1-T10 profiles · P1-T13 trust pages · P1-T14 SEO pass · P8-T03 accessibility audit (WCAG 2.2 AA) · deferred testing pass.
