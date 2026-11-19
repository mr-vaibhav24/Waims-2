# WAIMS 2.0 — System Architecture & Topology Map

> Technical specification, system topology, monorepo directory layout, and data flow models for WAIMS 2.0.

---

## 1. System Topology & Architecture

WAIMS 2.0 is structured as a modular TypeScript/Python monorepo managed with Turborepo and pnpm workspaces. The architecture isolates user-facing web services from computationally heavy AI, audio, and print rendering jobs.

```mermaid
flowchart TD
    subgraph Clients ["Client Surfaces"]
        B1["Desktop & Mobile Web (PWA)"]
        B2["Administrative Staff Panel (/admin)"]
        B3["Author Studio (/studio)"]
        B4["Public Catalog & Flip-Book Reader"]
    end

    subgraph Edge ["Network & Security Boundary"]
        NGINX["Reverse Proxy & TLS Termination"]
        CSP["Nonce CSP, Security Headers & CORS Guard"]
        RATELIMIT["Token-Bucket Rate Limiter"]
    end

    subgraph WebApp ["Web Application Layer (apps/web)"]
        NEXT["Next.js 15 App Router"]
        API["Route Handlers (/api/*)"]
        SESSION["Session Engine & Scrypt Auth Guard"]
    end

    subgraph CollabApp ["Collaboration Server (apps/collab)"]
        HOCUS["Hocuspocus WebSocket Server"]
        YJS["Yjs CRDT Document Synchronizer"]
    end

    subgraph WorkerApp ["Compute & AI Microservice (apps/worker)"]
        FASTAPI["FastAPI Async Worker (Python 3.11)"]
        DICT["Voice Dictation Engine (faster-whisper / Silero VAD)"]
        HW["Handwriting Engine (TrOCR + IndicXlit)"]
        PRINT["Print Preflight Pipeline (Ghostscript CMYK / FOGRA39)"]
        RAG["Embedding & Vector Pipeline (pgvector)"]
    end

    subgraph StorageLayer ["Persistence & Storage Layer"]
        PG[("PostgreSQL 16 + pgvector")]
        S3[("S3 / SeaweedFS Object Store")]
        MEM[("In-Memory Store Singleton Fallback")]
    end

    subgraph External ["External Third-Party Integrations"]
        RZP["Razorpay Payment Gateway (Test / Live)"]
        WA["WhatsApp Cloud API / Meta Graph API"]
        MAIL["SMTP Mailpit / AWS SES"]
        RRR["Raja Rammohun Roy National ISBN Agency"]
        CROSSREF["CrossRef DOI Registry"]
    end

    Clients --> Edge
    Edge --> WebApp
    Edge --> CollabApp
    WebApp --> CollabApp
    WebApp --> StorageLayer
    WebApp --> WorkerApp
    WebApp --> External
    WorkerApp --> StorageLayer
    WorkerApp --> External
```

---

## 2. Monorepo Directory Topology Map

```
C:\Users\pc7\Desktop\Waims-2
├── apps/
│   ├── web/                     # Next.js 15 App Router web application
│   │   ├── src/
│   │   │   ├── app/             # App router routes ((site), admin, studio, api)
│   │   │   ├── components/      # UI components, layout sheets, panels
│   │   │   ├── content/         # Static policy & service definitions
│   │   │   └── lib/             # Web utility helpers & client bindings
│   │   └── e2e/                 # Playwright end-to-end test suites
│   ├── worker/                  # Python 3.11 FastAPI microservice
│   │   ├── src/
│   │   │   ├── ai/              # TrOCR, IndicXlit, and faster-whisper pipelines
│   │   │   ├── routes/          # Dictation WebSocket, handwriting, print endpoints
│   │   │   └── security.py      # HMAC token verification & input sanitization
│   │   └── tests/               # Pytest suite for worker routes & models
│   └── collab/                  # Real-time collaboration microservice
│       └── src/
│           ├── index.ts         # Server entrypoint and environment initialization
│           └── server.ts        # Hocuspocus provider hooks & Yjs persistence
├── packages/
│   ├── db/                      # Core database layer, stores, and schema
│   │   ├── src/
│   │   │   ├── acceptance-certificate/  # Certificate issuance & verification engine
│   │   │   ├── barcode/                 # EAN-13 ISBN barcode generator
│   │   │   ├── cover-studio/            # Cover design store & render queue
│   │   │   ├── downloads-print/         # Digital download & watermarking store
│   │   │   ├── editorial-desk/          # Review tickets, SLA timers & load balancing
│   │   │   ├── editor-profiles/         # Editor tiers, capacities & languages
│   │   │   ├── edit-log/                # Word-level tracked edits & suggestions
│   │   │   ├── isbn-doi/                # ISBN-13 checksum validation & DOI registry
│   │   │   ├── manuscript-upload/       # Uploaded document preflight & similarity
│   │   │   ├── publish-pipeline/        # Publishing agreement & plan checkout engine
│   │   │   ├── scheduling-store/        # Availability slots, calendar sync & ICS
│   │   │   ├── screen-apis/             # Unified store for Claude's UI screens
│   │   │   ├── schema/                  # SQL migrations & Drizzle ORM definitions
│   │   │   └── index.ts                 # Store exports & DB client factory
│   ├── types/                   # Shared TypeScript definitions & Zod contracts
│   │   ├── src/
│   │   │   ├── screen-apis.ts           # Zod schemas for all client API endpoints
│   │   │   ├── isbn-doi.ts              # ISBN/DOI assignment schemas
│   │   │   ├── publish-pipeline.ts      # Publishing checkout contracts
│   │   │   └── index.ts                 # Master type exports
│   ├── ui/                      # Shared atomic UI component kit
│   │   └── src/                 # Buttons, inputs, modals, cards, badges
│   └── config/                  # Shared TypeScript and tooling configs
├── design-system/               # CSS tokens, color palettes, and panel styles
│   ├── tokens.css               # White-base, navy primary, CSS variables
│   └── panel.css                # Dark sidebar, glass cards, rounded sheets
├── docs/                        # Complete project documentation suite
│   ├── PRD.md                   # Product requirements document
│   ├── ARCHITECTURE.md          # Architecture and folder map (this file)
│   ├── RULES.md                 # Engineering standards and conventions
│   ├── SECURITY.md              # OWASP ASVS Level 2 checklist & threat model
│   ├── MEMORY.md                # Architecture decisions & meeting notes
│   ├── ROADMAP.md               # Milestone phase roadmap
│   └── onboarding/              # Guides for new developers & agents
├── roadmap/                     # Roadmap dashboard, progress tracking & server
│   ├── data/                    # Phase 0 to Phase 8 ticket definitions
│   ├── server.mjs               # Standalone local roadmap web server (:4321)
│   ├── progress-store.mjs       # Atomic ticket tick progress manager
│   └── tick.mjs                 # CLI command to record completed sub-tasks
└── scripts/                     # QA, migration, seed, and tooling utilities
    ├── qa-link-checker.mjs      # Public website link scanner
    ├── qa-structured-data-validator.mjs # JSON-LD Schema.org validator
    ├── qa-phase-regression.mjs  # Multi-phase regression test runner
    ├── github-roadmap-sync.mjs  # Idempotent GitHub issues importer
    └── github-project-setup.mjs # GitHub Project v2 configuration tool
```

