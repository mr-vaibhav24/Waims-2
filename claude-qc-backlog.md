# Claude Post-Activation QC & Art-Direction Backlog

> **Purpose**: This log tracks all tickets and screens implemented and merged directly into `main` by **Vaibhav** and **Prisha** during the owner-authorized fast-track phase.  
> **Claude's Objective**: When Claude credits are restored, Claude acts as the **Senior PM & Art Director** to inspect each screen on `localhost:3000` or `localhost:4321`, verify alignment with `docs/DESIGN.md`, test interactive edge cases, polish any visual/UX gaps, and update the status to `Verified`.

---

## Instructions for Claude
1. Checkout the latest `main` branch: `git checkout main && git pull origin main`.
2. Start the dev server: `pnpm dev`.
3. For each ticket below:
   - Navigate to the **Inspection Route**.
   - Review against the **Art-Direction & Polish Checklist**.
   - If design gaps, styling inconsistencies, or bugs are found: make adjustments directly on `main` following `docs/DESIGN.md` tokens (`p-*` classes, paper-feel surfaces, Inter typography).
   - Once satisfied, verify the ticket in the roadmap:
     ```bash
     node roadmap/tick.mjs --verify <TICKET_ID>
     ```
   - Mark the review status as `[x] Verified & Polished` below.

---

## Log of Merged Screens Awaiting Claude Review

### 1. P2-T31b: Streaming Dictation UI in Book Editor
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/studio/editor/sample-book-1`
- **Key Features Implemented**:
  - Dictation mic toggle button with pulsing AudioWorklet volume meter.
  - Live grey partial speech transcription converting to solid ink on pause.
  - Language selector chip (`Auto` / `हिन्दी` / `English`).
  - Command hints bottom sheet & explicit microphone consent modal.
- **Claude Art-Direction Checklist**:
  - [ ] Inspect mic pulsing glow animation against dark editor header.
  - [ ] Verify transition curve when partial grey text settles into editor DOM.
  - [ ] Test keyboard focus trap in consent dialog (`Esc` to dismiss).
- **Status**: `[ ] Awaiting Claude Review`

---

### 2. P2-T32b: Beautify Review UI (Tracked Changes in Tiptap)
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/studio/editor/sample-book-1`
- **Key Features Implemented**:
  - "Beautify chapter" toolbar action with shimmer loading state.
  - Diff review mode displaying AI suggestions as insertions (green) and deletions (strikethrough red).
  - Batch "Accept All" and individual suggestion accept/reject controls.
- **Claude Art-Direction Checklist**:
  - [ ] Check color contrast of green insertion and red deletion highlights on parchment background (`#FDFBF7`).
  - [ ] Verify floating review widget positioning on smaller viewports.
  - [ ] Ensure non-destructive undo restores original state cleanly.
- **Status**: `[ ] Awaiting Claude Review`

---

### 3. P3-T05: Audio Add-ons in Author Dashboard
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/studio/audio-addons`
- **Key Features Implemented**:
  - 3 voice production tiers (AI Narration ₹2,499, Human Narrator ₹9,999, Dual-Cast Audio Drama ₹24,999).
  - Voice actor audition player with inline sample previews.
  - Production add-on checkout flow & delivery timeline indicator.
- **Claude Art-Direction Checklist**:
  - [ ] Check card border and elevation harmony (`p-card solid`).
  - [ ] Test audio play/pause scrubber visual alignment on mobile viewports.
  - [ ] Review copy clarity on distribution reach guarantees.
- **Status**: `[ ] Awaiting Claude Review`

---

### 4. P3-T07: Public Reviews & Star Ratings on Book PDP
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/books/the-silent-echo` (or any sample book slug)
- **Key Features Implemented**:
  - Aggregate rating breakdown bar (1 to 5 stars) with percentage fill.
  - Verified Purchaser and Verified Reader badges.
  - "Write a Review" modal with star rating picker and review text.
  - Server action posting to `/api/reviews`.
- **Claude Art-Direction Checklist**:
  - [ ] Verify star icon visual weight (filled vs outlined) in light/dark themes.
  - [ ] Test review modal focus management and keyboard accessibility.
  - [ ] Verify review card whitespace and typography rhythm (`max-w-prose`).
- **Status**: `[ ] Awaiting Claude Review`

---

