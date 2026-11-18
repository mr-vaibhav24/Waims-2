# Plan: Upload already-published books ("Bring your book")

Owner idea: 2026-11-21 · Plan by Claude · Status: proposed (roadmap P2-T28 … P2-T31)

## The idea in one line

Authors can showcase and sell books that another publisher produced (or that they made elsewhere, including Canva PDFs). They upload a PDF; WAIMS builds a 3D flip-book with page-turn sound and AI narration, shows a free preview, and after review (and a paid listing plan) the book is listed and sold. The catalogue gets a filter: **Published by WAIMS** / **Other publishers**.

## What the market does (and what we copy)

| Platform | Lesson for WAIMS |
|---|---|
| Amazon KDP, Google Play Books, Apple Books | The uploader must **hold the rights**; platforms ask for publisher, ISBN and rights territories and can request proof. Content they cannot verify is blocked. → rights declaration + ISBN + optional proof, with spot checks. |
| KDP "Look Inside", Google Books preview | Previews are a **share of the book** (about 10 %), usually from the start. → preview = first pages up to 10 %, minimum 5, maximum 15, author can pick the first chapter instead. |
| Google Play auto-narration, Apple digital narration | AI narration needs the **rights holder's opt-in** and a visible **"AI-narrated"** label. → narration consent checkbox; our spoken AI disclosure (P3) applies. |
| Issuu, FlipHTML5, Heyzine | Turn PDFs into **page images + a text layer**, so the flip-book looks exactly like the PDF and text stays searchable and readable aloud. → same pipeline. |
| Pothi, Notion Press (India) | Listing services are sold as **plans** (one-time fee and/or commission per sale) with GST invoices. → paid listing plans through our existing payments. |

## Author flow (the funnel)

1. **Start**: "New book" asks: **Write a new book** (our editor) or **Upload a published book**.
2. **Upload**: drag and drop the PDF (up to 200 MB). Cover image optional (or design it in the Cover Studio, P2-T25).
3. **Details**: title, authors, original publisher, publication year, **ISBN** (checked automatically), language, category, description, keywords.
4. **Rights**: confirm "I hold the rights to publish this edition online" and choose: *I am the publisher* / *I have the publisher's permission* (upload the letter) / *Rights reverted to me*. Optional: allow AI narration (consent).
5. **Instant preview** (no waiting): pages are processed and the author sees the flip-book and narration of the preview pages. See the decision below on who else can see it.
6. **Pricing**: free or paid (price in INR).
7. **Submit for listing**: pick a listing plan and pay. A review ticket goes to the editorial desk (P2-T21) as type **External listing**.
8. **Review**: an editor checks rights (ISBN/publisher match, duplicates, proof if asked), content policy and file quality, then approves or asks for changes.
9. **Live**: the book appears in the catalogue with an **"Other publisher"** badge, preview pages, full flip-book for buyers/free readers, narration, reviews and sharing.

## How processing works

- **Safety first**: file type and size check, virus scan (ClamAV, P2-T06), PDF sanitised (no scripts or embedded files).
- **Pages**: every page rendered to WebP images at two sizes (screen and zoom) with pdf.js / pdfium (open source).
- **Text**: the text layer is extracted for search, read-along and accessibility; scanned pages are OCR'd (Tesseract, Hindi + English).
- **Structure**: chapters from the PDF outline (bookmarks) or detected headings; the table of contents feeds the flip-book's chapter jump.
- **Narration**: Indic Parler-TTS (approved engine) reads the text per page, with word timings for highlighting; preview pages first, the rest after approval.
- **Duplicates**: a fingerprint of the text and the ISBN are compared with the catalogue to catch the same book uploaded twice or by someone else.
- **Protection**: full pages are served only to entitled readers through short-lived signed links; paid copies carry a personal watermark (P2-T12); no full-PDF download unless the author allows it (P2-T26).

## Guardrails

- A book is never in the public catalogue before review.
- Takedown process for rights complaints (Indian Copyright Act): report form, the listing is hidden while checked, decision recorded.
- AI narration only with consent and always labelled.
- Payment never affects the review or Qrate.

## Tickets (one owner each)

| Feature | Antigravity (data, jobs) | Claude (screens) |
|---|---|---|
| Ingestion | **P2-T28** upload, scan, render pages, text/OCR, chapters, ISBN check, duplicates, rights record · 24 h | **P2-T28b** "Write or Upload" choice + upload wizard (details, rights, consent) · 10 h |
| Preview + narration | **P2-T29** preview selection, page manifest, narration jobs with timings, entitlements · 14 h | **P2-T29b** image-page flip-book (3D turn, sound, depth, shadows) + narration highlight on the text layer · 12 h |
| Listing & sales | **P2-T30** listing plans + payment, review ticket type "External listing", takedown flow, audit · 14 h | **P2-T30b** listing plans + checkout, author listing dashboard, takedown form · 8 h |
| Catalogue | (uses P2-T28 fields) | **P2-T31** catalogue filter "Published by WAIMS / Other publishers", badge, PDP sections, JSON-LD publisher · 6 h |
| Cover | reuses **P2-T25b** | reuses **P2-T25** Cover Studio |

Totals: Antigravity 52 h, Claude 36 h.

## Owner decisions needed

1. **Preview before review**: who sees the instant preview? Recommended: the author (and anyone they share a private link with) at once; the public only after review. (Your idea was public without approval; the risk is someone uploading another person's book.)
2. **Preview size**: 10 % of the book, at least 5 and at most 15 pages?
3. **Listing price model**: one-time listing fee, yearly plan, or commission per sale (or a mix)? Amounts?
4. **Royalty split** on paid books listed this way.
5. **Proof of rights**: always required, or only when the editor asks (recommended: when asked, plus random checks)?
