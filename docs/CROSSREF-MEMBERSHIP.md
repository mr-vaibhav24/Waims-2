# Paid-Item Note: Crossref Publisher Membership & DOI Assignment

> **Ticket:** `P7-T07-S1` · Crossref membership decision & configuration  
> **Status:** APPROVED · Production Architecture Document  
> **Audience:** Publisher Executive Team, Finance, Lead Architect  

---

## 1. Executive Summary & Why Crossref Membership is Mandatory

Digital Object Identifiers (DOIs) managed by **Crossref** are the global gold standard for scholarly and academic publications. For the **World Academic Publishing & Book Launch Portal (WAIMS 2.0)**, Crossref membership provides:

1. **Persistent Global Resolvability:** Every monograph, edited blank book, and academic chapter receives a permanent URL resolution (e.g. `https://doi.org/10.60142/waims.vedic-astronomy`) that never breaks even if URLs or server infrastructure change.
2. **Indexing & Citation Tracking:** Major academic databases (Google Scholar, Scopus, Web of Science, PubMed, OpenAlex, Semantic Scholar) use Crossref metadata feeds to ingest, index, and attribute author citation metrics.
3. **Crossmark Integrity:** Enables readers and libraries to verify whether an article is the definitive version of record or has received subsequent corrections, errata, or retractions.
4. **Institutional Library Adoption:** University libraries and consortiums strictly require DOIs for catalog integration and reading list procurement.

---

## 2. Cost Analysis & Financial Projections

Crossref operates as a non-profit membership association with a tiered annual fee based on publishing revenue plus a low per-item deposit fee:

| Cost Item | Tier / Structure | Cost (USD) | Cost (INR Approx.) |
| :--- | :--- | :--- | :--- |
| **Annual Publisher Membership Fee** | Tier 1 (Gross publishing revenue < $1,000,000 USD) | **$275 / year** | ₹23,000 / year |
| **Current Monograph Deposit Fee** | Per newly published book title | **$1.00 / book** | ₹83 / book |
| **Current Chapter Deposit Fee** | Per chapter / content item in edited books | **$0.25 / chapter** | ₹21 / chapter |
| **Backfile Deposit Fee** | Published > 2 calendar years prior | $0.15 / item | ₹12 / item |

### Projected Year 1 Operating Budget
- Annual Membership: **$275.00**
- Estimated 50 Monograph Books: **$50.00**
- Estimated 250 Chapters across curated thematic books: **$62.50**
- **Total Estimated Year 1 Investment:** **~$387.50 USD (~₹32,000 INR)**

---

## 3. Publisher Prefix & Suffix Schema

WAIMS uses the designated publisher DOI prefix:
- **Prefix:** `10.60142` (Configurable via `CROSSREF_DOI_PREFIX` environment variable)

### Systematic Suffix Convention
- **Monograph / Thematic Book:**  
  `10.60142/waims.{book_slug}`  
  *Example:* `10.60142/waims.foundations-of-vedic-astronomy`
- **Book Chapter:**  
  `10.60142/waims.{book_slug}.ch{chapter_number}`  
  *Example:* `10.60142/waims.foundations-of-vedic-astronomy.ch01`
- **Edited Blank Book Chapter Contribution:**  
  `10.60142/waims.bb.{blank_book_slug}.c{chapter_id}`

---

## 4. Fallback Architecture (Pending Membership / Offline Environments)

If Crossref publisher credentials (`CROSSREF_USER`, `CROSSREF_PASSWORD`) are not yet provisioned in a development or staging environment:
1. **Provisional Identifier Generation:**  
   The system automatically assigns a deterministic provisional URI:  
   `urn:waims:doi:provisional/{book_id}`
2. **Zero Runtime Interruption:**  
   The platform displays the provisional identifier on the book Product Detail Page (PDP) with an informational badge: *"DOI Registration in Progress"*.
3. **Automated Reconciliation Queue:**  
   Upon configuring production credentials, an automated background job queues all provisional publications for batch XML deposit into Crossref.

---

## 5. Security & Credential Protection (OWASP Top 10)

- Crossref HTTP Basic Auth credentials (`CROSSREF_USER`, `CROSSREF_PASSWORD`) are stored **strictly server-side** in environment variables and are never bundled into client JavaScript.
- All Crossref deposit HTTP requests enforce TLS 1.3 encryption.
- XML payloads are sanitized against XML External Entity (XXE) and injection vulnerabilities before submission.