### 5. P3-T08: Audio Panel & Availability Badges
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/books/the-silent-echo`
- **Key Features Implemented**:
  - Audio edition availability pill badge on Book PDP header.
  - Sample audio preview drawer with floating mini-player dock.
  - Duration and narrator metadata card.
- **Claude Art-Direction Checklist**:
  - [ ] Verify player dock sticky positioning above mobile navigation.
  - [ ] Check waveform animation smoothness during sample playback.
  - [ ] Verify aria-label on play/pause and scrubber controls.
- **Status**: `[ ] Awaiting Claude Review`

---

### 6. P4-T04: Institution Admin Manuscript Review Desk
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/institutions/inst-001/reviews`
- **Key Features Implemented**:
  - Reorder chapters up/down with live position index updates.
  - Trim revision modal with editorial feedback capture.
  - Chapter approval buttons and Level-2 audit trail sidebar.
- **Claude Art-Direction Checklist**:
  - [ ] Review table density and readability for long chapter lists.
  - [ ] Verify audit trail timestamp formatting and badge colors.
  - [ ] Test responsive breakdown on tablet/laptop screens.
- **Status**: `[ ] Awaiting Claude Review`

---

### 7. P6-T01: Unified Consultation Booking UI
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/book` or `/services/consultation`
- **Key Features Implemented**:
  - 4 categories: Raw-to-Fine (free), Web Dev (free), Scholar (₹1,499), Demo (free).
  - Timezone selector and calendar slot grid with real-time availability.
  - First Call Free promo calculation and confirmation receipt.
- **Claude Art-Direction Checklist**:
  - [ ] Check date picker transition fluidness when switching months.
  - [ ] Review timezone dropdown formatting and mobile layout.
  - [ ] Verify confirmation modal print styling and receipt view.
- **Status**: `[ ] Awaiting Claude Review`

---

### 8. P3-T09: Author Analytics Dashboard & CSV Export
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/studio/analytics`
- **Key Features Implemented**:
  - Bento metric tiles (Views, Reads Started, Completion %, Listening min, Downloads, Shares).
  - Timeframe selector (7 days, 30 days, 90 days) with SVG trend charts.
  - Per-publication readership table with sortable columns.
  - RFC 4180 CSV export endpoint at `/studio/analytics/export?days={days}`.
  - Fail-closed A01 owner isolation (authors only see metrics from their own published books).
- **Claude Art-Direction Checklist**:
  - [ ] Inspect Bento card elevation and typography hierarchy (`p-card solid`).
  - [ ] Verify SVG curve gradient transitions in `TrendChart` across light/dark themes.
  - [ ] Review empty-state view when an author has no published books.
- **Status**: `[ ] Awaiting Claude Review`

---

### 9. P4-T07: Institution Research Dashboard & NAAC/NIRF Accreditation
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/admin/institutions/inst-001/research`
- **Key Features Implemented**:
  - Bento stat counters (Total Publications, ISBN Registered, DOI Indexed, Active Scholars, Readership, Audio min).
  - Qrate Academic Review Distribution cards (Grade A+, A, B, Under Review).
  - Filter bar by Department, Academic Year, and Publication Type (Book, Monograph, Edited Volume, Conference Proceeding).
  - Accreditation report exports:
    * NAAC Criterion 3.4 CSV Export (`/api/institutions/:id/research/export?format=naac`)
    * NIRF RPC CSV Export (`/api/institutions/:id/research/export?format=nirf`)
    * General Full Data Export (`/api/institutions/:id/research/export?format=general`)
  - Full publication table with live filters, ISBN/DOI links, and Qrate badges.
- **Claude Art-Direction Checklist**:
  - [ ] Review table layout and column widths on laptop vs large monitors.
  - [ ] Verify Qrate distribution card border colors and text contrast.
  - [ ] Check accreditation export button grouping styling.
- **Status**: `[ ] Awaiting Claude Review`

---

### 10. P4-T06: SDUI Profile Page Builder (Puck + Liquid)
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/admin/institutions/inst-tech-university-001/builder`
- **Key Features Implemented**:
  - Interactive block canvas with reordering (move up/down), selection, and deletion.
  - Allowed block library palette: Hero banner, About/Mission, Key metrics, Featured books, Scholars grid, Seminars & events, Contact desk.
  - Live side inspector with block title, subtitle, content, and CTA customization.
  - Draft mode vs. Published state management with automatic version bumping (`/api/institutions/:id/profile-builder`).
  - Strict guardrails preventing raw user script/HTML injection, conforming to design system tokens.
- **Claude Art-Direction Checklist**:
  - [ ] Inspect block hover states and active ring outlines in builder canvas.
  - [ ] Verify responsive sidebar layout on smaller screens (`lg:grid-cols-[260px_1fr_320px]`).
  - [ ] Check feedback toast animation on "Save Draft" and "Publish Live".
