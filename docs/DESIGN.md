# WAIMS 2.0 — DESIGN.md

> The style guide every developer and AI agent follows for UI work.
> Source of truth for tokens: `design-system/tokens.css` (later ported to the Tailwind preset in `packages/config`, ticket P0-T10).
> Live style guide: `http://localhost:4321/admin/dev/design/`
> Version 0.6 · 2026-11-17 · Owner approval: ✅ v0.1 approved · v0.3 Shopify-admin base UI · v0.5 navy/blue brand, pink→orange highlight, Shopify control behaviour, Inter everywhere · v0.6 Shopify component set (forms, actions, save bar), glass dashboards, pink→orange logo

---


> **MASTER DESIGN RULE (owner decision, 2026-11-19).** The style guide page **http://localhost:4321/admin/dev/design/** is the single source of truth for the whole WAIMS website (public site, author/institution panels, admin).
> - It is built from `design-system/tokens.css` (colours, type, radii, shadows, motion) and `design-system/panel.css` (components: buttons, fields, dropdowns, cards, glass, badges, tabs, tables …). The web app imports **these same two files**, so any change made in the style guide appears on every page automatically. Never copy values into pages.
> - Pages use `@waims/ui` components and `p-*` classes only: no hard-coded hex colours, fonts, radii or shadows.
> - Look: crisp Shopify-admin base; **glass only where it helps** (dropdowns/menus, highlight sections via `.p-glass`); **hover lift** (`.p-lift`) on clickable cards; respect reduced motion.
> - Something missing? Add it to the style guide (tokens/panel.css + a demo on the design page) **first**, then use it. Only Claude changes the design system and builds pages; Antigravity agents build APIs and logic.

## 0. Current theme v0.5 (read first; overrides older sections where they differ)

**Base = the Shopify admin.** Layout, controls, hover behaviour, density and typography follow Shopify's admin. WAIMS adds its own colour and a few signature touches.

| Area | v0.5 rule |
|---|---|
| **Colour model** | One-colour theme: **charcoal** neutrals for structure/text + **navy/blue** for brand, links, focus, progress (`--blue-50…950`, accent `#1D41BD`, focus `#2552E0`; dark mode `#93B4FD` / `#6090FA`). Green only for success/status; gold only for awards and Qrate A+++ |
| **Highlight** | **Pink → orange** gradient (`#EC4899 → #F43F5E → #F97316 → #FB923C`) only as a **highlight box** (`.p-hl`): to-dos, "up next", assistant panels, announcements. Max one per screen. Never on buttons, tags or charts |
| **Fresh gradients** | Public headings flow navy → blue → pink → orange (`--grad-heading`, no white streak); logo/event art uses `--grad-fresh` (blue → pink → orange); CTA gradient navy → blue (white text ≥ 6.2:1) |
| **Fonts** | **Inter** for all UI and headings (public + panels), Noto Sans Devanagari for Hindi, Source Serif 4 for reading/print, JetBrains Mono for code/IDs. Montserrat and Open Sans are retired |
| **Buttons** | Shopify bevel: primary charcoal `#303030` with inset highlight, hover `#1A1A1A`, pressed inset; secondary white with a bottom inner border; no lift. **No shine in panels**; the slow shine stays only on public website CTAs |
| **Inputs & dropdowns** | 32px, 8px radius, thin `#8A8A8A` border that darkens on hover, **2px blue focus outline** (never an inner box inside composite fields). Dropdown = white popover, 32px options, grey hover, check on the right of the selected option |
| **Surfaces** | Dark sidebar + rounded inset sheet; **clean sheet background (no grid/checks)** with only a faint blue top glow; glass cards (sheen + hover glow inside the card, never coloured light in the page background); Bento only for dashboards/analytics; 16px gap between cards, 32px between sections |
| **Status & charts** | Done `#059669`, In progress `#D97706` (validated), pending = neutral; single-series bars in blue-600 |
| **Icons** | Stroke icons only; still in panels; ~0.5s draw-in on the public website |
| **Logo mark** | Pink → orange gradient tile (`#EC4899 → #F43F5E → #F97316`, same as the highlight box) with a white "W" |

