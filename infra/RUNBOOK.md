# WAIMS 2.0 Hostinger VPS Server Setup & Operational Runbook

> **Ticket**: P0-T08-S5 · **Author**: Antigravity #1 (Vaibhav)  
> **Server Target**: Hostinger KVM 4 VPS (4 vCPU, 8–16 GB RAM, Ubuntu 24.04 LTS)

---

## 1. Initial Server Setup Checklist

### Step 1: Execute Automated Hardening Script
As `root` on fresh Ubuntu 24.04 LTS instance:
```bash
# Upload and execute setup script
curl -fsSL https://raw.githubusercontent.com/mr-vaibhav24/Waims-2/main/infra/scripts/setup-server.sh | bash
```

### Step 2: Verify SSH Key Access for Deploy User
From local terminal:
```bash
ssh -i ~/.ssh/id_ed25519 waims-deploy@<HOSTINGER_VPS_IP>
```
Confirm:
- Root login is refused: `ssh root@<HOSTINGER_VPS_IP>` returns `Permission denied (publickey)`.
- Password login is refused.

### Step 3: Verify Firewall Isolation
Run port scan from an external machine:
```bash
nmap -p- <HOSTINGER_VPS_IP>
```
**Acceptance Criteria**: Only ports `22`, `80`, and `443` appear open. Postgres (`5432`), Redis (`6379`), and internal apps (`3000`, `8000`) must be closed/filtered.

---

## 2. Deploying WAIMS 2.0 Stack

### Step 1: Clone Repository as Deploy User
```bash
cd /opt/waims
git clone https://github.com/mr-vaibhav24/Waims-2.git .
```

### Step 2: Configure Production Environment (`.env.production`)
Create `/opt/waims/.env.production` with secure credentials:
```bash
POSTGRES_USER=waims_admin
POSTGRES_PASSWORD=<SECURE_64_CHAR_PASSWORD>
POSTGRES_DB=waims_prod
NEXTAUTH_SECRET=<SECURE_64_CHAR_SECRET>
NEXTAUTH_URL=https://waims.org
AI_GATEWAY_TOKEN=<GATEWAY_KEY>
GITHUB_WEBHOOK_SECRET=<WEBHOOK_SECRET>
```

### Step 3: Start Services with Docker Compose
```bash
cd /opt/waims/infra
docker compose -f docker-compose.prod.yml up -d
```

### Step 4: Run Initial Database Migrations
```bash
docker compose -f docker-compose.prod.yml exec web pnpm --filter @waims/db db:migrate
```

### Step 5: Verify SSL & HTTPS
Visit `https://waims.org` and check SSL certificate (issued automatically by Let's Encrypt via Caddy).
Run SSL Labs test: `https://www.ssllabs.com/ssltest/analyze.html?d=waims.org` (Target: Grade A or A+).

---

## 3. Routine Operational Commands

| Action | Command |
|---|---|
| **View Service Status** | `docker compose -f infra/docker-compose.prod.yml ps` |
| **Inspect Live Logs** | `docker compose -f infra/docker-compose.prod.yml logs -f web` |
| **Restart Stack** | `docker compose -f infra/docker-compose.prod.yml restart` |
| **Check Pool Health** | `curl -s http://localhost:3000/api/analytics/vitals` |
| **Inspect Fail2Ban Bans** | `sudo fail2ban-client status sshd` |
| **Inspect Firewall Status** | `sudo ufw status verbose` |

---

## 4. Emergency Rollback Runbook

If a deployment fails health checks:
```bash
cd /opt/waims/infra
# Rollback to previous image tag
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d --build
```

