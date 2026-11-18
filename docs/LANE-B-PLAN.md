# Lane B · Frontend & UI/UX: implementation plan

Owner: Claude. Updated: 2026-11-18.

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
| 8 | Panel | Editorial review queue + submission detail/decision (P2-T13) | ✅ Done (browser check pending) |
| 9 | Panel | Qrate assessor checklist screen | 🔄 Next |
| 10 | Author | Author dashboard (my books, submissions, earnings) | ⏳ |
| 11 | Reader | Flip-book reader (P2-T11, on the P2-T10 pagination API) | ⏳ |
| 12 | Author | Book editor core (P2-T02: Tiptap, autosave, outline) | ⏳ |
| 13 | Author | Publish flow (metadata → cover → pricing → review → live) | ⏳ |
| 14 | Panel | Books, orders, audit log, settings, developer portal | ⏳ (placeholders exist) |
| 15 | Reader | Read-along audio player | ⏳ |
| 16 | Public | Events, bookings, services, team-book pages | ⏳ |
| 17 | QA | P8 audits: accessibility, performance, SEO, security | ⏳ |

\* Policies have `[TO CONFIRM]` items that need the owner: legal entity, contact, retention, refunds, jurisdiction.

## Dependencies on Antigravity (Lane A)

- Page-data APIs and the dev demo seed: needed to verify the catalogue, book and profile pages with data.
- Persona/demo pack (`pnpm seed:demo`): needed to test each role's screens.
- Postgres persistence and a real Hocuspocus server: needed before the editor (#12) goes live.
- E2E tests (Playwright): written by Antigravity, final QC by Claude.