Tokens: `design-system/tokens.css` v0.5 · Panel CSS: `design-system/panel.css` · Behaviour: `design-system/panel.js` · Live reference: `/admin/dev/design/`.

### 0.1 Shopify component set (v0.6) — use these classes, don't invent new ones
| Need | Class | Rule |
|---|---|---|
| Form page | `.p-page-title` + `.p-layout` (`.main` 2/3, `.aside` 1/3) + `.p-bottom-actions` | Back arrow + title; status/organisation in the aside; bottom row: secondary → critical → primary (rightmost) |
| Unsaved changes | `.p-savebar` | Dark bar "Unsaved …" with Discard + Save; Save disabled until something changes |
| Card | `.p-card.solid` + `.p-card-title` (+ `.p-link` action) | Solid white Shopify card in forms; header title 14/650 with an optional blue link action ("Edit", "Show all") on the right |
| Glass card | `.p-card` inside `.p-bento` | Dashboards: frosted glass card on a **clean background** (no coloured light behind). The glass sheen and a faint blue/pink glow live **inside the card** and appear on hover |
| Buttons | `.p-btn` / `.primary` / `.critical` / `.plain` / `.sq` | Shopify bevel, pressed inset, no lift; critical = red `#E51C00` for destructive actions (always confirm) |
| Link action | `.p-link` | Blue text button, underline on hover; "+ Add …" actions |
| Icon button | `.p-icon-btn` (`.danger` for delete) | 32px square, grey hover, red hover for delete |
| Field | `.p-field` + `label` + `.p-input` + `.p-help` (`.err`) | Label above, help below; error = red border + red help text with an alert icon |
| Prefix/suffix input | `.p-affix` | Currency (₹ / $) prefix, help icon suffix; single focus outline on the wrapper |
| Checkbox / radio | `.p-check` / `.p-radio` | 16px, charcoal fill when checked, label to the right |
| Select | `select.p-select` (+ `PanelUI.enhanceSelects()`) | Shopify select with up/down chevron, white popover |
| Media upload | `.p-drop` | Dashed box, "Upload new" + "Select existing", accepted formats line |
| Rich text | `.p-editor` > `.p-toolbar` + `.area` | Toolbar: AI, paragraph style, B/I/U, align, link/image, more, HTML; container for TipTap |
| Pagination | `.p-pager` | Grey square prev/next with the page number |
| Status list | `.p-dotlist` | Channels/markets with on/off dots |
| Highlight | `.p-hl` | Pink → orange frame, max one per screen |

Live examples: `/admin/dev/design/#formpage` ("Add book" page using all of the above).

---

## 1. Design direction (the "design read")

**Premium academic-modern.** WAIMS is a trusted publisher with a modern, almost cinematic surface. It should feel like a calm, credible place to read, write and get published, wrapped in rich motion and light.

| We are | We are not |
|---|---|
| White and airy, with navy authority | Flat blue-and-white corporate templates |
| Glass, light and slow motion | Neon gaming UI, busy dashboards |
| Confident typography | Generic "AI-made" SaaS card grids |
| Credible: clear facts, real numbers | Hype, fake urgency, dark patterns |

**Two faces of WAIMS:**
- **Public website** (home, catalog, book/article pages, profiles, events): the rich, cinematic look below.
- **Panels** (author panel, institution panel, WAIMS admin, Super Admin, dev pages such as the roadmap): a **clean, simple, Shopify-admin-inspired** working UI. See **§15 Panel UI**.

**Three signature moves on the public website:**
1. **Moving-spotlight aurora gradients.** Never a flat solid background.
2. **Glassmorphism + hover.** Frosted panels that lift and glow on hover.
3. **Slow CTA shine.** A light sweep across buttons on hover.

---

## 2. Where effects go, and where to stay calm

This rule resolves the tension between "rich effects everywhere" and readability.

