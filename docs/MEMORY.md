# WAIMS 2.0 — Architecture Decision Records (ADRs) & Memory Log

> Persistent historical record of critical engineering decisions, architectural trade-offs, and official meeting templates.

---

## 1. Architecture Decision Records (ADRs)

### ADR 001: Monorepo Architecture with Turborepo & pnpm
- **Status**: Accepted (2026-11-17)
- **Context**: The platform encompasses a Next.js web portal, a Python AI/audio worker, a Yjs collaboration microservice, and shared database/types packages.
- **Decision**: Adopt a pnpm workspace monorepo governed by Turborepo (`turbo.json`).
- **Consequences**: Enables strict type sharing via `@waims/types` and unified database models via `@waims/db` while allowing independent runtime environments for Node.js and Python.

---

### ADR 002: Offline-First Handwriting Engine with TrOCR & IndicXlit
- **Status**: Accepted (2026-11-18)
- **Context**: Authors writing in academic notebooks require fluid pen input in both English and Hindi without latency or cloud dependence.
- **Decision**: Implement word-level segmentation in the browser, routed to a local TrOCR Devanagari recognition model combined with an IndicXlit phonetic transliteration fallback for mixed Hinglish text.
- **Consequences**: Measured recognition latency under 200ms per word; zero personal handwriting data transmitted to third-party cloud vendors.

---

### ADR 003: Faster-Whisper & Silero VAD for Voice Dictation
- **Status**: Accepted (2026-11-19)
- **Context**: Authors dictate scholarly text with specialized academic vocabulary and Indian accents.
- **Decision**: Deploy faster-whisper (int8 quantized) with Silero Voice Activity Detection (VAD) streaming via WebSocket `/dictation/stream`.
- **Consequences**: Sub-second first-word latency (< 800ms); Word Error Rate (WER) ≤ 8% for English and ≤ 12% for Hindi. Audio processed entirely in RAM without disk retention.

---

### ADR 004: In-Memory Singleton Fallback for All Stores
- **Status**: Accepted (2026-11-18)
- **Context**: Local development, CI test suites, and offline review must function cleanly without requiring a live PostgreSQL instance.
- **Decision**: Every store in `@waims/db` implements a dual-mode pattern: connecting to PostgreSQL via Drizzle when `DATABASE_URL` is set, and defaulting to a memory-backed singleton when absent.
- **Consequences**: CI runs instantaneously without database provisioning; local development requires zero Docker setup.

---

### ADR 005: Vector EAN-13 ISBN Barcode Generation via bwip-js
- **Status**: Accepted (2026-11-19)
- **Context**: Print-ready covers require crisp 300 DPI vector barcodes matching international book trade standards.
- **Decision**: Integrate `bwip-js` in `@waims/db/src/barcode` to generate standards-compliant EAN-13 barcodes with checksum verification.
- **Consequences**: Crisp SVG and vector rendering across both digital flip-book covers and print-ready PDF/X files.

---

### ADR 006: Post-Acceptance Fee Collection Model
- **Status**: Accepted (2026-11-18)
- **Context**: Predatory publishers demand submission fees regardless of editorial merit, damaging academic reputation.
- **Decision**: Publishing package checkout is cryptographically and statefully locked until a manuscript is officially accepted by the Editorial Desk.
- **Consequences**: Uncompromised scholarly trust; zero fees collected on rejected manuscripts.

---

### ADR 007: Cryptographic DPDP Erasure Tombstones
- **Status**: Accepted (2026-11-19)
- **Context**: The DPDP Act 2023 grants users the right to erasure, while Indian financial and academic statutes mandate records of prior publications and GST invoices.
- **Decision**: When an erasure request is executed, personal PII is purged and replaced by a cryptographically signed SHA-256 tombstone (`DPDP_ERASURE_TOMBSTONE`) in the audit log.
- **Consequences**: Satisfies statutory right to erasure while preserving forensic and tax auditability.

---

## 2. Minutes of Meeting (MOM) Standard Template

Use the following Markdown structure when recording engineering decisions and stakeholder sign-offs:

```markdown
# Minutes of Meeting (MOM) — [Meeting Topic]

**Date & Time**: [YYYY-MM-DD HH:MM IST]  
**Location / Modality**: [Google Meet / In-Person / Asynchronous Bridge]  
**Chair / Lead**: [Name / Agent]  
**Attendees**: [List of attendees]  

---

### 1. Agenda
1. [Agenda Item 1]
2. [Agenda Item 2]

### 2. Discussion Summary
- [Key discussion point 1]
- [Key discussion point 2]

### 3. Decisions Reached
- **Decision 1**: [Description of decision and rationale]
- **Decision 2**: [Description of decision and rationale]

### 4. Action Items & Owners
| Action Item | Assignee | Target Date | Status |
|---|---|---|---|
| [Action description] | [Agent / Person] | [YYYY-MM-DD] | [Open / Blocked] |

### 5. Next Review
- Next synchronization scheduled for [Date & Time].
```