---

## 3. Core Architecture Conventions

### 3.1. Store Singleton Pattern
Every in-memory store in `@waims/db` adheres to the global singleton pattern to guarantee cross-module state consistency in development without duplicate memory allocations:

```typescript
declare global {
  var __screenApisStore: ScreenApisStore | undefined;
}

export const defaultScreenApisStore = (globalThis.__screenApisStore ??= new ScreenApisStore());
```

### 3.2. Error Code Boundary Contract
Across packages and microservices, error handling must check explicit string `error.code` or message constants rather than using `instanceof`, because separate compilation bundles produce distinct prototype chains:

```typescript
// Correct:
if (err.code === 'INSUFFICIENT_ENTITLEMENT' || err.message === 'ADDON_NOT_FOUND') { ... }

// Prohibited across package boundaries:
if (err instanceof EntitlementError) { ... }
```

### 3.3. Add-Only Shared Unions
Shared unions (e.g. `AuditActionType`, export lists in `index.ts`, and FastAPI router tables) must be **add-only** to ensure backward compatibility and prevent merge conflicts across branches. The `AuditActionType` union must always terminate with exactly one semicolon.

---

## 4. Primary Data Flows

### 4.1. Manuscript Submission & Editorial Review Flow
```mermaid
sequenceDiagram
    autonumber
    actor Author
    participant Web as apps/web
    participant Store as @waims/db (DeskStore)
    participant Worker as apps/worker
    actor Editor

    Author->>Web: Uploads Manuscript (.docx / PDF)
    Web->>Worker: POST /manuscript/preflight (virus scan & hash)
    Worker-->>Web: SHA-256 Digest & Extraction Metrics
    Web->>Store: createReviewTicket(submissionId)
    Store-->>Web: Ticket #T-1004 (Stage: new)
    Web-->>Author: Submission Confirmed (Pending Desk Allocation)

    Editor->>Web: Opens /admin/desk Kanban Board
    Web->>Store: listTicketsByStage()
    Store-->>Web: Tickets grouped by column
    Editor->>Web: Assigns ticket & moves to junior_review
    Web->>Store: updateTicketStage('junior_review', editorId)
    Store->>Store: Reset SLA Due Date (+72h)
    Store-->>Web: Stage Updated & Audit Trail Appended
```

### 4.2. Publishing Agreement & Checkout Flow
```mermaid
sequenceDiagram
    autonumber
    actor Author
    participant Web as apps/web
    participant Pub as PublishPipelineStore
    participant RZP as Razorpay API

    Author->>Web: Clicks 'Publish Monograph' in Studio
    Web->>Pub: getPublishingAgreement(submissionId)
    Pub-->>Web: Terms text & Version (v1.0)
    Author->>Web: Accepts Agreement Terms
    Web->>Pub: recordAgreementAcceptance(submissionId, authorId)
    Pub-->>Web: Agreement Accepted (Unlocks Checkout)

    Author->>Web: Selects Publishing Package & Requests Checkout
    Web->>Pub: createPublishCheckout(submissionId, planType)
    Pub->>RZP: /orders/create (Amount in INR)
    RZP-->>Pub: Order ID (order_rzp_12345)
    Pub-->>Web: Checkout Payload
    Author->>RZP: Completes Payment
    RZP->>Web: POST /api/webhooks/razorpay (Signature Verified)
    Web->>Pub: markPackagePaid(submissionId, paymentId)
    Pub->>Pub: Trigger Publication & ISBN Reservation
    Pub-->>Web: Monograph Live on Catalog
```