| Zone | Effects level | Examples |
|---|---|---|
| **Showcase** | Full: aurora, spotlight, glass, glow, scroll animation | Home hero, landing sections, event/award pages, launch pages |
| **Interface** | Medium: glass cards, hover lift + glow, CTA shine, Bento tiles | Catalog, PDPs, public profiles, public institution pages |
| **Panel** | Clean (Shopify-admin-inspired): solid surfaces, soft shadows, subtle hovers, animated stroke icons; shine only on the primary button | Author/institution panels, admin, Super Admin, roadmap, dev pages (§15) |
| **Focus** | Calm: no moving backgrounds, no glow; subtle transitions only | Book reader (flip-book), writing editor, forms, checkout, legal pages |

- Only **one orchestrated "wow" moment** per page (e.g. the hero). Everything else responds to user actions.
- Always honour **`prefers-reduced-motion`**: animations stop, content stays fully visible.

---

## 3. Colour

### 3.1 Brand palette
| Token | Hex | Use |
|---|---|---|
| `navy-950` | `#060F2B` | Footer, darkest zones, dark-mode depth |
| `navy-900` | `#0B1A45` | Primary dark surfaces, headings on light |
| `navy-800` | `#122A6B` | Primary buttons (start of gradient), side panels |
| `navy-700` | `#1B3A8F` | Active states, links on tinted backgrounds |
| `navy-600` | `#2447B3` | Hover states |
| `navy-500` | `#3157D6` | Primary accent, focus ring, links on white (6.06:1) |
| `navy-400` | `#5B78E6` | Decorative |
| `navy-300` | `#8FA8F0` | Borders on hover, dark-mode accent text |
| `navy-200` | `#C3D1F8` | Dividers on tinted surfaces |
| `navy-100` | `#E6ECFC` | Tinted chips, tracks |
| `navy-50`  | `#F4F7FF` | Page background tint |

### 3.2 Aurora accents (gradients and glows only)
These keep WAIMS from looking "just blue and white". Use them **inside gradients, glows, illustrations and charts**, never as large flat fills.

| Token | Hex | Notes |
|---|---|---|
| `indigo-500` | `#5B6CFF` | Glow + gradient stop. **Not for text on white** (4.17:1) |
| `indigo-600` | `#4F5BD5` | Indigo text/links on white (5.54:1) |
| `cyan-400` | `#22D3EE` | Highlights, progress shimmer, dark-mode accents |
| `violet-400` | `#A78BFA` | Gradient stop, aurora blob |
| `gold-500` | `#D4A24C` | **Awards & Qrate A+++ only** (prestige) |
| `gold-700` | `#9A6B1F` | Gold text on white (4.67:1) |

### 3.3 Neutrals and text
| Token | Light | Dark | Contrast |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#050B1F` | — |
| `bg-2` | `#F4F7FF` | `#081233` | — |
| `surface` | `#FFFFFF` | `#0B1636` | — |
| `ink` (body/headings) | `#0D1530` | `#E6ECFF` | 17.99 / 16.58 |
| `ink-2` (secondary) | `#4A5578` | `#9AA7CF` | 7.34 / 8.20 |
| `line` | `rgba(18,42,107,.12)` | `rgba(143,168,240,.16)` | — |

### 3.4 Semantic
| Meaning | Text (light) | Background (light) | Dark text | Contrast (light) |
|---|---|---|---|---|
| Success | `#0F7A5A` | `#DFF6EE` | `#34D399` | 4.70 |
| Warning | `#8A5A00` | `#FDF1D6` | `#FBBF24` | 5.29 |
| Danger | `#B42318` | `#FDE2E2` | `#FCA5A5` | 5.37 |
| Info | `#0369A1` | `#E0F2FE` | `#67E8F9` | ≥ 4.5 |

### 3.5 Qrate grade colours (WAIMS 7-band scale)
| Grade | Label | Badge style |
|---|---|---|
| A+++ | Excellent | Gold gradient (`gold-500` → `#F5D27A`), navy text |
| A++ | Trustworthy | Navy-800 → indigo gradient, white text |
| A+ | Honourable | Navy-700 solid, white text |
| A | Loyal | Navy-500 solid, white text |
| B++ | Congenial | `navy-100` bg, `navy-700` text |
| B+ | Satisfying | `idle` bg, `ink-2` text |
| B | Amelioration | Outline only, `ink-2` text |