- **Status**: `[ ] Awaiting Claude Review`

---

### 11. P5-T09: Press Release Add-on & Public Newsroom
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/newsroom` and `/newsroom/pr-waims-monograph-2026`
- **Key Features Implemented**:
  - Public Newsroom page with wire filters ('All Wires', 'PTI', 'ANI', 'The Hindu'), search bar, and hero announcement.
  - Press release article permalink page (`/newsroom/[id]`) with publication date, target wire tags, and book link.
  - `NewsArticle` schema.org JSON-LD structured data embedded on both listing and detail pages for Google News and search crawlers.
  - Interactive "Order Press Release" modal for authors and institutions:
    * Associated book ID input, custom headline and body draft fields.
    * Target wire syndication selection (PTI, ANI, Hindu, EdexLive, Jagran).
    * Transparent pricing card: ₹4,999 + 18% GST (₹5,899 total).
    * Submits to `/api/press-releases` queued for WAIMS Editorial Review.
  - Status management endpoints (`GET /api/press-releases`, `POST /api/press-releases`, `PATCH /api/press-releases/[id]`).
- **Claude Art-Direction Checklist**:
  - [ ] Check Newsroom typography and paper-feel gradient (`from-accent/5 via-[var(--p-card-bg)] to-accent/10`).
  - [ ] Verify wire badges (`p-badge ok`, `p-badge warn`) and outlet tags styling.
  - [ ] Test modal backdrop blur and form field focus states on mobile.
- **Status**: `[ ] Awaiting Claude Review`

---

### 12. P7-T09: Journals, Periodicals & Calls for Papers (CFP) Archive
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route**: `/periodicals` and `/periodicals/journal-indic-linguistics`
- **Key Features Implemented**:
  - Public Periodicals index with tabs: 'All Periodicals', 'Peer-Reviewed Journals', 'Academic Magazines', 'Calls for Papers (CFP)'.
  - Search bar filtering by title, ISSN, and subject topics.
  - ISSN registration badges and publication frequency tags.
  - Editorial board directory and published issue archive per periodical with volume, issue number, article counts, and publication date.
  - Dedicated Call for Papers (CFP) desk with deadline tracking, topic tags, and interactive paper proposal submission modal with double-blind review disclaimer.
  - Single periodical page (`/periodicals/[id]`) with aims & scope, editorial board, active CFPs, and volume-issue archive.
  - `schema.org` Periodical structured data with publisher and ISSN tags.
  - Store & API routes: `GET /api/periodicals`, `GET /api/periodicals/cfp`, `GET /api/periodicals/[id]/issues`, `GET /api/periodicals/[id]/cfp`.
- **Claude Art-Direction Checklist**:
  - [ ] Inspect Periodicals card grid spacing and border tokens (`p-card-bg`, `p-border`).
  - [ ] Review issue archive pills and volume/issue typography contrast.
  - [ ] Check submission modal validation and feedback state.
- **Status**: `[ ] Awaiting Claude Review`

---

### 13. P2-T07b: Zero-Cost LLM Gateway (FreeLLMAPI & OmniRoute Adapters)
- **Merged By**: Vaibhav (`vaibhav`)
- **Inspection Route / Endpoint**: `GET /ai/providers`, `POST /ai/generate` (FastAPI Worker `:8000`)
- **Key Features Implemented**:
  - Generic OpenAI-compatible HTTP inference provider adapter (`apps/worker/src/ai/providers/openai_compat.py`).
  - `FreeLLMAPIProvider`: preconfigured for FreeLLMAPI proxy (`http://localhost:3001/v1`) with zero-cost models (`gemini-2.0-flash`, `gemini-1.5-flash`, `groq/llama-3.3-70b`).
  - `OmniRouteProvider`: preconfigured for OmniRoute proxy (`http://localhost:8000/v1`) with multi-endpoint routing and rate-limit recovery.
  - Zero-cost telemetry tracking: `COST_TABLE` entries mapped to `$0.00` per token.
  - Full fail-closed protection: when offline and `AI_MOCK=0`, returns 503 instead of fabricating text.
  - 16 new automated unit tests in `apps/worker/tests/test_free_llm_gateway.py` (all 159 worker tests passing).
- **Claude Art-Direction Checklist**:
  - [ ] Inspect provider selection dropdown and latency reporting in Studio Editor AI assist drawers.
  - [ ] Verify zero-cost indicator badge in Admin AI Telemetry dashboard.
- **Status**: `[ ] Awaiting Claude Review`

---

*(More screens will be appended as Vaibhav and Prisha complete and merge each remaining ticket).*
