# Digital Personal Data Protection (DPDP) Act Compliance Manual

> **Ticket:** `P8-T04` · DPDP Compliance Pass (May 2027 Obligations)  
> **Status:** APPROVED · Production Policy & Technical Architecture Document  
> **Audience:** Data Protection Officer (DPO), Legal Counsel, Engineering Team  

---

## 1. Statutory Scope & Legislative Framework

The **Digital Personal Data Protection Act, 2023 (DPDP Act)** and subsequent Rules govern all digital personal data processed by the **World Academic Publishing & Book Launch Portal (WAIMS 2.0)** within India or in connection with offering goods/services to data principals in India.

### 8 Fundamental DPDP Principles
1. **Notice Before Consent (Section 5):** Clear, itemized notice in plain language (accessible in English and Scheduled Languages such as Hindi) prior to collecting consent.
2. **Verifiable Consent (Section 6):** Free, specific, informed, unconditional, and unambiguous consent with affirmative action.
3. **Purpose Limitation (Section 7):** Data used strictly for specified academic and portal functions.
4. **Data Minimisation (Section 8(1)):** Collecting only the minimum personal data strictly necessary.
5. **Accuracy & Completeness (Section 8(2)):** Ensuring data principal information is up-to-date and rectifiable.
6. **Storage Limitation & Retention (Section 8(7)):** Irreversible erasure or anonymisation once the specified purpose is fulfilled or consent is withdrawn.
7. **Security Safeguards (Section 8(5)):** Reasonable security safeguards to prevent personal data breaches (OWASP Top 10, encryption in transit and at rest).
8. **Accountability & Rights (Sections 11–14):** Enforcing the right to access, right to correction, right to erasure, and right of grievance redressal with a dedicated Data Protection Officer (DPO).

---

## 2. Specified Processing Activities & Itemized Notice Matrix

WAIMS operates under five defined, non-bundled processing purposes:

| Purpose ID | Processing Activity | Data Categories Processed | Legal Basis | Consent Withdrawal Impact |
| :--- | :--- | :--- | :--- | :--- |
| `academic_publishing` | Author identity, manuscript review, and publishing record | Name, affiliation, ORCID, email, manuscript text | Contractual / Legitimate Use | Non-retractable for public record of scholarship |
| `ai_features` | Personalized recommendations, RAG assistant, and TTS | Reading telemetry, search queries, book notes | Explicit Consent (Opt-In) | Immediate purge from vector indexes & telemetry feeds |
| `newsletters_updates` | Academic calls for papers, book launches, portal updates | Email address, thematic interests | Explicit Consent | Instant unsubscription from outbound mail queues |
| `analytics_telemetry` | Portal performance, aggregated error tracking | IP address hash, browser user-agent, session duration | Legitimate Purpose | Replaced with anonymized telemetry |
| `third_party_distribution` | Metadata syndication to Crossref, Google Scholar, POD partners | Author name, affiliation, ORCID, book metadata | Contractual / Explicit Consent | Historical syndication retained by partner repositories |

---

## 3. Verifiable Consent & Minor Protection (Section 9)

### Minor Protection Protocol
- WAIMS enforces age verification upon registration.
- For data principals below the age of 18:
  - **Parental / Guardian Consent:** Must provide verified guardian authorization.
  - **Zero Behavioral Tracking:** Targeted advertising, behavioral profiling, and tracking of children are strictly disabled system-wide.

### Tamper-Evident Consent Record Schema
Every consent event is stored with non-repudiation metadata:
```json
{
  "id": "cons_01j7x8a9",
  "userId": "usr_99812",
  "purpose": "ai_features",
  "consented": true,
  "timestamp": "2026-11-18T05:40:00Z",
  "ipAddressHash": "sha256(203.0.113.19 + salt)",
  "noticeVersion": "v1.0-2026",
  "parentalConsent": false,
  "withdrawnAt": null
}
```

---

## 4. Data Principal Rights Fulfillment Engine

### 1. Right to Access (Summary of Personal Data)
- Principals can request an export of all personal data held by WAIMS.
- Delivered as a structured JSON summary within 72 hours via `/api/dpdp/rights`.

### 2. Right to Correction & Updating
- Allows principals to correct outdated contact details, institutional affiliations, or author bios.

### 3. Right to Erasure ("Right to Be Forgotten")
- Upon verified erasure request:
  - Account, sessions, reading history, and AI telemetry are permanently scrubbed.
  - An irreversible SHA-256 audit tombstone is logged in the compliance registry.
  - **Statutory Retention Exception:** Tax invoices (GST compliance under Indian law) are retained for 7 years in cold storage stripped of all non-billing PII.

---

## 5. Data Protection Officer (DPO) & Grievance Redressal

- **Designated DPO:** Data Protection Officer, WAIMS Academic Press
- **Contact:** `dpo@waims.org` / `grievance@waims.org`
- **Address:** DPO Secretariat, WAIMS Academic Portal, Varanasi, UP, India
- **Statutory Resolution Window:** All data principal grievances must be resolved within **7 business days**.