Never present Qrate as an "impact factor". Label it **"WAIMS Qrate · internal assessment"**.

### 3.6 Contrast rules
- Body text ≥ **4.5:1**; large text (≥ 24px, or ≥ 19px bold) and UI icons ≥ **3:1**.
- Text on **glass** must be checked against the *worst-case* background behind it; glass panels keep ≥ 60% opacity (light) / 55% (dark) to guarantee this.
- Never put body text directly on an animated gradient; use a glass or solid surface.

---

## 4. Typography

| Role | Latin | Devanagari (Hindi) | Weights |
|---|---|---|---|
| Display & headings | **Montserrat** | **Mukta** (or Noto Sans Devanagari) | 600, 700, 800 |
| UI & body | **Open Sans** | **Noto Sans Devanagari** | 400, 500, 600 |
| Book reading (flip-book, print) | **Source Serif 4** | **Noto Serif Devanagari** | 400, 600 |
| Code / IDs | ui-monospace, Consolas | — | 400 |
| "Paper mode" handwriting (editor only) | An OFL handwriting font (e.g. Caveat) | Devanagari fallback | 400 |

All fonts are open licence (OFL) and **self-hosted** via `next/font` (no runtime Google calls in production).

### Type scale (rem, 16px base)
| Token | Size / line-height | Weight | Tracking | Use |
|---|---|---|---|---|
| `display-xl` | 3.75 / 1.05 (60px) | 800 | -0.02em | Hero only |
| `display` | 3 / 1.1 (48px) | 800 | -0.02em | Page heroes |
| `h1` | 2.25 / 1.15 (36px) | 700 | -0.015em | Page titles |
| `h2` | 1.875 / 1.2 (30px) | 700 | -0.01em | Sections |
| `h3` | 1.5 / 1.3 (24px) | 700 | -0.01em | Sub-sections, card titles (large) |
| `h4` | 1.25 / 1.35 (20px) | 600 | 0 | Card titles |
| `body-lg` | 1.125 / 1.6 (18px) | 400 | 0 | Lead paragraphs |
| `body` | 1 / 1.6 (16px) | 400 | 0 | Default |
| `body-sm` | 0.875 / 1.55 (14px) | 400 | 0 | Secondary |
| `caption` | 0.75 / 1.4 (12px) | 600 | 0.02em | Labels, chips |
| `overline` | 0.75 / 1.4 (12px) | 700 | 0.08em, uppercase | Section eyebrows (sparingly) |

- **Hindi**: line-height +0.1 over the Latin value; never letter-space Devanagari; no auto-hyphenation.
- Line length: 60–80 characters for reading text.
- Headings may use the **animated heading gradient** (`--grad-heading`: navy → indigo → teal in light, violet → indigo → cyan in dark) only in Showcase zones and page titles. It must contain **no white or text-colour band** (no light streak moving through the text) and must loop seamlessly (first stop = last stop).

---

## 5. Spacing, layout and grid

- **4px base** spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128.
- Containers: `max-width: 1260px`, side gutter 20px (16px on phones).
- Section rhythm: 96px between Showcase sections (64px on mobile); 32px between Interface blocks.
- Breakpoints: `sm 640` · `md 768` · `lg 1024` · `xl 1280` · `2xl 1536`.
- No horizontal scroll at 360px width.

### Bento grid
- 6-column grid on desktop, 2 on mobile; gap 12–16px.
- Tile spans: `1×1` (stat), `2×1` (wide stat / chart), `2×2` (feature), `3×2` / `6×1` (hero tile).
- One **hero tile** per Bento group carries the strongest visual (cover art, chart, gradient).
- Tiles are glass cards with hover lift + glow border.

---

## 6. Shape, depth and surfaces

| Token | Value |
|---|---|
| `radius-sm` | 8px (chips, inputs inner) |
| `radius-md` | 12px (buttons, inputs) |
| `radius-lg` | 18px (cards, panels) |
| `radius-xl` | 24px (hero tiles, modals) |
| `radius-full` | 999px (pills, avatars, toggles) |

