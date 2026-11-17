# WAIMS 2.0 — System Architecture & Data Model

> Technical architecture reference and Entity-Relationship specification for WAIMS 2.0.

---

## 1. High-Level System Architecture

```mermaid
graph TD
    Client[Web Browser / Mobile PWA] -->|HTTPS| Web[Next.js App Router (apps/web)]
    Web -->|Zod Validation| Security[Security Layer & CSP Middleware]
    Security -->|Drizzle ORM| DB[(PostgreSQL 16 + pgvector)]
    Security -->|Async REST / Jobs| Worker[Python FastAPI Worker (apps/worker)]
    Worker -->|S3 Protocol| Storage[(SeaweedFS / S3 Object Store)]
    Worker -->|Inference| AI[AI Gateway (Ollama / Cloud LLM)]
    Web -->|SMTP / 1025| Mailpit[Mailpit Email Server]
```

---

## 2. Core Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o| PROFILES : "has profile"
    USERS ||--o{ BOOKS : "authors"
    USERS ||--o{ CHAPTERS : "submits"
    USERS ||--o{ ORDERS : "places"
    INSTITUTIONS ||--o{ INSTITUTION_MEMBERS : "contains"
    USERS ||--o{ INSTITUTION_MEMBERS : "belongs to"
    
    BOOKS ||--o{ CHAPTERS : "contains"
    CHAPTERS ||--o| SUBMISSIONS : "submitted as"
    SUBMISSIONS ||--o{ REVIEW_ASSIGNMENTS : "reviewed via"
    REVIEW_ASSIGNMENTS ||--o{ REVIEW_COMMENTS : "receives"
    SUBMISSIONS ||--o| EDITORIAL_DECISIONS : "decided by"
    
    SUBMISSIONS ||--o| QRATE_ASSESSMENTS : "evaluated by"
    QRATE_ASSESSMENTS ||--o{ QRATE_SCORES : "scored across 8 dimensions"
    BOOKS ||--o| QRATE_CARDS : "displays badge"

    ORDERS ||--o| INVOICES : "generates GST invoice"
    PLANS ||--o{ ORDERS : "purchased in"
    
    USERS ||--o{ REVIEWS : "writes"
    BOOKS ||--o{ REVIEWS : "receives"
    
    USERS ||--o{ AUDIT_LOGS : "triggers actor"
```

---

## 3. Relational Schema Summary

| Table | Domain | Key Columns & Indexes | Constraints |
|---|---|---|---|
| `users` | Auth & Identity | `id (UUID)`, `email (UNIQUE)`, `role`, `two_factor_enabled` | Strict unique email, Argon2 password |
| `profiles` | Academic Directory | `user_id (FK)`, `phd_stream`, `orcid_id`, `designation` | One-to-one with user, cascade on delete |
| `books` | Publishing | `slug (UNIQUE)`, `book_type`, `capacity_pages`, `current_pages`, `isbn`, `doi` | Status flow: draft → pre_launch → published |
| `chapters` | Content | `book_id (FK)`, `author_id (FK)`, `word_count`, `page_count` | Cascade delete on parent book |
| `submissions` | Peer Review | `publication_id`, `author_id (FK)`, `status` | Immutable submission timestamps |
| `qrate_scores` | Academic Merit | `assessment_id (FK)`, `dimension`, `score (0-10)`, `evidence_quote` | 8 required rubric dimensions |
| `invoices` | Indian GST Commerce | `order_id (FK)`, `invoice_number (UNIQUE)`, `gstin`, `sac_code`, `cgst`, `sgst`, `igst` | Deterministic GST tax calculation |
| `audit_logs` | Forensics & Audit | `actor_id (FK)`, `action`, `entity_type`, `entity_id`, `created_at` | Append-only (deny UPDATE/DELETE) |
| `document_embeddings` | Semantic Search | `entity_id`, `chunk_index`, `embedding_vector` | pgvector cosine similarity index |
