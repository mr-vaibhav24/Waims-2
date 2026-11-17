# WAIMS 2.0 — World Academic Publishing & Book Launch Portal

An open-source-first academic publishing platform featuring multi-role workflows, peer review, Qrate scoring, AI content gateway, and book launching.

---

## 🏗️ Architecture & Monorepo Structure

```
Waims-2/
├── apps/
│   ├── web/               # Next.js App Router (TypeScript, Tailwind, shadcn-ready)
│   └── worker/            # Python FastAPI microservice (AI gateway, Qrate, rendering)
├── packages/
│   ├── config/            # Shared base tsconfig and linter configurations
│   ├── db/                # Drizzle ORM schema, client, and migrations
│   ├── types/             # Shared Zod validation schemas & TypeScript types
│   └── ui/                # Shared React UI components (Shopify-admin panel design)
├── design-system/         # Design tokens, panel.css, and icons
├── docs/                  # Architecture, PRD, DESIGN.md, and rules
└── roadmap/               # Phase roadmap, interactive dev tracker, and CLI
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js**: >= 20 (v24 LTS recommended)
- **pnpm**: >= 9 (v12 installed)
- **Python**: >= 3.12
- **Docker**: For local Postgres & services (`P0-T03`)

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env
```

### 3. Local Infrastructure (Docker Compose)
Start PostgreSQL 16 (with pgvector), S3-compatible storage, and Mailpit:
```bash
pnpm db:up         # Start Postgres, Storage, and Mailpit in background
pnpm db:down       # Stop all services
pnpm docker:up     # Start all services including Python worker container
```
- PostgreSQL: `localhost:5432` (`waims` / `waims` on `waims_dev`)
- Mailpit Web UI: [http://localhost:8025](http://localhost:8025) (SMTP on `1025`)
- SeaweedFS S3 API: [http://localhost:9000](http://localhost:9000)

### 4. Development Mode
Run all apps and packages in parallel via Turborepo:
```bash
pnpm dev
```
- Web Application: [http://localhost:3000](http://localhost:3000)
- Python Worker: [http://localhost:8000](http://localhost:8000) (Docs at `/docs`)

---

## 🧪 Testing & Quality Assurance

Run all checks from monorepo root:
```bash
pnpm test          # Run Vitest suites across packages
pnpm lint          # Run ESLint across packages
pnpm typecheck     # Typecheck all TypeScript code
pnpm build         # Production build via Turborepo
```

Run Python worker tests:
```bash
cd apps/worker
pytest
```

---

## 🤝 Multi-Agent Protocol

All development activity follows `agents.bridge.md`:
1. Claim a ticket in §3 Claims board before starting.
2. Develop on branch `ticket-<id>-<name>`.
3. Verify all tests pass locally.
4. Tick subtasks: `node roadmap/tick.mjs <subtask-id>`.
5. Submit PR with a full QC Report for review.