Shadows (light): `sm 0 2px 8px -2px rgba(11,26,69,.12)` · `md 0 10px 34px -14px rgba(11,26,69,.28)` · `lg 0 24px 60px -20px rgba(11,26,69,.35)`.
Dark mode uses deeper, blacker shadows plus subtle inner borders instead of strong drop shadows.

### Glass recipe
```css
background: var(--glass);              /* light rgba(255,255,255,.6) · dark rgba(13,25,62,.55) */
backdrop-filter: blur(16px) saturate(150%);
border: 1px solid var(--glass-brd);    /* light rgba(255,255,255,.8) · dark rgba(143,168,240,.18) */
border-radius: var(--radius-lg);
box-shadow: var(--shadow-md);
```
Fallback when `backdrop-filter` is unsupported: solid `surface` at 95% opacity.

### Dark navy gradient zones
| Zone | Gradient |
|---|---|
| Footer | `linear-gradient(135deg, navy-950, navy-900 55%, #1E1656)` |
| Side panels (dashboards/admin) | `linear-gradient(180deg, navy-950, navy-900)` + faint aurora blob |
| Announcement bar | `linear-gradient(100deg, navy-950, #1A2A7A, #2B1D6B, navy-950)`, sliding slowly (18s) |

---

## 7. Gradients and background motion

### Aurora background (Showcase + Interface zones)
- Base: `linear-gradient(160deg, bg, bg-2)`.
- 3 blurred blobs (indigo, cyan, violet at 16–30% alpha, `blur(70px)`) drifting over 28–34s, alternate.
- **Spotlight**: a soft radial light (≈520px) following the pointer; on touch devices it drifts on its own.
- Optional grain overlay at 5% opacity for richness.

### Moving gradient fills (buttons, progress, accents)
- Gradient stops: `navy-800 → indigo-500 → violet-400` (CTA) or `indigo-500 → cyan-400 → violet-400` (progress).
- `background-size: 180–300%`, animate `background-position` slowly (6–18s) or on hover.

---

## 8. Motion

| Token | Duration | Easing | Use |
|---|---|---|---|
| `instant` | 100ms | ease-out | Press feedback |
| `fast` | 180ms | ease-out | Hover colour/border |
| `base` | 250ms | `cubic-bezier(.2,.8,.2,1)` | Lift, open/close |
| `slow` | 450ms | `cubic-bezier(.2,.8,.2,1)` | Panels, reveals |
| `shine` | 1600ms | ease-in-out | CTA shine sweep |
| `ambient` | 18–34s | ease-in-out, alternate | Aurora, announcement bar |

- **Hover lift**: `translateY(-2px to -3px)` + shadow + glow border fade-in.
- **Reveal on scroll**: fade + 14px rise, once per element, first view only.
- Page/route transitions: View Transitions API with crossfade.
- **Never** animate layout properties (width/height/top) in loops; use transform/opacity.
- `prefers-reduced-motion: reduce` → all animations and transitions off.

---

## 9. Signature effect: CTA hover shine ✨

Every CTA and button gets a **slow light sweep on hover**.

```css
.btn { position: relative; overflow: hidden; isolation: isolate; }
.btn::after {
  content: ""; position: absolute; top: -50%; left: -75%;
  width: 50%; height: 200%; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent 0%, rgba(255,255,255,0) 30%,
              rgba(255,255,255,.55) 50%, rgba(255,255,255,0) 70%, transparent 100%);
  transform: skewX(-20deg);
}
.btn:hover::after, .btn:focus-visible::after { animation: shine 1.6s ease-in-out; }
@keyframes shine { from { left: -75%; } to { left: 130%; } }
@media (prefers-reduced-motion: reduce) { .btn::after { animation: none !important; } }
```
- Plays **once per hover** (not looping), slow and elegant.
- Disabled buttons: no shine.
- Primary CTA also shifts its gradient position on hover.

---

## 10. Components (summary spec)

