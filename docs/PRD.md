# WAIMS 2.0 — Product Requirements Document (PRD)

**Document Status**: Official Release Candidate  
**Target Platform**: Web (Responsive PWA / Next.js) + Microservice Worker (FastAPI) + Collab Server (Yjs/Hocuspocus)  
**Governance**: Single Source of Truth for Engineering & AI Agents  

---

## 1. Vision & Executive Summary

WAIMS 2.0 (World Academic Publishing & Monograph Suite) is a high-performance, open-access academic publishing portal built for researchers, higher education institutions, and scholarly authors. 

The platform bridges modern self-publishing ergonomics with rigorous academic peer review, original manuscript verification, cryptographic certification, and automated Indian statutory compliance (DPDP Act 2023, GST invoicing, Raja Rammohun Roy National Agency ISBNs, and CrossRef DOIs).

### Core Differentiators
1. **Academic Credibility First**: Strict COPE-style editorial workflow, 8-dimensional Qrate assessment cards, and verifiable Ed25519 cryptographic certificates.
2. **Local-First & Multi-Modal Authoring**: TipTap rich-text canvas, offline handwriting recognition (Hindi Devanagari & English), streaming voice dictation with Indian accents, and real-time collaborative editing via Yjs.
3. **Statutory & Regulatory Rigor**: Complete adherence to the Digital Personal Data Protection (DPDP) Act 2023, automatic GST SAC 9983 invoicing, and zero sample data in production.
4. **Transparent Economics**: Fixed price lists, 80% author royalties, first consultation free, and fee collection strictly *after* editorial acceptance.

---

## 2. User Personas & Roles

| Role | Primary Objectives | Key Surfaces & Permissions |
|---|---|---|
| **Reader** | Discover, read open-access research, purchase digital monographs, listen to synchronized read-along audio, submit verified reviews. | Public catalog, flip-book reader, audio player, `/verify/acceptance`. |
| **Author** | Write manuscripts, upload Word/PDF documents, design book covers, review tracked edits, sign publishing agreements, track royalties. | `/studio`, rich-text editor, Cover Studio, Print Center, Earnings dashboard. |
| **Editor (Junior / Senior)** | Review manuscript submissions, ensure originality, conduct conflict-of-interest checks, suggest tracked edits, enforce SLA deadlines. | `/admin/desk`, Editorial Desk Kanban, Editor Workload matrix. |
| **Qrate Assessor** | Evaluate research merit across 8 objective dimensions (originality, methodology, data rigor, citation grounding, etc.). | Qrate assessment checklist, score band calculator. |
| **Institution Admin** | Manage university department seats, coordinate team monographs, approve chapter submissions, export NAAC/NIRF accreditation metrics. | `/admin/institutions`, Team book manager, Profile builder. |
| **Service Consultant** | Conduct 1-on-1 consultations, assess Raw to Fine report levels, deliver polished reports, track CRM deal stages. | `/admin/consultations`, Deal pipeline, Raw to Fine quotation tool. |
| **Super Admin** | Platform governance, system health, audit log forensics, statutory DPDP queue, ISBN/DOI allocation, user role elevation. | Full `/admin` suite, DPDP requests, Settings & bar alerts. |

---

## 3. End-to-End User Funnels

### 3.1. Discovery & Reader Funnel
```mermaid
flowchart LR
    A[Public Catalog / Search] --> B[Book Detail Page PDP]
    B --> C{Entitlement}
    C -->|Free Monograph| D[Full Flip-Book Reader]
    C -->|Paid Monograph| E[Chapter 0 Sample Preview]
    E --> F[Razorpay Checkout]
    F --> D
    D --> G[Verified Review / Citation Export]
```

### 3.2. Author Publishing Funnel
```mermaid
flowchart TD
    A1[Author Drafts or Uploads .docx] --> A2[Originality & Scan Preflight]
    A2 --> A3[Editorial Desk Intake]
    A3 --> A4{Editorial Review}
    A4 -->|Revisions Needed| A5[Tracked Edits in Studio]
    A5 --> A3
    A4 -->|Accepted| A6[Qrate Assessment & Scorecard]
    A6 --> A7[Cover Studio & Print Preflight]
    A7 --> A8[Publishing Agreement & Plan Fee]
    A8 --> A9[Official ISBN & DOI Assignment]
    A9 --> A10[Live Publication on Catalog]
    A10 --> A11[Acceptance Certificate Issued]
```

