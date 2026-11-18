# Multi-Channel Distribution Architecture: Print-On-Demand, Ebooks & Audio Platforms

> **Ticket:** `P7-T08` · Multi-Channel Distribution  
> **Status:** APPROVED · Production Architecture Document  
> **Audience:** Publishing Production, Operations, Engineering  

---

## 1. Executive Overview

WAIMS 2.0 empowers academic authors and institutions to distribute published monographs and edited volumes across global physical, digital, and audio distribution channels directly from the portal:

1. **Print-on-Demand (POD) India:** High-precision automated packaging for Indian printing partners (Repro India, Notion Press, IngramSpark affiliate) with dynamic spine calculation and print-ready PDF validation.
2. **Ebook Global Retailers:** ONIX for Books Release 3.0 XML metadata generation and validated EPUB 3 packages for Google Play Books, Amazon KDP, and Flipkart aggregators.
3. **Audiobook Distribution & AI Narration Policy:** Automated distribution to Google Play Audiobooks, Spotify, and Kobo with mandatory spoken and metadata AI disclosure tags; strict fail-closed enforcement of Audible's human-only narration prohibition.

---

## 2. Print-On-Demand (POD) Engineering Specifications (India)

### Trim Sizes & Standard Book Formats
| Format | Trim Size (Inches) | Trim Size (mm) | Typical Usage |
| :--- | :--- | :--- | :--- |
| **Royal Octavo** | 6.14 × 9.21 in | **156 × 234 mm** | Academic monographs, critical editions, textbooks |
| **Crown Quarto** | 7.44 × 9.68 in | **189 × 246 mm** | Illustrated volumes, conference proceedings |
| **Demi Octavo** | 5.50 × 8.50 in | **140 × 216 mm** | Standard non-fiction, essays, translations |
| **A5 Standard** | 5.83 × 8.27 in | **148 × 210 mm** | Institutional reports, monographs |

### Paper Stocks & Bulk Factors (Spine Calculation)
Spine width is calculated deterministically based on page count and paper caliper:
$$\text{Spine Width (mm)} = \text{Page Count} \times \text{Leaf Thickness Factor}$$

- **70 GSM Natural Cream:** $0.055\text{ mm per page}$ (standard academic book stock)
- **80 GSM Premium White:** $0.049\text{ mm per page}$ (dense bright white stock)
- **100 GSM Bond:** $0.062\text{ mm per page}$ (heavyweight archival stock)

### Bleed & Full Cover Wrap Dimensions
- **Bleed Requirement:** $3.175\text{ mm}$ ($0.125\text{ in}$) on all outer trim edges.
$$\text{Full Cover Width} = \text{Trim Width} + \text{Spine Width} + \text{Trim Width} + (2 \times \text{Bleed})$$
$$\text{Full Cover Height} = \text{Trim Height} + (2 \times \text{Bleed})$$

### Pre-Flight Validation Rules
1. **Minimum Page Count:** Perfect binding requires $\ge 24\text{ pages}$.
2. **Resolution:** Interior illustrations and cover art must meet $\ge 300\text{ DPI}$.
3. **Color Space:** CMYK color space required for physical print plates; RGB triggers automated conversion warning.
4. **Odd Page Count:** Automatically padded with blank trailing end-sheet to ensure even page leaf binding.

---

## 3. Ebook Global Distribution & ONIX 3.0 Standard

Ebook distribution uses **ONIX for Books Release 3.0**, the international publishing industry standard XML metadata specification supported by Google Play Books, Amazon KDP, and Indian wholesale aggregators.

### Core ONIX Product Blocks
- **Header:** Sender identity, timestamp, default currency (`INR`).
- **ProductIdentifier:** International Standard Book Number (ISBN-13).
- **DescriptiveDetail:** Product composition (`00`), Product form (`EA` for EPUB, `BC` for paperback), title hierarchy, contributor roles (`A01` author, `B01` editor), BISAC subject classification, and Thema international codes.
- **PublishingDetail:** Imprint, publisher name, place of publication, publishing status, and publication date.
- **ProductSupply:** Dual currency pricing ($INR$ and $USD$) with local GST/tax compliance breakdown.

---

## 4. Audiobook Platforms & AI Narration Policy

The audiobook industry maintains strict, divergent policies regarding synthetic and AI-generated narration:

| Platform | Accepts AI Narration? | Requirements & Conditions |
| :--- | :--- | :--- |
| **Google Play Audiobooks** | **YES** | Mandatory metadata tag disclosure + opening spoken AI disclosure statement. |
| **Spotify Audiobooks** | **YES** | Mandatory metadata tag disclosure + opening spoken AI disclosure statement. |
| **Kobo Writing Life** | **YES** | Mandatory metadata disclosure indicating synthesized narration. |
| **Audible / ACX** | **STRICT NO** | **Human Narration Only.** Audible policy strictly prohibits synthetic and AI voices. |

### Strict Audible Exclusion Rule (Fail-Closed)
- When `narrationType === 'ai_generated'` or `narrationType === 'hybrid'`:
  - Audible submission is **strictly blocked** with status `ineligible`.
  - The system refuses dispatch and presents the reason: *"Audible policy strictly requires 100% human-performed narration."*
- Audible dispatch is **unlocked exclusively** when narration is verified as `human_recorded`.

### Mandatory Spoken AI Disclosure
For all open platforms (Google Play, Spotify, Kobo), the first audio chapter must begin with the standardized opening statement:
> *"This audiobook was generated using WAIMS AI narration technology."*

---

## 5. Security & Secret Handling (OWASP Top 10)

- All partner API tokens, FTP/SFTP credentials, and upload keys are stored strictly in server-side environment variables and are never transmitted to client browsers.
- Multi-channel dispatch endpoints (`/api/distribution/*`) enforce rate limiting (30 requests/minute per IP) to prevent denial of service and partner quota exhaustion.