### Buttons
| Variant | Look | Use |
|---|---|---|
| Primary | Navy→indigo→violet gradient, white text, shine, glow shadow on hover | One main action per view |
| Secondary | Glass background, ink text, border → navy-300 on hover, shine | Secondary actions |
| Ghost | Transparent, ink-2 text, tinted bg on hover | Toolbars, tertiary |
| Danger | Danger red, white text | Destructive actions (with confirm) |
| Gold | Gold gradient, navy text | Awards/nominations only |

Sizes: sm 32px · md 40px · lg 48px height; touch targets ≥ 44px on mobile. Icon + label gap 8px.

### Inputs
Height 40–44px, radius 12px, surface background, 1px line border; focus = 2px `navy-500` ring + 2px offset; error = danger border + message below; labels always visible (no placeholder-only).

### Cards
- **Product card** (book/article): cover (2:3), title (2 lines max), authors, Qrate badge, format icons (book / audio / summary / broadcast), capacity bar for open books. Hover: lift + glow + cover parallax 2px.
- **Stat tile** (Bento): label, big number (Montserrat 800), small icon, optional sparkline.
- **Profile card**: avatar, name, designation, institution, Qrate, follow.

### Badges and chips
Pill, `caption` text, tinted backgrounds from semantic/brand tokens. Status chips: Pending / In progress / Done / Ready / Blocked.

### Progress
- Bar: 12px track (`navy-100`), gradient fill with slow shimmer.
- Ring: conic gradient, number in the centre (Montserrat 800).
- Book capacity bar: shows pages filled / total + "space left" label.

### Navigation
- **Announcement bar** (dark navy gradient) → **header** (glass on scroll, mega menu) → content → **footer** (dark navy gradient).
- Tabs: pill group on glass; active tab = navy→violet gradient.
- Dashboards: dark navy gradient side panel with icons + labels; active item has a glowing left indicator.

### Feedback
Toasts bottom-centre (navy→violet gradient), modals on glass with dimmed backdrop, skeleton loaders shimmer softly, empty states with a short helpful line and one action.

### Icons: stroke icons only ⚠️
- **Always use outline/stroke (line) icons.** Never use graphical, filled, 3D, colourful or emoji icons (no 🎫 ⏳ ✅ etc.), and no Unicode symbols as icons (▣ ✎ ☀).
- Library: **Lucide** (ISC licence, open source), `stroke-width: 1.75`, `fill: none`, round caps/joins, sizes 16/20/24px, colour = `currentColor` (inherits text colour).
- Format icons: BookOpen (book), Headphones (audio), Sparkles (summary), Video (broadcast), Award (award), ShieldCheck (Qrate).
- UI icons: Sun / Moon (theme), Ticket, Hourglass, Zap, CircleCheck, Compass, CircleDot, Ban, Timer, TrendingDown, LayoutDashboard, PenLine, Settings, Download, Upload, RefreshCw, ArrowRight.
- Icons sit in a tinted rounded container (`tint` background, 30–36px) when used as card/tile accents.
- **Animated strokes (public website + design system only; panels keep icons still on hover, owner request):** icons "draw themselves" (stroke-dashoffset animation: ~0.5s on appear, ~0.4s on hover, snappy ease-out) when they first appear and again when their parent (button, tile, menu item, chip) is hovered. Loading states may use a slow spin. Implementation: every shape gets `pathLength="1"` so one CSS rule animates any icon (`design-system/icons.js`). Off under reduced motion.

## 10a. Alignment rules (strict)
Alignment must be pixel-perfect everywhere.
- **Icon + text:** always `display:inline-flex; align-items:center; gap:8px` (6px in chips, 10px in menu items). Never align icons with `vertical-align` or manual margins.
- **Icon containers:** `display:grid; place-items:center` with equal width and height; the icon is centred optically.
- **Icon sizes match text:** 14px icons with 12–13px text, 16px with 14px, 18px with 15–16px, 20–24px with headings.
- **Spacing** only from the 4px scale; equal gaps between siblings (use `gap`, not margins on children).
- **Grids:** cards in a row share the same height (CSS grid with `align-items:stretch`); content inside aligns to a common top edge; prices, badges and actions align on the same baseline row.
- **Numbers:** use `font-variant-numeric: tabular-nums` in stats, tables, progress and prices so digits line up.
- **Text alignment:** left-aligned by default; centre only for short hero text and empty states; never justify UI text (justify allowed only inside book pages).
- **Buttons in a group** share the same height; icon-only buttons are perfect squares.
- **Check at 360px, 768px, 1280px** and in both themes before a UI ticket is done.

