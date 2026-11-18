# Plan: Manuscript upload → editor approval → paid publishing

Owner decision: 2026-11-21 · Plan by Claude · Status: approved model (roadmap P2-T28, P2-T28b, P2-T29, P2-T29b)
Replaces the earlier "upload already-published books" plan.

## The model in one line

**Everything on WAIMS is published by WAIMS.** Authors write in our editor or upload their own unpublished manuscript; an editor reviews it; only after approval does the author choose a publishing plan, accept the publishing agreement and pay. WAIMS then publishes it (ISBN, Qrate, flip-book, narration, certificate).

## Rules

1. **No already-published books**: not other publishers' books, not books the author published elsewhere.
2. **Raw / unpublished work only**: written in the WAIMS editor or uploaded as Word / PDF and continued in the editor.
3. **Editor approval first**: the author requests review; junior / senior editors decide (editorial desk, P2-T21).
4. **Pay only after approval**: the publishing options unlock after acceptance (as in the original Phase 2 design). Nobody pays for a rejected book.
5. **Copyright stays with the author.** The author grants WAIMS the right to publish through a **publishing agreement** accepted online at payment. The payment buys a **publishing package**, not rights.
6. **Payment never affects review or Qrate.**

## Author flow

1. **New book**: *Write a new book* or *Upload a manuscript* (Word .docx or PDF).
2. **Upload**: the file is scanned and converted into chapters in the editor (headings → chapters; scanned PDF pages read with OCR, Hindi + English). The author checks the result and keeps editing.
3. **Write and improve**: editor, AI checks, pen mode, preview flip-book (private).
4. **Request review**: the author confirms *"This is my original, unpublished work"*. Automatic checks run (below).
5. **Editorial review**: comments, tracked changes, decision (P2-T21, P2-T23).
6. **Approved → Publish step**: choose a publishing plan, read and accept the publishing agreement, pay (GST invoice).
7. **Published**: ISBN assigned, Qrate, public book page, flip-book with narration, acceptance certificate, sharing.

## How we keep already-published work out

| Check | When | What happens |
|---|---|---|
| Original-work declaration (who, when, version of wording) | Request review | Required to submit |
| ISBN detection in the manuscript text and front matter | Upload and request review | Flag for the editor |
| Similarity check against the web and the WAIMS catalogue (P2-T14) | Request review | Score and matches shown to the editor |
| Editor's judgement | Review | Final decision |
| Breach found later | Any time | Book hidden, publishing cancelled per the agreement, audited |

## What is reused

- Document import (P2-T05) for Word / PDF → editor chapters; this plan adds OCR for scanned PDFs and the upload screen.
- Similarity check (P2-T14), editorial desk (P2-T21), tracked edits (P2-T23).
- Pricing, checkout and GST invoices (P2-T18), payment adapter (P2-T17).
- Publish flow (P2-T19), Cover Studio (P2-T25), certificate (P2-T24), downloads / print (P2-T26), read-along (P3-T04).

## Tickets (one owner each)

| Feature | Antigravity (data, jobs) | Claude (screens) |
|---|---|---|
| Manuscript upload & originality checks | **P2-T28** upload API, scan, Word/PDF → chapters (extends P2-T05) + OCR, ISBN detection, declaration record, similarity on submit · 16 h | **P2-T28b** Write-or-Upload choice, upload screen with progress, imported-chapter review, declaration at submit · 8 h |
| Publishing agreement & pay-after-approval | **P2-T29** agreement (versioned text), click-accept record, publishing plans unlocked only for accepted work, payment → ISBN + publish hook, cancellation on breach · 12 h | **P2-T29b** publish step: plans, agreement view + accept, checkout, status · 6 h |

Totals: Antigravity 28 h, Claude 14 h.

## Needed from the owner

1. **Publishing agreement text**: a lawyer should review it (grant of publishing rights, territory, term, royalties, termination, originality warranty). Antigravity stores the text versioned; Claude shows it.
2. **Publishing plans and prices** (existing pricing, P2-T18).
3. **ISBN**: WAIMS registered as a publisher with the Indian ISBN agency (already agreed).
