# Phase Backends API Contracts & Specification (Task S14)

**Scope:** Backends and HTTP API contracts for later phase screens (`P4-T06`, `P4-T07`, `P5-T04`, `P5-T09`, `P6-T05`, `P7-T09`).  
**Author:** Antigravity (key: `prisha`)  
**Target Consumer:** Claude (Lane B UI/UX) & Super Admin / Public Consumers.  
**Compliance:** OWASP Top 10 A01 (Broken Access Control deny-by-default), A05 (Security Misconfiguration/Sanitization), DPDP 2023.

---

## 1. P4-T06 · SDUI Profile Page Builder

### Purpose
Allows institutions and verified authors to build, preview, publish, and rollback their public profile front page using Puck editor JSON blocks under strict guardrails.

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/institutions/:id/profile-builder` | `institution_admin` / Owner | Returns draft profile builder data or 404 if unconfigured |
| `POST` | `/api/institutions/:id/profile-builder` | `institution_admin` / Owner | Saves draft Puck blocks subject to guardrails validation |
| `POST` | `/api/institutions/:id/profile-builder/publish` | `institution_admin` / Owner | Validates guardrails, snapshots version, increments version number, marks published |
| `GET` | `/api/institutions/:id/profile-builder/versions` | `institution_admin` / Owner | Lists all historical published version snapshots |
| `POST` | `/api/institutions/:id/profile-builder/rollback` | `institution_admin` / Owner | Restores Puck blocks from specified historical version |

### Guardrails
1. **Allowed Block Types Only:** `hero`, `about`, `stats`, `featured_books`, `scholars_grid`, `events`, `contact`, `rich_text`, `gallery`. Disallowed block types are rejected with HTTP 400.
2. **Strict Sanitization:** Rejects raw executable tags (`<script>`, `<iframe>`, `javascript:`, `onload=`, `onerror=`) with HTTP 400 `Guardrail violation`.
3. **No Unsanitized HTML/JS from Users:** Design token classes only (`p-*`, `@waims/ui`).

### Request & Response Examples
**`POST /api/institutions/:id/profile-builder/publish` Request:**
```json
{
  "publishedBy": "admin-user-42",
  "changelog": "Official 2026 Academic Research Portal Launch"
}
```

**Response (HTTP 200 OK):**
```json
{
  "ok": true,
  "data": {
    "institutionId": "inst-iitd",
    "version": 2,
    "puckBlocks": {
      "root": { "title": "IIT Delhi Scholarly Repository" },
      "hero": { "type": "hero", "title": "Centre of Excellence in AI & Quantum" },
      "stats": { "type": "stats", "publicationsCount": 450 }
    },
    "published": true,
    "versions": [
      {
        "version": 1,
        "puckBlocks": { ... },
        "publishedAt": "2026-11-19T11:30:00.000Z",
        "publishedBy": "admin-user-42",
        "changelog": "Initial draft snapshot"
      }
    ],
    "updatedAt": "2026-11-19T11:32:00.000Z"
  }
}
```

---

## 2. P4-T07 · Institution Research Dashboard & Exports

### Purpose
Aggregates research output, citations, Qrate band distribution, and generates NAAC Criterion 3 / NBA / NIRF formatted documentation exports.

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/institutions/:id/research/metrics` | `institution_admin` / Staff | Returns summary research output, open-access ratio, citations, by-dept, by-year metrics |
| `GET` | `/api/institutions/:id/research/export?format=csv` | `institution_admin` / Staff | Downloads standard CSV formatted for NAAC Criterion 3 and NIRF submissions |

### Metrics Response (HTTP 200 OK)
```json
{
  "ok": true,
  "metrics": {
    "institutionId": "inst-iitd",
    "institutionName": "Institution inst-iitd",
    "totalPublications": 3,
    "totalCitations": 69,
    "averageQrateScore": 88.7,
    "openAccessCount": 2,
    "openAccessRatio": 0.67,
    "facultyScholarsCount": 12,
    "activeProjectsCount": 4,
    "byDepartment": [
      { "department": "Computer Science & Engineering", "count": 1 },
      { "department": "Biotechnology", "count": 1 },
      { "department": "Humanities & Social Sciences", "count": 1 }
    ],
    "byYear": [
      { "year": 2026, "count": 1 },
      { "year": 2025, "count": 1 },
      { "year": 2024, "count": 1 }
    ],
    "qrateDistribution": {
      "A+++": 1,
      "A+": 1,
      "A": 1
    },
    "generatedAt": "2026-11-19T11:35:00.000Z"
  }
}
```

### Export CSV Format
- Header: `Content-Type: text/csv; charset=utf-8`
- Header: `Content-Disposition: attachment; filename="research_report_naac_criterion3_{id}.csv"`
- Columns: `Sl No, Title, Authors, Department, Publication Type, Identifier, DOI, Year, Qrate Score, Qrate Band, Open Access, Citations`

---

## 3. P5-T04 · Broadcasts Media Upload & Audio Summary