### Imagery
- Book covers: real cover art; fallback = generated typographic cover on a navy aurora gradient.
- People: real photos, circular, 2px white ring (light) / navy-300 ring (dark).
- No generic stock "business people" images in Showcase zones.

---

## 11. Light and dark mode

- Default follows the OS (`prefers-color-scheme`); a toggle in the header lets users choose; the choice is remembered.
- Implement with CSS variables on `:root` and `[data-theme="dark"]` (see `tokens.css`); components never hard-code colours.
- Dark mode: deep navy background (`#050B1F`), brighter aurora blobs, glass at 55% with light borders, accent text in `navy-300`/`cyan-400`.
- The **reader** has its own themes: Light (paper white), Sepia, Dark (soft, not pure black).

---

## 12. Accessibility (must pass)

- WCAG 2.2 AA: contrast (section 3.6), visible focus on every interactive element, full keyboard support, skip-to-content link.
- Semantic HTML first; ARIA only when needed.
- All images have alt text; decorative effects are `aria-hidden`.
- Reduced motion honoured everywhere.
- Hindi: `lang="hi"` on Hindi content for correct screen-reader pronunciation.
- Forms: labels, errors announced, no colour-only meaning.

---

## 13. Do's and avoid's

**Do**
- Use tokens only; never hard-code hex values in components.
- Put text on glass or solid surfaces, not on raw gradients.
- Keep one primary CTA per view.
- Respect the Showcase / Interface / Focus zone rule.
- Test both themes and both languages.

**Avoid**
- Flat single-colour backgrounds for whole sections.
- Shine/glow on every element at once; effects must feel intentional.
- Gold outside awards/A+++.
- Words "impact factor", "peer review" (use "AI-assisted editorial review"), "Dr." titles from awards.
- Placeholder-only inputs, tiny touch targets, auto-playing sound.
- **Graphical, filled or emoji icons.** Stroke (outline) icons only.

---

## 14. Implementation notes

- `design-system/tokens.css` holds all CSS variables (light + dark). P0-T10 maps them into a Tailwind preset (`colors: { navy: { 900: 'var(--navy-900)' } }` etc.) and shadcn/ui themes.
- Components live in `packages/ui`; every component has a story/showcase on `/admin/dev/design`.
- Skills to load for UI tickets: `frontend-design`, `ui-ux-pro-max`, `taste-skill`, `impeccable`, `emil-design-eng`, `web-design-guidelines` (see `waims-skills-list.md`).

---

## 15. Panel UI (Shopify-admin-inspired) ⭐

All logged-in working areas use a **clean, simple panel style inspired by the Shopify admin**: calm grey canvas, white cards, compact left menu with outline icons, small crisp type, almost no decoration. It is *inspired by* that admin's clarity; we do not copy its brand, logo or assets. WAIMS navy stays the brand colour.

**Applies to:** author panel, institution panel, WAIMS admin, Super Admin, proofreader/assessor/media queues, `/admin/dev/*` (roadmap, design system shell).