---

## 4. Functional Module Specifications

### Phase 1: Foundation, Public Site & Catalog
- **Public Portal**: Responsive, WCAG 2.2 AA compliant public site including Home hero, dynamic Catalog with glass filters, Book pages, Pricing, About, Events, and Contact.
- **SEO & AEO Engine**: Dynamic XML sitemaps, robots.txt, llms.txt, Open Graph images, Google Scholar Highwire meta tags, and Schema.org JSON-LD structured data (`Book`, `Event`, `BreadcrumbList`, `FAQPage`).
- **Identity & Authentication**: Session-based auth with scrypt password hashing, brute-force rate-limiting, mandatory 2FA for staff, and DPDP cookie consent banner.

### Phase 2: Author Studio & Editorial Engine
- **TipTap Canvas**: Multi-font, multi-color ink editor with outline navigation, autosave, offline handwriting recognition, and word-level diff versioning.
- **Editorial Desk**: Kanban board with 6 columns (`new`, `junior_review`, `senior_review`, `changes_requested`, `approved`, `rejected`), automated SLA timers, and reviewer load balancing.
- **Originality & Preflight**: Automated similarity scanning, virus inspection, and formatting checks on docx/pdf uploads.
- **Cover Studio & Print**: Canvas editor with safe zones, bleed calculations, EAN-13 barcode generation, and Ghostscript CMYK PDF/X-1a rendering.

### Phase 3: Reader, Audio & Paywall
- **Flip-Book Reader**: 3D page curl, chapter navigation, deep-linking (`#p=`), and responsive text sizing.
- **Audio & Read-Along**: Forced word alignment, synchronized karaoke highlighting, server TTS fallback, and audio badge verification.
- **Paywall Gate**: Chapter 0 preview unlocked; chapters 1+ strictly protected with HTTP 402 until payment verification.

### Phase 4: Institutional Subscriptions & Accreditations
- **Campus Repository**: Multi-seat institutional accounts, team book collaborative authorship, and dean chapter sign-off.
- **Accreditation Exports**: Structured metrics exports designed for NAAC, NBA, and NIRF annual reports.

### Phase 5: Community, Events & Scheduling
- **Broadcast Studio**: Live and recorded scholarly presentations with question queues and audio summaries.
- **Event Scheduling**: Timezone-aware booking slots, Google Meet / ICS calendar sync, and conference ticket issuance.

### Phase 6: Professional Services (Raw to Fine)
- **Raw to Fine**: Tiered report polishing (Beginner, Mid, Ready) with transparent per-page rate calculators.
- **Unified Booking**: Free initial 30-minute consultation routing to expert consultants.
- **Statutory Consent**: WhatsApp updates gated strictly behind verified telephone opt-in records.

### Phase 7: AI Knowledge & Developer APIs
- **RAG Semantic Search**: Cosine vector retrieval over pgvector embeddings with grounded source citations and bounding thresholds.
- **Developer API**: Bearer token authenticated REST endpoints with rate limits and audited usage.

### Phase 8: Hardening & Governance
- **ASVS Level 2**: Complete application security compliance checklist.
- **DPDP Rights Center**: Self-service user personal data export, correction, and cryptographic tombstone erasure.

---

## 5. Non-Functional Requirements (NFRs)

1. **Performance**:
   - Largest Contentful Paint (LCP) ≤ 2.5s on mobile 4G networks.
   - Cumulative Layout Shift (CLS) ≤ 0.05.
   - Core API latency ≤ 200ms (P95) for cached catalog and reader endpoints.
2. **Security & Privacy**:
   - Fail-closed authorization model: missing secrets, unauthenticated requests, or absent entitlements default to 401/403/404/503.
   - Strict Content Security Policy (CSP) with nonce-based script loading.
   - All user-supplied HTML sanitized via `sanitizeHtml`.
3. **Availability & Resilience**:
   - Zero-dependency in-memory fallback for all singleton stores when external database is unavailable in offline development.
   - Database migrations must be 100% reversible with verified UP and DOWN scripts.

