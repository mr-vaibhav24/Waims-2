# WAIMS 2.0 — Security Policy & OWASP ASVS Level 2 Guide

> Complete security baseline, OWASP Top 10 mitigations, ASVS Level 2 compliance verification, and DPDP statutory data protection runbook.

---

## 1. Vulnerability Disclosure & Reporting

We welcome responsible security disclosures from researchers, academics, and partners.
- **Reporting Channel**: Send detailed vulnerability reports to `security@waims.org`.
- **Response SLA**: Initial triage within 24 hours; critical mitigation within 72 hours.
- **Rules of Engagement**: Do not attempt data exfiltration, service disruption (DoS), or privacy violations against real users. Test exclusively against local development environments or staging instances.

---

## 2. OWASP Top 10 Mitigation Matrix

| Vulnerability Category | Risk in Academic Publishing | WAIMS 2.0 Mitigation Architecture |
|---|---|---|
| **A01: Broken Access Control** | IDOR on unreleased chapters; authors modifying other authors' drafts. | Fail-closed RBAC (`requireUser`, `requireRole`). Resource lookup verifies ownership; unowned IDs return `404 Not Found` rather than `403` to prevent entity enumeration. |
| **A02: Cryptographic Failures** | Compromised user credentials; forged acceptance certificates. | Passwords hashed using `scrypt` with per-user cryptographic salts. Acceptance certificates signed with Ed25519 private keys; public keys verify signatures without server dependencies. |
| **A03: Injection** | SQL injection in catalog search; XSS via TipTap editor content. | Strict parameterized queries via Drizzle ORM and Postgres client. User HTML sanitized using `sanitizeHtml` with strict tag and attribute allowlists. |
| **A04: Insecure Design** | Unpaid publication of monographs; fee bypass before agreement. | Publication flow enforces state preconditions: `accepted_by_desk` -> `agreement_signed` -> `paid_verified`. Razorpay webhooks verify SHA-256 HMAC signatures. |
| **A05: Security Misconfiguration** | Information disclosure via error stack traces; missing CSP headers. | Nonce-based Content Security Policy (`strict-dynamic`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`. Generic error messages returned to clients. |
| **A06: Vulnerable Components** | Malicious packages in supply chain. | Pnpm lockfile integrity verification in CI. Every GitHub Action is pinned to an immutable 40-character commit SHA. |
| **A07: Authentication Failures** | Brute force password guessing; session hijacking. | 5-attempt login rate limiter with exponential lockout. Sessions stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies. Mandatory 2FA for staff roles. |
| **A08: Software & Data Integrity** | Tampered manuscript uploads; manipulated print PDFs. | SHA-256 preflight digests computed immediately upon upload. File extension and magic byte verification on all binary payloads. |
| **A09: Logging & Monitoring** | Undetected unauthorized role changes or administrative overrides. | Append-only `audit_logs` store recording actor ID, action type, IP address, and timestamp. Audit records cannot be modified or deleted via API. |
| **A10: SSRF** | Cover Studio fetching malicious external image URLs. | Image URL allowlists strictly limited to verified CDNs. Outbound HTTP requests block loopback (`127.0.0.1`), metadata services (`169.254.169.254`), and private subnets (`RFC 1918`). |

---

## 3. OWASP ASVS Level 2 Verification Checklist

### V1: Architecture, Design & Threat Modeling
- [x] Fail-closed access control enforced across all API endpoints.
- [x] Clear network separation between web UI (`apps/web`), worker (`apps/worker`), and collaboration server (`apps/collab`).
- [x] Threat model documented covering author intellectual property theft, fee evasion, and identity impersonation.

### V2: Authentication Verification
- [x] Minimum password length of 8 characters enforced with entropy checks.
- [x] Password storage uses scrypt/Argon2id with individual salt parameters.
- [x] Re-authentication required prior to critical actions (changing email, deleting account, or requesting DPDP erasure).

### V3: Session Management
- [x] Session tokens are cryptographically random strings with ≥ 128 bits of entropy.
- [x] Session invalidated immediately upon logout or password reset.
- [x] Session cookies flagged with `HttpOnly`, `Secure`, and `SameSite=Lax`.

### V4: Access Control
- [x] Every mutating API route checks user role and resource ownership.
- [x] Horizontal privilege escalation prevented by binding queries to authenticated `userId`.
- [x] Vertical privilege escalation blocked: only `super_admin` can promote staff members.

### V5: Cryptography
- [x] Modern cipher suites enforced on TLS (TLS 1.2+).
- [x] Zero hard-coded encryption keys or secrets in source code.
- [x] Acceptance certificates verified using Ed25519 public key cryptography.

---

## 4. Statutory DPDP Compliance Runbook

The **Digital Personal Data Protection Act (DPDP) 2023** governs all personal data processing on WAIMS 2.0:

1. **Right to Access (Section 11)**:
   - Users can request a complete machine-readable JSON export of their profile, drafts, manuscripts, and consent history via `/api/dpdp/export`.
2. **Right to Correction & Erasure (Section 12)**:
   - **Correction**: Real-time updates to name, affiliation, and academic identifiers via `/api/dpdp/correct`.
   - **Erasure**: When an author or reader requests deletion, personal identifiers are anonymized, sessions revoked, and an immutable cryptographic tombstone record (`DPDP_ERASURE_TOMBSTONE`) is committed to the audit store.
   - Statutory exception: Published scholarly works, ISBN records, and GST tax invoices are retained in accordance with Indian legal retention mandates.
3. **Consent Management (Section 6)**:
   - Notice given in clear, plain language with Hindi localization.
   - User IP addresses hashed with `DPDP_IP_SALT` (environment secret with ≥ 16 characters).
   - WhatsApp and promotional communications require explicit opt-in checkboxes; pre-ticked boxes are strictly prohibited.
4. **Data Protection Officer (DPO) Contact**:
   - Inquiries or statutory grievances: `grievance-officer@waims.org`.

