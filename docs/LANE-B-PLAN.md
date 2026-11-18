# Lane B · Frontend & UI/UX: implementation plan

Owner: Claude. Updated: 2026-11-18 (evening). 14 of 17 done.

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
| 12 | Author | Book editor (P2-T02): outline, autosave, fonts incl. blue-pen handwriting, writing sound | ✅ Done (saves on device until books API) |
| 13 | Author | Publish flow: details → cover → pricing → review → submit | ✅ Done |
| 14 | Panel | Books, orders, audit log, developer API portal | ✅ Done (settings waits for a settings store) |
| 15 | Reader | Read-along audio player | 🔄 Next |
| 16 | Public | Events, bookings, services, team-book pages | ⏳ |
| 17 | QA | P8 audits: accessibility, performance, SEO, security | ⏳ |

\* Policies have `[TO CONFIRM]` items that need the owner: legal entity, contact, retention, refunds, jurisdiction.

## Dependencies on Antigravity (Lane A)

- Page-data APIs and the dev demo seed: needed to verify the catalogue, book and profile pages with data.
- Persona/demo pack (`pnpm seed:demo`): needed to test each role's screens.
- Postgres persistence and a real Hocuspocus server: needed before the editor (#12) goes live.
- E2E tests (Playwright): written by Antigravity, final QC by Claude.

## Open issues found in QC

- `admin/users` and `admin/institutions` pages (built by an agent) contain hard-coded sample people. They must read from the stores; rebuild pending.
- Drafts live in the browser until Lane A ships a books/drafts API.
