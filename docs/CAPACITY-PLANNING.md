# WAIMS 2.0 VPS Capacity Planning & Scaling Runbook

> **Author**: Antigravity #1 (Vaibhav) · **Ticket**: P8-T02-S3  
> **Status**: Production Reference · **Target Platform**: Hostinger KVM VPS (Ubuntu 24.04 LTS)  
> **Baseline Traffic**: 50,000 MAU · **Launch Peak**: 5,000 DAU · **Concurrent Peak**: 200–300 VUs

---

## 1. Executive Summary & Hardware Sizing

WAIMS 2.0 runs a multi-service monorepo architecture:
- **Next.js 15 App Router** (Node.js runtime, SSR, Edge middleware)
- **FastAPI Python Worker** (AI inference, BGE-M3 embeddings, audio stitching, forced alignment)
- **PostgreSQL 16 + pgvector** (Relational data, full-text trigram index, vector embeddings)
- **Caddy Web Server** (Automatic TLS, reverse proxy, static asset compression, 301 redirects)

\+------------------------------------------------------------------------+
|                   Hostinger KVM 4 VPS (Single Node)                    |
|                                                                        |
|   +--------------+    +--------------+    +------------------------+   |
|   | Caddy Proxy  |--->| Next.js Web  |--->| PostgreSQL + pgvector  |   |
|   | (HTTP 301,   |    | (Port 3000)  |    | (shared_buffers 2GB)   |   |
|   |  TLS, gzip)  |    |  ~1.5 GB RAM |    |  ~3.0 GB RAM           |   |
|   +--------------+    +--------------+    +------------------------+   |
|                              |                         ^               |
|                              v                         |               |
|                       +--------------+                 |               |
|                       | Python Worker|-----------------+               |
|                       | (FastAPI)    |                                 |
|                       |  ~2.0 GB RAM |                                 |
|                       +--------------+                                 |
+------------------------------------------------------------------------+
\
---

## 2. Hostinger VPS Hardware Tiers Comparison

| Metric | KVM 2 (Entry) | KVM 4 (Launch Recommended) | KVM 8 (Growth) |
|---|---|---|---|
| **CPU Cores** | 2 vCPU | **4 vCPU** | 8 vCPU |
| **RAM** | 8 GB | **16 GB** (or 8 GB standard) | 32 GB |
| **NVMe Storage** | 100 GB | **200 GB** | 400 GB |
| **Bandwidth** | 8 TB | **16 TB** | 32 TB |
| **Cost / Month** | ~Rs. 499 | **~Rs. 899** | ~Rs. 1,699 |
| **Sustained Concurrent VUs** | ~75 VUs | **~250 VUs (p95 < 400ms)** | ~750 VUs |
| **Target Phase** | Staging / QA | **Production v1.0 Launch** | Scale (Post-Launch) |

---

## 3. Monorepo Resource Budget (KVM 4 Baseline: 4 vCPU · 8–16 GB RAM)

| Service | Memory Budget | CPU Allocation | Pool / Concurrency | Notes |
|---|---|---|---|---|
| **Next.js Web** | 1.5 – 2.0 GB | 1.5 vCPU | 20 DB connections | Node.js cluster (2 workers), LRU caching active |
| **FastAPI Worker** | 2.0 – 2.5 GB | 1.5 vCPU | 15 DB connections | BGE-M3 ONNX runtime, PyTorch CPU quantization |
| **PostgreSQL 16** | 3.0 – 4.0 GB | 1.0 vCPU | 100 max connections | shared_buffers = 2GB, effective_cache = 6GB |
| **Caddy Proxy** | 150 MB | 0.2 vCPU | N/A | TLS 1.3, zstd/gzip, static asset cache |
| **OS + Buffer Cache** | 1.5 – 2.0 GB | Residual | N/A | Linux kernel page cache, dirty page buffers |
| **Total Committed** | **~8.5 – 10.5 GB** | **4 vCPU** | **Active: ~45 conns** | **Safe headroom: ~35% on 16GB tier** |

---

## 4. Scaling Thresholds & Telemetry Triggers

Monitor the VPS via Prometheus / Node Exporter, Uptime Kuma, and /admin/performance:

### Scaling Trigger Rules

1. **CPU Usage**:
   - **Warning (Scale Prep)**: Average CPU utilization > 70% sustained for 15 minutes.
   - **Critical (Scale Action)**: Average CPU utilization > 85% sustained for 5 minutes.
   - *Action*: Upgrade VPS tier to KVM 8 or split worker service to separate container node.

2. **RAM Consumption**:
   - **Warning**: Memory usage > 80% (swapping begins).
   - **Critical**: Memory usage > 90% (OOM killer risk for Python worker).
   - *Action*: Resize PostgreSQL shared_buffers or upgrade RAM tier.

3. **Database Connection Saturation**:
   - **Warning**: Active DB connections > 75% of max_connections (75/100).
   - **Critical**: Active DB connections > 90% (queuing and timeout cascade).
   - *Action*: Increase connection pool or activate PgBouncer transaction-mode pooling.

4. **Disk NVMe Storage**:
   - **Warning**: Storage used > 75%.
   - **Critical**: Storage used > 85%.
   - *Action*: Purge old PDF export temporary builds (packages/db/src/export/temp), prune stale Docker build layers, or archive cold backups to Cloudflare R2 / S3.

---

## 5. Architectural Scaling Roadmap (When to split the Single VPS)

### Stage 1: Single Node (Launch - Current)
- All services (Next.js, Worker, Postgres, Caddy) run via Docker Compose on Hostinger KVM 4.
- Zero network latency between Web, Worker, and DB (localhost unix sockets / docker bridge).
- Total monthly infrastructure cost: < Rs. 1,000 / month.

### Stage 2: Separate Database & Storage Node (> 200,000 MAU)
- When database I/O exceeds 500 IOPS sustained:
  - Migrate PostgreSQL to a managed DB cluster or dedicated Hostinger VPS.
  - Offload uploaded media and book PDF/EPUB artifacts to S3-compatible object storage (Cloudflare R2, 0 egress fee).
  - Next.js Web and Python worker scale independently on frontend node.

### Stage 3: Multi-Node Worker Cluster (> 500,000 MAU)
- CPU-heavy AI operations (Whisper transcription, TTS generation, forced alignment) offloaded to dedicated GPU/High-CPU worker pool.
- Job queue mediated by Redis / RabbitMQ with auto-scaling worker replicas.

---

## 6. Disaster Recovery & Backup Cadence

| Item | Frequency | Destination | Retention |
|---|---|---|---|
| **PostgreSQL Logical Dump** | Daily (02:00 IST) | Encrypted Off-site Object Storage | 30 Days |
| **Transaction WAL Archives** | Continuous | Secondary Volume | 7 Days |
| **VPS Full Snapshot** | Weekly | Hostinger Automated Snapshot | 4 Weeks |
| **Media & Assets Backup** | Daily Incremental | Cloudflare R2 | Indefinite |

### Recovery Time Objective (RTO) & Recovery Point Objective (RPO)
- **RTO (Target)**: < 45 minutes to redeploy full stack from Docker Compose and restore database.
- **RPO (Target)**: < 15 minutes of potential data loss via WAL archives.