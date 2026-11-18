# WAIMS 2.0 Production DNS Records Specification

> **Ticket**: P0-T08-S4 · **Author**: Antigravity #1 (Vaibhav)  
> **Domain**: `waims.org` & `waims.co.in` · **DNS Provider**: Cloudflare / Hostinger DNS

---

## 1. Primary Domain Records (`waims.org`)

| Type | Name / Host | Target / Value | TTL | Proxy Status | Purpose |
|---|---|---|---|---|---|
| **A** | `@` | `<HOSTINGER_VPS_IP>` | Auto | Proxied (Orange Cloud) | Production Apex Domain |
| **CNAME** | `www` | `waims.org` | Auto | Proxied (Orange Cloud) | WWW Subdomain Canonical Alias |
| **A** | `staging` | `<HOSTINGER_VPS_IP>` | Auto | DNS Only / Proxied | Staging Environment |
| **A** | `api` | `<HOSTINGER_VPS_IP>` | Auto | Proxied (Orange Cloud) | Public Developer API |

---

## 2. Legacy Domain Records (`waims.co.in`)

| Type | Name / Host | Target / Value | TTL | Proxy Status | Purpose |
|---|---|---|---|---|---|
| **A** | `@` | `<HOSTINGER_VPS_IP>` | Auto | Proxied | Legacy Domain 301 Ingress |
| **CNAME** | `www` | `waims.co.in` | Auto | Proxied | Legacy WWW Subdomain |

---

## 3. Email Authentication & Deliverability Records (Mailpit / Postmark / SES)

| Type | Name / Host | Value | Purpose |
|---|---|---|---|
| **MX** | `@` | `feedback-smtp.us-east-1.amazonses.com` (Pri 10) | Incoming / Operational Mail |
| **TXT** | `@` | `v=spf1 include:_spf.google.com ~all` | Sender Policy Framework (SPF) |
| **TXT** | `_dmarc` | `v=DMARC1; p=reject; rua=mailto:dmarc@waims.org; pct=100` | DMARC Anti-Phishing Policy |
| **CNAME** | `k1._domainkey` | `k1._domainkey.waims.org` | DKIM Cryptographic Key |

