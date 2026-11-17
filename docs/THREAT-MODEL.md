# WAIMS 2.0 — Threat Model & Security Baseline

> Baseline Threat Model per **OWASP Top 10:2025** standards.
> Governs authentication, payment webhooks, peer review, and AI gateway flows.

---

## 1. System Overview & Trust Boundaries

```
[Untrusted Public Web]
        │ HTTPS / CSP
        ▼
[Next.js App Router (Edge / Server)] ──(Session Cookie)──► [Browser Session]
        │
   Internal Network
        ├── (SQL / Parameterized) ──────────► [PostgreSQL 16 + RLS]
        ├── (REST / HMAC Verified) ─────────► [FastAPI Worker]
        └── (S3 Protocol) ──────────────────► [Object Storage (SeaweedFS)]
```

---

## 2. Core Flows & Threat Matrix

### 2.1 Authentication & Session Management
- **Threats**: Credential stuffing, brute force login attempts, session fixation, token theft.
- **Controls**:
  - Sliding-window rate limiter on login endpoints (`SlidingWindowRateLimiter`).
  - Google OAuth 2.0 PKCE flow.
  - HttpOnly, Secure, SameSite=Strict session cookies.
  - Mandatory TOTP 2FA for administrative and editorial roles.

### 2.2 Payment Webhooks & Commerce
- **Threats**: Webhook replay, payload tampering, fake payment notifications, refund exploits.
- **Controls**:
  - Cryptographic HMAC signature verification on every incoming payment webhook.
  - Idempotency key tracking in PostgreSQL transactions.
  - Server-side price calculation only (never trust client amounts).

### 2.3 Peer Review & Manuscript Confidentiality
- **Threats**: IDOR access to unpublished manuscripts, anonymous reviewer deanonymization, malicious file upload (macro viruses / web shells).
- **Controls**:
  - PostgreSQL Row-Level Security (RLS) enforcing `author_id` and assigned reviewer IDs.
  - ClamAV scanning on uploaded manuscripts.
  - S3 private buckets with signed URLs expiring within 15 minutes.

### 2.4 AI Gateway & Content Pipelines
- **Threats**: Prompt injection, LLM jailbreaks, excessive quota exhaustion, secret token leakage.
- **Controls**:
  - Server-side token storage (never exposed to client browser).
  - Sanitization of user input before prompt interpolation.
  - Per-user and per-organization token rate-limiting.

---

## 3. Defense-in-Depth Controls Checklist

- [x] **A01: Broken Access Control**: Deny-by-default RBAC + RLS policies on tables.
- [x] **A02: Cryptographic Failures**: HTTPS everywhere with HSTS (preload) and Argon2 password hashing.
- [x] **A03: Supply Chain Risk**: Automated dependency audits via Google OSV and weekly Dependabot.
- [x] **A04: Insecure Design**: Centralized error handling preventing internal database error leakage.
- [x] **A05: Security Misconfiguration**: Strict CSP, frame-ancestors: 'none', X-Content-Type-Options: nosniff.
- [x] **A06: Vulnerable Components**: SAST analysis via Semgrep and Gitleaks scanning on every PR.
- [x] **A07: Identification & Auth**: OAuth 2.0 + Argon2 + 2FA on admin surfaces.
- [x] **A08: Software & Data Integrity**: Webhook HMAC signature verification and container digest pinning.
- [x] **A09: Logging & Monitoring**: Structured JSON logs (`pino`) with request IDs, append-only `audit_log`.
- [x] **A10: SSRF**: Strictly validated URLs for webhook destinations and storage proxies.
