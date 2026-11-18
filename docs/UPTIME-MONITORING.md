# WAIMS 2.0 Uptime Monitoring & Incident Alerting Runbook
**Ticket**: P0-T09 (Subtask P0-T09-S7)  
**System**: Uptime Kuma + Caddy Reverse Proxy + Multi-Channel Alerts  

---

## 1. Overview & Architecture

To achieve high availability and strict SLA monitoring for WAIMS 2.0 (`waims.org` and `staging.waims.org`), we deploy an isolated **Uptime Kuma** monitoring instance running on Docker.

```
                              ┌────────────────────────────────────────┐
                              │            Uptime Kuma                 │
                              │       (Port 3001 / status)             │
                              └───────┬────────────────┬───────────────┘
                                      │                │
                     Heartbeat Checks │                │ Alerts (Failures > 2)
                                      ▼                ▼
                 ┌─────────────────────────────┐  ┌─────────────────────────┐
                 │       Target Endpoints      │  │  Notification Channels  │
                 │ ─────────────────────────── │  │ ─────────────────────── │
                 │ • https://waims.org         │  │ • Telegram Bot Channel  │
                 │ • /api/health (Next.js)     │  │ • Email (SMTP / Mailpit)│
                 │ • /health (FastAPI Worker)  │  │ • Discord / Slack Hooks │
                 │ • https://staging.waims.org │  └─────────────────────────┘
                 │ • PostgreSQL Container 5432 │
                 └─────────────────────────────┘
```

---

## 2. Docker Deployment

Add the Uptime Kuma service definition to `/opt/waims/infra/docker-compose.uptime.yml`:

```yaml
version: '3.8'

services:
  uptime-kuma:
    image: louislam/uptime-kuma:1.23.13-alpine
    container_name: waims_uptime_kuma
    restart: unless-stopped
    volumes:
      - uptime_data:/app/data
    networks:
      - caddy_net
      - backend_net
    expose:
      - "3001"
    deploy:
      resources:
        limits:
          cpus: "0.50"
          memory: 512M

volumes:
  uptime_data:
    driver: local

networks:
  caddy_net:
    external: true
  backend_net:
    external: true
```

Start the monitor:
```bash
docker compose -f /opt/waims/infra/docker-compose.uptime.yml up -d
```

---

## 3. Caddy Reverse Proxy Routing

In `/opt/waims/infra/Caddyfile`, add the status domain block:

```caddy
status.waims.org {
    import security_headers
    reverse_proxy uptime-kuma:3001
}
```

Reload Caddy:
```bash
docker exec -i waims_caddy caddy reload --config /etc/caddy/Caddyfile
```

---

## 4. Heartbeat Monitor Configurations

Configure the following monitors in the Uptime Kuma dashboard:

### Monitor 1: Production Web Frontend
- **Type**: `HTTP(s)`
- **Name**: `WAIMS Production Web`
- **URL**: `https://waims.org`
- **Heartbeat Interval**: `60 seconds`
- **Retries**: `3` before alert
- **Expected Status Code**: `200`
- **Certificate Expiry Alert**: Yes (14 days before expiry)

### Monitor 2: Production API Health
- **Type**: `HTTP(s) - Keyword`
- **Name**: `WAIMS Production API Health`
- **URL**: `https://waims.org/api/health`
- **Heartbeat Interval**: `30 seconds`
- **Keyword**: `"status":"ok"`
- **Retries**: `2`

### Monitor 3: FastAPI AI & Audio Worker
- **Type**: `HTTP(s) - Keyword`
- **Name**: `WAIMS Audio & AI Engine`
- **URL**: `http://worker:8000/health`
- **Heartbeat Interval**: `30 seconds`
- **Keyword**: `"status":"healthy"`
- **Retries**: `2`

### Monitor 4: Staging Web Environment
- **Type**: `HTTP(s)`
- **Name**: `WAIMS Staging Web`
- **URL**: `https://staging.waims.org`
- **Heartbeat Interval**: `120 seconds`
- **Retries**: `3`

### Monitor 5: PostgreSQL Database Port
- **Type**: `TCP Port`
- **Name**: `WAIMS PostgreSQL DB`
- **Hostname**: `postgres`
- **Port**: `5432`
- **Heartbeat Interval**: `60 seconds`
- **Retries**: `2`

---

## 5. Alert Integrations

### Telegram Bot Integration
1. Create a bot with `@BotFather` and retrieve the `BOT_TOKEN`.
2. Invite bot to `@waims_incident_ops` channel and retrieve `CHAT_ID`.
3. In Uptime Kuma Settings -> Notifications -> Add Telegram:
   - **Bot Token**: `${TELEGRAM_BOT_TOKEN}`
   - **Chat ID**: `${TELEGRAM_OPS_CHAT_ID}`
   - **Send Silence / Auto Recovery**: Enabled

### Email Notification (SMTP)
- **Hostname**: `smtp.hostinger.com` (or SendGrid/Postmark)
- **Port**: `465` (SSL/TLS)
- **Username**: `alerts@waims.org`
- **Recipient**: `engineering@waims.org`, `ops@waims.org`

---

## 6. Incident Escalation & Response Protocol

| Level | Severity | Criteria | Automatic Action | Human Action |
|-------|----------|----------|------------------|--------------|
| **Sev 3** | Minor | Single health check failure | Retry in 10s | None |
| **Sev 2** | Degraded | Worker 8000 down > 1 min | Worker restart | Check worker container logs: `docker logs waims_worker --tail 100` |
| **Sev 1** | Critical | Web 3000 down > 2 min | Automated rollback via CI/CD | Investigate deployment logs, verify Postgres connection pool |
| **Sev 0** | Outage | Entire host unreachable | Ping alert to Ops team | SSH console access via Hostinger Emergency VNC, execute disaster recovery drill |

---

## 7. Disaster Recovery & Backup Verification Drill

As mandated by **P0-T09-S6**, run a monthly restore drill:

```bash
# 1. Take a fresh backup
/opt/waims/infra/scripts/backup-db.sh

# 2. Locate latest encrypted backup
LATEST_BACKUP=$(ls -t /opt/waims/backups/postgres/*.enc | head -1)

# 3. Restore to test verification DB
/opt/waims/infra/scripts/restore-db.sh "$LATEST_BACKUP" waims_drill_test

# 4. Cleanup drill database
docker exec -i waims_postgres psql -U waims_admin -c "DROP DATABASE waims_drill_test;"
```

