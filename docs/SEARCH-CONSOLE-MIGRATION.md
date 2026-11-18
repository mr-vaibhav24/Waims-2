# Legacy Domain Retirement & Google Search Console Migration Guide

> **Ticket:** `P8-T06` · Old Site Retirement & Redirects (`waims.co.in` → `waims.org`)  
> **Status:** APPROVED · Production Operations Guide  
> **Audience:** DevOps, SEO Lead, Systems Administrator  

---

## 1. Migration Overview & Strategic Objectives

To retire the legacy PHP website (`waims.co.in`) without losing existing search authority, inbound backlinks, or incoming traffic, WAIMS enforces permanent HTTP 301 redirects to corresponding canonical routes on WAIMS 2.0 (`waims.org`).

### Core Objectives
1. **Preserve Organic Search Authority:** Transfer PageRank and indexing signals from legacy URLs to the new portal architecture.
2. **Prevent Broken User Experiences:** Automatically resolve obsolete query parameters and legacy file extensions (`.php`, `.html`, `.asp`).
3. **Zero Open-Redirect Risk (OWASP A01):** Prevent attackers from abusing redirects for phishing by strictly resolving from an immutable canonical whitelist.
4. **404 Telemetry & Rapid Fix Loop:** Actively monitor unmapped requests to patch missing routes within 24 hours.

---

## 2. Google Search Console "Change of Address" Procedure

Follow these sequential steps in the Google Search Console (GSC) portal:

### Step 1: Property Verification
1. Add and verify ownership of the old property: `https://waims.co.in` (via DNS TXT record or HTML verification file).
2. Add and verify ownership of the new property: `https://waims.org` (via DNS TXT record).

### Step 2: Pre-Flight 301 Redirect Check
Ensure all top 50 legacy URLs respond with HTTP 301 and the correct `Location` header pointing to `waims.org`:
```bash
curl -I https://waims.co.in/books.php
# Expected Response:
# HTTP/2 301
# location: https://waims.org/catalog
# cache-control: public, max-age=31536000, immutable
```

### Step 3: Submit Change of Address Tool
1. In the GSC navigation menu for `waims.co.in`, go to **Settings > Change of Address**.
2. Select the new validated domain: `waims.org`.
3. Run the automated pre-check (GSC verifies random 301 sample paths).
4. Click **Confirm & Submit**.

### Step 4: Submit New XML Sitemaps
1. In the `waims.org` property, submit `https://waims.org/sitemap.xml`.
2. Monitor index coverage progression weekly for the first 90 days.

---

## 3. 180-Day Domain & Server Preservation Policy

- **DNS & SSL Certificate:** Maintain DNS resolution and active TLS certificates for `waims.co.in` and `www.waims.co.in` for a minimum of **180 days** (recommended: permanent domain renewal to protect brand equity).
- **Reverse Proxy:** Keep Caddy / Cloudflare edge redirect rules active indefinitely.

