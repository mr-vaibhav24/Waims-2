# Plan: Editorial desk, acceptance certificates, cover studio, downloads & print-ready files

Owner idea: 2026-11-20 · Plan by Claude · Status: proposed (roadmap tickets P2-T21 … P2-T26)

This plan turns six ideas into tickets that build on what already exists:
- P2-T13 editorial workflow
- P2-T04 version history
- P2-T12 export pipeline
- P5-T08 verifiable certificates
- P7-T08 print distribution

Decisions that need the owner are marked **OWNER**.

---

## 1. Editorial desk: tiered routing, auto-assignment, admin board (P2-T21)

**Problem.** Today one editor role reviews everything and assignment is manual ("Assign to me").

**How it works**
1. **The author sends a final copy for approval.** The draft version is locked (already in P2-T13) and a **review ticket** is created, e.g. `ED-2026-000123`.
2. **The ticket is routed by work type:**

   | Work type | Stage 1 | Stage 2 |
   |---|---|---|
   | Article, research paper, white paper, chapter | Junior editor | (none) |
   | Book (individual, team, institutional) | Junior editor | Senior editor (final approval) |

   The rules are data, not code: an admin can change them in Settings, e.g. "white papers also need a senior".
3. **Auto-assignment.** When a ticket enters a stage, the system picks an editor from that stage's pool:
   - **Eligible:** the right tier, marked available (not on leave or over capacity), speaks the work's language, and matches the stream if one is set.
   - **Conflict-of-interest guard:** never the author themself, and never an editor from the same institution as the author.
   - **Least loaded wins:** open tickets weighted by size (a book counts more than an article). Ties go to whoever has waited longest since their last assignment, i.e. round-robin.
   - **Dedicated editor (enterprise):** if the client has a dedicated editor, that editor always gets it, with the pool as fallback when they're away.
4. **Admin board, like Jira.**
   - Columns: New → Junior review → Senior review → Changes requested → Approved / Rejected.
   - Each card shows the assignee, due date, SLA timer and work type. You can filter by editor, type, client or overdue.
   - **Reassign** by dragging a card to another editor or using a reassign menu, e.g. from Ram to Shyam. A reason is required and the change goes in the audit log.
   - **Workload view:** open tickets and capacity per editor, so you can see who's busy.
5. **SLAs and escalation.**
   - Each stage has a due time (e.g. articles 5 working days, books 15).
   - At 80% of the time, the editor gets a reminder.
   - When it's overdue, the admin is alerted and can reassign. Optionally it reassigns automatically (**OWNER**: auto or manual?).
6. **Enterprise point of contact (POC).** Institutions and enterprise clients can have one **dedicated editor**, plus a backup, who acts as their point of contact. All their work goes to that editor first.

**Roles (P2-T22)**
- New roles: `junior_editor` and `senior_editor`. The current `proofreader` maps to junior editor. **OWNER** must approve the RBAC change.
- **Editor profile:**
  - tier, languages, streams, weekly capacity (in weighted points), status (available, busy, on leave until a date);
  - dedicated clients;
  - performance: average turnaround and approvals versus changes requested.

## 2. Tracked edits, diff view and suggestion trail (P2-T23)

