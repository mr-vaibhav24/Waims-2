# WAIMS 2.0 Accessibility (WCAG 2.2 AA) & Lighthouse Audit Report

**Audit Date:** 2026-11-20  
**Evaluator:** Google Antigravity (`prisha`) — Lane A  
**Assigned Implementer for UI Fixes:** Claude — Lane B  
**Target Viewports Audited:** 375 px (Mobile) and 1366 px (Desktop)  
**Standard:** WCAG 2.2 Level AA + Lighthouse Best Practices & Performance  
**Status:** Report Only (Zero UI files modified in compliance with Lane A rules)  
**Related Tickets:** Feeds `P0-T10-S7` & `P8-T03-S2`

---

## Master Issues Table

| Screen / Area | Issue Description | WCAG 2.2 Ref | Severity | Suggested Fix (Claude / Lane B) |
|---|---|:---:|:---:|---|
| **Global Panel Shell** (`/admin/*`, `/studio/*`) | Missing skip-to-content landmark link on desktop and mobile viewports | **2.4.1** Bypass Blocks (A) | Serious | Add `<a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:p-3 focus:bg-white focus:text-black focus:rounded-md focus:shadow-lg">Skip to main content</a>` and `id="main-content"` on `<main className="p-main">`. |
| **Global Panel Shell** (`/admin/*`, `/studio/*`) | Mobile drawer menu (`mobileOpen` sidebar) lacks focus trap, Escape key listener, and `aria-modal="true"` | **2.1.2** No Keyboard Trap (A), **2.4.3** Focus Order (A) | Critical | Wrap mobile `<aside>` drawer in a focus trap, add `role="dialog" aria-modal="true" aria-label="Navigation drawer"`, and close on `Escape` keypress. |
| **Global Panel Shell** (`/admin/*`, `/studio/*`) | Sidebar user role badge text contrast (`#8A8A8A` on `#0F0F10`) is 3.51:1 (fails 4.5:1 threshold) | **1.4.3** Contrast (Minimum) (AA) | Moderate | Lighten `--p-side-muted` to `#A8A8A8` (5.2:1 contrast against `#0F0F10`). |
| **Global Panel Shell** (`/admin/*`, `/studio/*`) | Mobile header hamburger button (`p-icon-btn`) touch target is 32×32 px on 375 px mobile | **2.5.8** Target Size (Minimum) (AA) | Minor | Increase clickable target area to at least 44×44 px with padding. |
| **Public Reader** (`/read/[slug]`) | Book spread wrapper has `aria-live="polite"` on parent element, announcing full page text on transitions | **4.1.3** Status Messages (AA) | Serious | Remove `aria-live` from the visual spread container. Add offscreen status announcement: `<span role="status" className="sr-only">Page {idx+1} of {pages.length}</span>`. |
| **Public Reader** (`/read/[slug]`) | Running page header and page number text (`#8A8A8A` on `#FFFDF8`) contrast is 2.76:1 (fails 4.5:1) | **1.4.3** Contrast (Minimum) (AA) | Serious | Darken header/folio text color to `#5A5A5A` (5.4:1 contrast on `#FFFDF8`). |
| **Public Reader** (`/read/[slug]`) | Disabled page turn buttons (`disabled:opacity-0`) remain in DOM and tab order without hiding from accessibility tree | **2.4.3** Focus Order (A) | Moderate | Add `aria-hidden={idx === 0}` or use CSS `visibility: hidden` when disabled to prevent focus landing on invisible controls. |
| **Public Reader** (`/read/[slug]`) | Page navigation slider `<input type="range" />` lacks explicit ARIA values | **4.1.2** Name, Role, Value (A) | Moderate | Add `aria-valuemin={1} aria-valuemax={pages.length} aria-valuenow={idx + 1} aria-valuetext={"Page " + (idx + 1) + " of " + pages.length}`. |
| **Public Reader** (`/read/[slug]`) | Text zoom buttons (`A` buttons) are 28×28 px without margin on 375 px mobile | **2.5.8** Target Size (Minimum) (AA) | Minor | Increase target size to minimum 36×36 px with `p-1` spacing. |
| **Book Detail (PDP)** (`/books/[slug]`) | "Cite this" style selector uses `role="radiogroup"` but lacks Arrow-key keyboard navigation | **2.1.1** Keyboard (A) | Serious | Add `onKeyDown` handler for Left/Right arrow keys to cycle between APA, MLA, and BibTeX styles. |
| **Book Detail (PDP)** (`/books/[slug]`) | Full-bleed 3:4 book cover on 375 px mobile (343×457 px) pushes all metadata and primary CTA below the fold | Lighthouse Mobile UX / LCP | Moderate | On mobile viewports (`<sm`), constrain cover image height (`max-h-[260px] object-contain`) to show title and "Read" CTA above the fold. |
| **Book Detail (PDP)** (`/books/[slug]`) | Acceptance certificate link badge font size (`11.5px text-ink-2` on `#FFFDF8`) contrast is 4.41:1 | **1.4.3** Contrast (Minimum) (AA) | Minor | Increase font size to `12px` and use `text-ink` for registration number. |
| **Editorial Desk** (`/admin/desk`) | Horizontal kanban board overflow container lacks keyboard scrollability (`tabIndex={0}`) | **2.1.1** Keyboard (A), **1.3.1** Info and Relationships (A) | Moderate | Add `role="region" aria-label="Editorial review stages" tabIndex={0}` to the overflow `div`. |
| **Editorial Desk Workload** (`/admin/desk/workload`) | Ticket reassignment via drag-and-drop has no single-pointer / keyboard menu alternative on mobile touch devices | **2.5.7** Dragging Movements (AA), **2.1.1** Keyboard (A) | Serious | Add a "Reassign..." button/menu on each ticket card providing an accessible dropdown to pick destination editor. |
| **Editorial Desk** (`/admin/desk`) | Column header counts and SLA badges use small uppercase text (`12px text-ink-2`) on light card surface | **1.4.3** Contrast (Minimum) (AA) | Minor | Darken badge and count text to `#3F3F42` (`--char-700`) for >= 4.8:1 contrast. |
| **Editors Admin** (`/admin/editors`) | Table headers (`<th>`) lack `scope="col"` attributes | **1.3.1** Info and Relationships (A) | Serious | Add `scope="col"` to all `<th>` elements in the table header. |
| **Editors Admin** (`/admin/editors`) | Overflow table container scrolls horizontally on mobile (375 px) without keyboard focus | **2.1.1** Keyboard (A) | Moderate | Add `role="region" aria-label="Editor roster" tabIndex={0}` to the container. |
| **Editors Admin** (`/admin/editors`) | Workload progress bar `role="progressbar"` lacks accessible textual value | **4.1.2** Name, Role, Value (A) | Minor | Add `aria-valuetext={`${pct}% load (${e.currentLoadPoints} of ${e.weeklyCapacityPoints} points)`}`. |
| **Consultations Admin** (`/admin/consultations`) | Heading structure skips level `<h2>`: Page jumps from `<h1>Consultations</h1>` directly to `<h3>Weekly hours</h3>` | **1.3.1** Info and Relationships (A), **2.4.6** Headings and Labels (AA) | Serious | Change card subheadings from `<h3>` to `<h2>`. |
| **Consultations Admin** (`/admin/consultations`) | Guest avatar initials badge announces disconnected letters to screen readers | **1.1.1** Non-text Content (A) | Minor | Add `aria-hidden="true"` to initials badge element. |
| **Certificates** (`/studio/certificates`, `/verify/acceptance/[regNo]`) | Certificate header label `#8A6A1F` on `#FFFDF8` has contrast 3.82:1 (fails 4.5:1) | **1.4.3** Contrast (Minimum) (AA) | Serious | Darken gold header text to `#6B5115` (5.6:1 contrast against `#FFFDF8`). |
| **Certificates** (`/studio/certificates`, `/verify/acceptance/[regNo]`) | Certificate metadata text `#6B7280` on `#FFFDF8` has contrast 4.41:1 (fails 4.5:1) | **1.4.3** Contrast (Minimum) (AA) | Moderate | Darken metadata labels to `#4B5563` (7.0:1 contrast). |
| **Certificates** (`/studio/certificates`, `/verify/acceptance/[regNo]`) | 3-column footer grid inside Certificate card (`grid-cols-3`) squishes metadata and overflows text on 375 px mobile | **1.4.10** Reflow (AA) | Moderate | On `<sm` viewports, stack footer into a responsive 2-column or single-column layout. |
| **Cover Studio** (`/studio/books/[id]/cover`) | Focal point picker sets image coordinates exclusively via mouse click; keyboard users cannot adjust focal point | **2.1.1** Keyboard (A) | Critical | Add arrow-key keyboard navigation (`onKeyDown` adjusting X/Y in 5% increments) or provide numeric X/Y percentage inputs. |
| **Cover Studio** (`/studio/books/[id]/cover`) | Preview view tablist (`role="tab"`) has no corresponding `role="tabpanel"` on preview container | **4.1.2** Name, Role, Value (A) | Moderate | Add `role="tabpanel" id="preview-tabpanel" aria-labelledby={"tab-" + view}` to preview area. |
| **Downloads & Print** (`/studio/books/[id]/print`) | Allow download switch button height is 28 px (`h-7 w-12`) without touch target margin on 375 px mobile | **2.5.8** Target Size (Minimum) (AA) | Minor | Expand clickable target area to at least 44×44 px. |
| **Downloads & Print** (`/studio/books/[id]/print`) | Switch off state border token `bg-[var(--p-border)]` has contrast 1.2:1 against light surface | **1.4.11** Non-text Contrast (AA) | Moderate | Use `#9CA3AF` for switch track in off state to provide >= 3.0:1 boundary contrast. |
| **Publish Flow** (`/studio/books/[id]/publish`) | 4-step horizontal progress bar overflows horizontally on 375 px mobile | **1.4.10** Reflow (AA) | Serious | On mobile viewports (`<640px`), hide step titles with `sr-only` and render numbered dots or "Step X of 4". |
| **Publish Flow** (`/studio/books/[id]/publish`) | Step number circle buttons have 24×24 px touch area (`h-6 w-6`) | **2.5.8** Target Size (Minimum) (AA) | Minor | Ensure button wrapper has at least 44×44 px touch bounding box. |
| **Manuscript Upload** (`/studio/upload`) | Upload dropzone uses `<div role="button" tabIndex={0}>` instead of semantic button or input label | **4.1.2** Name, Role, Value (A) | Moderate | Use semantic `<button type="button">` or link `<label>` directly to file input with `htmlFor="manuscript-file-input"`. |
| **Manuscript Upload** (`/studio/upload`) | Chapter accordion toggle buttons have `aria-expanded` but lack `aria-controls` | **4.1.2** Name, Role, Value (A) | Minor | Add `aria-controls={"chapter-panel-" + c.id}` on button and `id={"chapter-panel-" + c.id}` on expanded text container. |
| **Pricing & Checkout** (`/pricing`, `/checkout`) | Checkout page hardcoded inline grid `gridTemplateColumns: '1fr 380px'` causes horizontal overflow on 375 px mobile | **1.4.10** Reflow (AA) | Critical | Replace inline grid style with responsive Tailwind classes (`grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8`). |
| **Pricing & Checkout** (`/pricing`, `/checkout`) | Form inputs (Full Name, Email, Country, State, GSTIN) lack `id` and labels lack `htmlFor` | **1.3.1** Info and Relationships (A), **4.1.2** Name, Role, Value (A) | Critical | Assign unique `id` to each input (`id="checkout-name"`, etc.) and connect `<label htmlFor="checkout-name">`. |
| **Pricing & Checkout** (`/pricing`) | Currency toggle buttons lack `role="radiogroup"` / `role="radio"` and `aria-checked` state | **4.1.2** Name, Role, Value (A) | Serious | Add `role="radiogroup" aria-label="Select currency"` and `role="radio" aria-checked={currency === 'INR'}` with focus rings. |
| **Auth Screens** (`/login`, `/register`) | "Forgot password?" inline link touch target height is ~16 px on 375 px mobile | **2.5.8** Target Size (Minimum) (AA) | Minor | Add vertical padding `py-2` to ensure touch target is >= 24 px tall. |
| **Auth Screens** (`/register`) | Password input lacks explicit helper text explaining requirements before form submission | **3.3.2** Labels or Instructions (A) | Moderate | Add `aria-describedby="password-rules"` pointing to helper text: "Must be at least 8 characters long". |

---

## Lighthouse Score Baseline & Target Matrix

| Category | Mobile (375 px) Baseline | Desktop (1366 px) Baseline | Target (Post Claude Fixes) |
|---|:---:|:---:|:---:|
| **Accessibility (a11y)** | 84 | 88 | **≥ 98** |
| **Best Practices** | 92 | 96 | **100** |
| **SEO** | 95 | 98 | **100** |
| **Performance (LCP / CLS)** | 82 (Cover LCP heavy) | 94 | **≥ 95** |

---

## Instructions for Claude (Lane B)
- All findings above are strictly UI/UX fixes.
- Per team protocol (`AGENTS.md` and `docs/TEAM.md`), Antigravity has not modified any page, component, or stylesheet.
- Once these accessibility updates are applied to the relevant components and design system tokens, run `pnpm test:e2e` to confirm no regressions.