### Purpose
Enables media team to attach recorded interview video links, YouTube embeds, timestamped chapters, transcripts, and AI-generated audio summaries.

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/broadcasts/:id/media` | Public / Reader / Staff | Retrieves recorded media, video links, transcript, chapters, audio summary |
| `POST` | `/api/broadcasts/:id/media` | `broadcast_media` / Staff | Uploads video media metadata and attaches generated audio summary |

### Payload Schema
```json
{
  "videoUrl": "https://cdn.waims.org/broadcasts/bcast-88/master.mp4",
  "youtubeUrl": "https://youtube.com/watch?v=sample88",
  "durationSeconds": 1500,
  "transcript": "Full transcript of broadcast interview exploring renewable materials.",
  "chapters": [
    { "timeSeconds": 0, "title": "Opening Remarks & Book Context" },
    { "timeSeconds": 450, "title": "Catalytic Syntheses in Green Chemistry" }
  ],
  "audioSummaryUrl": "https://cdn.waims.org/broadcasts/bcast-88/summary.mp3",
  "audioSummaryDurationSeconds": 120,
  "keyTakeaways": [
    "Bio-polymers replace synthetic packaging with 40% cost reduction",
    "Scalable continuous flow catalysis demonstrated"
  ],
  "status": "ready"
}
```

---

## 4. P5-T09 · Press Release Add-on Order Flow & Newsroom

### Purpose
Supports ordering press releases from the add-on catalogue, editor review workflow (`under_review` -> `approved` -> `distributed`), and indexable NewsArticle JSON-LD schema generation for Google Newsroom SEO.

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/press-releases` | Any user / Staff | Lists press releases (filterable by `bookId`, `status`) |
| `POST` | `/api/press-releases` | Author / Staff | Creates draft press release |
| `POST` | `/api/press-releases/order` | Author / Billing | Orders press release add-on via payment adapter (status set to `ordered`) |
| `GET` | `/api/press-releases/:id` | Public / Author | Returns press release detail with canonical `NewsArticle` JSON-LD schema |
| `PATCH` | `/api/press-releases/:id/status` | `editor` / Staff | Updates status (`under_review`, `approved`, `distributed`) with notes |

### NewsArticle JSON-LD Metadata Example
```json
{
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  "headline": "Global Monograph Launch Announced by WAIMS Press",
  "description": "Comprehensive scholarly study unveiled for global distribution and open-access repositories.",
  "datePublished": "2026-11-19T11:30:00.000Z",
  "dateModified": "2026-11-19T11:35:00.000Z",
  "mainEntityOfPage": {
    "@type": "WebPage",
    "@id": "https://waims.org/newsroom/releases/pr-e2e-1"
  },
  "author": {
    "@type": "Organization",
    "name": "WAIMS Press Wire"
  },
  "publisher": {
    "@type": "Organization",
    "name": "WAIMS 2.0 Academic Publishing",
    "logo": {
      "@type": "ImageObject",
      "url": "https://waims.org/assets/logo.png"
    }
  }
}
```

---

## 5. P6-T05 · Copyright Add-on Order & Tracking

### Purpose
Allows published authors to order copyright assistance, complete document verification checklist, track filing through ROC diary numbers, and access certificates.

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/copyright/:bookId` | Author / Staff | Returns copyright registration status, ROC diary number, checklist, and disclaimer |
| `POST` | `/api/copyright/:bookId` | Author / Staff | Submits copyright registration request; initializes ROC diary number |
| `PATCH` | `/api/copyright/:bookId` | Staff / Admin | Updates tracking status (`submitted` -> `filed` -> `under_process` -> `registered`), diary number, certificate |

### Required Disclaimer (Hard Requirement)
> *"WAIMS assists with registration; all copyright remains exclusively with the author."*

### Checklist Structure
- `authorNoc`: Author No-Objection Certificate confirmed
- `manuscriptCopy`: Final published manuscript copy archived
- `idProof`: Government identity proof verified
- `powerOfAttorney`: Author authorization on record

---

## 6. P7-T09 · Journal & Magazine Content Types (Issues & CFP)

### Purpose
Treats periodicals and journals as first-class catalog types with volume/issue hierarchies, article indices, ISSN assignment, and Calls for Papers (CFP).

### Endpoints
| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/periodicals/:id/issues` | Public / Reader | Lists published and draft issues for a periodical |
| `POST` | `/api/periodicals/:id/issues` | `editor` / Staff | Creates an issue with volume, issueNumber, title, theme, articles list |
| `GET` | `/api/periodicals/:id/cfp` | Public / Author | Lists open Calls for Papers |
| `POST` | `/api/periodicals/:id/cfp` | `editor` / Staff | Creates a Call for Papers with topics, deadline, guidelines |
| `GET / POST` | `/api/journals/:id/issues` | Same as periodicals | Route alias for journals |
| `GET / POST` | `/api/journals/:id/cfp` | Same as periodicals | Route alias for journals |

### Issue Article Item Schema
```json
{
  "volume": 8,
  "issueNumber": 2,
  "title": "Special Issue on Plant Genomics",
  "theme": "CRISPR Agronomic Innovations",
  "publicationDate": "2026-11-20",
  "issn": "1234-5678",
  "articles": [
    {
      "title": "Transcriptomic Analysis of Drought Resistance in Millets",
      "authors": ["Dr. P. Deshmukh", "A. Sharma"],
      "doi": "10.1000/182/bio-01",
      "pages": "12-34"
    }
  ],
  "status": "published"
}
```