- **Editors suggest, they don't overwrite.**
  - Edits are made as *suggestions* (insertions and deletions marked in the document, like Word's track changes).
  - The author accepts or rejects each suggestion, or all of them at once.
  - Built on the existing editor (Tiptap/ProseMirror). The suggestion marks are open source.
- **Edit log:** every suggestion and decision is stored with who, when, the stage and an optional reason. The author sees the full log.
- **Compare:**
  - **Side-by-side** or **inline** diff between any two versions (P2-T04 history), e.g. "submitted v3" vs "after junior review".
  - Word-level highlighting, with links to jump to each change.
- **Ticket trail (conversation):**
  - A single thread on the ticket shows comments, suggestions, decisions and author replies.
  - The author can **counter-suggest**, e.g. "keep this sentence as it was, because…". The assigned editor sees it and gets a notification.
  - Everything stays in the ticket history for audit.

## 3. Acceptance acknowledgement certificate (P2-T24)

**What it is.** When the final approver accepts a work, the system creates an **Acceptance Certificate**:
- PDF;
- a share image (1200×627 for LinkedIn, 1080×1080 for Instagram);
- a public verification page with a QR code, reusing P5-T08 (Open Badges 3.0).

**Fields**
- title, author(s), work type, acceptance date, approving role (e.g. "Senior Editor, WAIMS");
- **WAIMS registration number**, e.g. `WAIMS-2026-BK-000123`: unique, non-guessable and verifiable;
- **ISBN** (books) and **DOI**, only when actually assigned;
- Qrate band, if confirmed;
- the verify URL.

**Delivery**
- Emailed to the author or authors (team books: every contributor gets their own).
- Downloadable from the studio, with share buttons.

**Cover seal (books)**
- An optional "Accepted by WAIMS · Reg. No." seal the author can place on the cover in the Cover Studio (§4).
- The seal is a small, standard graphic with a QR code, so readers can verify it.

**Guardrails**
- Certificates are **revocable**: the verify page then shows "revoked", e.g. after plagiarism is found later.
- The wording must not claim peer review unless the work went through it.

**OWNER decisions**
- **ISBN source:** in India, ISBNs come free from the national ISBN agency (Raja Rammohun Roy National Agency for ISBN). WAIMS would need to be registered as the publisher, and we only print an ISBN once one has actually been assigned.
- **DOI:** needs Crossref membership (paid yearly) if we want DOIs for articles.

## 4. Cover Studio (P2-T25)

**Many designs, one active**
- A book can have **many cover designs**, each with a name and version, but **one active** cover.
- You can duplicate a design, compare designs side by side, and set one active.

**Editor**
- Drag and drop to upload (JPG, PNG, WebP or PDF).
- Templates in the style guide's fonts and colours.
- Layers:
  - background image;
  - title, subtitle, author;
  - publisher logo;
  - Qrate badge and acceptance seal (optional);
  - back cover blurb, author photo and bio;
  - price and **ISBN barcode** (EAN-13 generated automatically, open-source `bwip-js`).
- Image controls: **drag to move**, **zoom slider / pinch**, **focal point** (keeps the important part visible in every crop), rotate, filters (brightness and contrast).
- Snapping guides and safe areas; text is clamped so it never runs into the trim or spine.

**Print geometry**
- Front, **spine** (width calculated from page count and paper thickness) and back, with **3 mm bleed** shown as a guide.
- Before export, a check confirms images are **≥ 300 DPI** at print size.

**Previews**
- **3D book mock-up** (rotate, light and shadow).
- **Flip-book cover:** the reader's first page uses the active front cover.
- Catalogue card and social share card.

**Outputs**
- E-book cover: 1600×2560 JPG.
- Print **full cover wrap** PDF (back, spine and front with bleed and marks).
- Thumbnails for the catalogue.

**Tech:** a canvas editor (Konva or Fabric.js, both MIT). 3D preview with CSS 3D, or three.js (MIT) if needed.

## 5. Downloads for readers (P2-T26 part A)

**Who can download**
- Per book, the author or admin turns on "Allow download".
- Free books: anyone signed in. Paid books: buyers or members.
- Paid downloads carry a **personal watermark** (buyer name and order ID, already in P2-T12).

**Formats (screen, RGB)**
- **Digital PDF:** single page (best on phones) or **landscape spread** (two pages side by side), with clickable table of contents and links.
- **EPUB:** reflowable, for e-readers (P2-T12).
- **Flip-book feel:** an "offline flip-book" HTML package is possible but easier to copy. Recommendation: offer the flip-book online only (and in the PWA, the installable web app, later), and PDF/EPUB for download. **OWNER**

## 6. Print-ready files (P2-T26 part B)

**Who:** the author, admins and a future **print partner** role. Never the public.

**Print PDF (PDF/X-4, or PDF/X-1a on request)**
- trim size from the book template;
- **3 mm bleed** on all sides;
- **crop/trim marks**, registration marks, **colour bars**;
- **slug line** outside the trim (title, ISBN, page, date, version);
- **CMYK conversion** with a standard ICC profile (FOGRA39 for Indian offset printers; GRACoL on request);
- **total ink limit**, all fonts embedded, rich-black rules, page numbers checked.

**Separate files**
- **Interior PDF** and **cover wrap PDF**, which is how printers expect them.

**Preflight report**
- DPI per image, RGB elements left over, fonts, bleed coverage, spine width.
- The download unlocks when preflight passes, or with an override plus a warning.

**Articles:** the same pipeline on A4 or US Letter, usually without bleed (option).

**Tech (all open source)**
- Paged.js (MIT) to lay out the PDF.
- Ghostscript to convert to CMYK and PDF/X. **Ghostscript is AGPL-licensed**, so it would run as a separate tool on the server, without changes. **OWNER/legal** should confirm.
- pdf-lib (MIT) for marks and the slug line.

---

## Build order and owners (one owner per ticket)

| Feature | Antigravity ticket (data, logic, jobs) | Claude ticket (screens) |
|---|---|---|
| Editor roles | P2-T22 · 8 h | P2-T22b editor team screens · 6 h |
| Editorial desk | P2-T21 engine: routing, auto-assign, SLA · 20 h | P2-T21b board, workload, reassign · 12 h |
| Tracked edits | P2-T23b edit log, trail, diff API · 8 h | P2-T23 suggestion mode, compare, trail · 16 h |
| Acceptance certificate | P2-T24 numbering, render, email, verify · 10 h | P2-T24b design, share screen, cover seal · 6 h |
| Cover Studio | P2-T25b storage, spine/DPI, render · 10 h | P2-T25 canvas editor, templates, 3D · 22 h |
| Downloads & print | P2-T26 entitlements, PDF, PDF/X, CMYK, preflight · 24 h | P2-T26b download menu, preflight screen · 6 h |
| **Total** | **80 h** | **68 h** |

Each Claude ticket starts when its Antigravity ticket is merged and the API contract is in the bridge. Antigravity queue v7 and Claude queue item 8 in `docs/TEAM.md` list the order.

## Owner decisions (all answered 2026-11-20)
1. ✅ New roles `junior_editor` and `senior_editor` approved. P2-T22 may start.
2. ✅ Overdue stage: alert the editor and admin; if nobody acts within 1 working day, auto-move to the next available editor. The admin can always override.
3. ✅ ISBN now: register WAIMS as a publisher with the Indian national ISBN agency (free). DOI later via Crossref, once article volume justifies it.
4. ✅ Flip-book stays online only (installable app later); downloads are watermarked PDF and EPUB.
5. ✅ Ghostscript (AGPL) approved as a separate, unmodified server tool for CMYK/PDF-X.
6. ✅ Default CMYK profile FOGRA39; other profiles on the printer's request.