### 15.1 Layout (base UI for every admin panel)
| Part | Spec |
|---|---|
| **Frame + sidebar** | Near-black frame (`p-frame` #0F0F10). Sidebar 248px on the frame: logo + collapse button, glass search (`/` shortcut), nav items, groups, footer with theme toggle + user. **Collapsible** to a 68px icon rail (choice remembered) |
| **Nav item** | 36px tall, radius 10px, 18px stroke icon + 14px/550 label, gap 12px, light-grey text. Hover: 6% white. **Active: 8% white + subtle top highlight.** Sub-items indented (46px) under the active item. Count pills 8% white; hidden when empty |
| **Main sheet** | **Rounded inset sheet** (radius 18px, 8px gap from the frame), grey canvas with a faint 28px grid + soft green/indigo light, scrolls independently |
| **Sheet top bar** | 56px, sticky, glass (blur 14px): round back button + breadcrumb on the left, page actions on the right (primary rightmost) |
| **Content** | Max width 1200px, 20px/28px padding; page title 24px/650 |
| **Mobile** | Sidebar becomes a slide-in drawer; sheet goes full-bleed |

### 15.2 Panel tokens (grey + green, see `design-system/tokens.css`)
| Token | Light | Dark |
|---|---|---|
| `p-frame` (sidebar/frame) | `#0F0F10` | `#0A0A0B` |
| `p-canvas` (sheet) | `#F6F6F7` | `#121212` |
| `p-surface` | `#FFFFFF` | `#1B1B1C` |
| `p-text` / `p-text-2` | `#1A1A1A` / `#616161` | `#EDEDED` / `#A3A3A3` |
| `p-primary` (main buttons) | charcoal `#303030` | off-white `#FAFAFA` (dark text) |
| `p-accent` (links, progress, active tab) | blue-700 `#1D41BD` (8.3:1) | blue-300 `#93B4FD` |
| `p-focus` (focus outline) | blue-600 `#2552E0` | blue-400 `#6090FA` |
| Glass card | white 86→62% gradient, blur 18px, white 70% border, inner top highlight | charcoal 72→55% gradient, 7% white border |

Navy/blue is the single brand colour across panels and the public website (v0.5). Green is used only for success/status.

### 15.3 Typography (panels)
- Font: **Inter** (open source, OFL), with Noto Sans Devanagari for Hindi. Montserrat stays only on the public website.
- Base size **13px** (14px for long text), line-height 1.45; weights 450 / 550 / 650.
- Page title 20px/650 · card title 14px/650 · body 13px/450 · secondary 12px · table text 13px.
- `font-variant-numeric: tabular-nums` for all numbers.

### 15.4 Components (panels)
- **Cards:** white, radius 12px, `p-shadow-card`, 16px padding (20px on larger cards); card header = title + optional action link on the right.
- **Primary button:** solid `p-primary`, white text, radius 8px, 32px tall (36px large), subtle inner top highlight; **keeps the slow shine on hover** (the only shine in panels).
- **Secondary button:** white surface, 1px `p-border`, `p-text`; hover = `p-hover`. **Plain/link button** for tertiary actions.
- **Inputs:** 32–36px, radius 8px, 1px border, focus ring navy-500.
- **Tables / index lists:** 40px rows, header row in `p-surface-2` 12px/550 grey, row hover `p-hover`, checkboxes left, bulk actions bar appears on selection.
- **Badges:** small pills (12px/550), muted fills: Pending grey, In progress amber, Done green, Ready blue, Blocked red.
- **Tabs:** underline style (2px navy-500 under active), not pills.
- **Empty states:** centred stroke icon (36px) in a soft circle, one sentence, one primary action.
- **Toasts:** small dark pill at the bottom centre.

### 15.4a Scrollbars, dropdowns and card heights
- **Scrollbars:** thin, fully rounded, no arrow buttons, transparent track; thumb = 16% ink (light) / 14% white (dark), stronger on hover. Applies to the sheet, sidebar, dropdowns, tables and code blocks. Never the default OS scrollbar.
- **Dropdowns:** never show the native select list. Use the custom panel dropdown (`design-system/panel.js`): glass trigger with chevron, near-opaque menu (94%) with a check mark on the selected option, full keyboard support.
- **Cards in a row/grid always share the same height** (grid `align-items: stretch`, no top margin on grid children); stat cards min-height 112px.

### 15.5 Effects in panels
- **No** aurora blobs, spotlight, glow borders, glass blur or gradient headings.
- **Keep:** subtle hover backgrounds, 150–200ms transitions, primary-button shine, smooth progress-bar fill. **Icons do not animate in panels.**
- Progress bars: 8px, `p-hover` track, solid navy-500 → indigo-500 fill (no shimmer).
- Light/dark toggle in the top bar.
