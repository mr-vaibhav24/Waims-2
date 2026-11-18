# Antigravity (`prisha`) work plan — single source of truth

Written by Claude, 2026-11-22. **This replaces queues v5–v9 in `docs/TEAM.md`.** Work top to bottom. Every item: branch from the latest `main` → build → self-QC checklist (`docs/TEAM.md`) → **open a PR** → post the QC REPORT and the API contract in the bridge → tick sub-tasks with `--by prisha`. Never push to `main`. Never build pages, components or styles (Claude builds every screen).

## Done and waiting for Claude's final QC + merge

| Ticket | Branch | Claude then builds |
|---|---|---|
| P2-T22 editor roles & profiles | `ticket-p2-t22-editor-roles` | P2-T22b editor team screens |
| P2-T21 editorial desk engine | `ticket-p2-t21-editorial-desk` (on top of P2-T22) | P2-T21b board, workload, my queue |

## To do, in order

| # | Ticket | What to build | Done when | Unblocks (Claude) |
|---|---|---|---|---|
| 1 | Process | From now on every branch gets a real PR (if `gh` is not signed in, post `BLOCKED: gh` so the owner signs in). Rebase on `main` before the PR. | PR links in the bridge | — |
| 2 | P3-T04 fix | Read-along API: add `timingSource: 'estimated' \| 'aligned'`; today it is `estimated`. | Contract updated | Read-along label |
| 3 | Scheduling extras | Port into the v6 scheduling store (not the old branches): event categories, publish / close, booking `.ics`, and a **staff API to set host availability** (today no host has slots, so nobody can book). Close `ticket-p5-t03-scheduling` and `ticket-p5-t05-events`. | Owner can open consultation slots; tests for timezone + double booking | Admin events + availability screens |
| 3b | Grammar fallback | The in-process fallback (`GrammarService`) misses common English misspellings ("recieve", "sentense"): add Hunspell en_IN / en_US to the fallback, like the Hindi dictionary. | Test with 20 common misspellings | Better checks when the worker is offline |
| 4 | **P2-T23b** | Edit log & suggestion trail API + version diff (word level). | Contract in bridge | P2-T23 tracked edits UI |
| 5 | **P2-T28** | Manuscript upload: .docx / PDF → editor chapters (extends P2-T05), OCR for scans, ISBN detection, original-work declaration record, similarity on request-review. | Contract in bridge | P2-T28b |
| 6 | **P2-T29** | Publishing agreement (versioned; placeholder marked `NOT FOR PRODUCTION` until the owner's lawyer text), click-accept record, plans unlock only after acceptance, payment → ISBN + publish hook, cancellation on breach. | Contract in bridge | P2-T29b |
| 7 | **P2-T24** | Acceptance certificate engine: registration number, PDF + share images, email, verify page data, revoke. ISBN only when assigned; no DOI yet. | Contract in bridge | P2-T24b |
| 8 | **P2-T25b** | Cover designs storage, upload pipeline, spine / DPI maths, render job. | Contract in bridge | P2-T25 Cover Studio |
| 9 | **P2-T26** | Downloads (entitlements, digital PDF, EPUB) + print-ready PDF/X with bleed, marks, CMYK via Ghostscript (separate process, FOGRA39), preflight. No offline flip-book. | Contract in bridge | P2-T26b |
| 10 | **P3-T03** | Real forced alignment for read-along timings (open-source aligner with a licence that allows commercial use). | `timingSource: 'aligned'` | Better highlight |
| 11 | **P2-T27b** | Handwriting engine: word-level Hindi + English, top-3 suggestions, Hunspell auto-correct, IndicXlit transliteration, measured 50-line benchmark. | Benchmark in docs | P2-T27 pen strip v2 |

Items 4 and 5 may run in parallel (different files). At most 3 open PRs at a time.

## Always

- Keep Playwright e2e specs current for every screen Claude merges; the CI audit job (axe + Lighthouse) must stay green.
- Keep the store singleton pattern (`globalThis.__name ??= new Store()`); check error **codes**, not `instanceof`, across package boundaries.
- Shared lists (`AuditActionType`, `index.ts` exports, worker router list): add only; one semicolon at the end of the union.
- No secrets, no sample data outside the dev seed, generic error messages, `sanitizeHtml` for user HTML.

## Waiting on the owner (do not block on these; keep them configurable)

- Publishing agreement text (lawyer) · publishing plan prices · WAIMS registration with the Indian ISBN agency.
