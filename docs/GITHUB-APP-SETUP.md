# GitHub App Configuration & Integration Setup (WAIMS 2.0)

> **Ticket**: P0-T11-S1 · **Author**: Antigravity #1 (Vaibhav)  
> **Security Baseline**: Server-side credentials only (zero browser token exposure, OWASP A04/A07)

---

## 1. Overview

WAIMS 2.0 requires bidirectional synchronization with GitHub to power the live Roadmap tracker, pull request monitoring, continuous integration status badges, and administrative actions (triggering builds, submitting suggestions as GitHub issues, and gated PR merges).

To adhere to the principle of least privilege, we use a dedicated **GitHub App** rather than personal access tokens (PATs).

---

## 2. GitHub App Permissions Matrix

| Resource | Permission Level | Required Reason |
|---|---|---|
| **Repository Issues** | **Read & Write** | Read issues/labels for roadmap sync; create issues from user suggestions |
| **Pull Requests** | **Read & Write** | Read PR review status; create PRs and perform gated merges |
| **Commit Statuses / Checks** | **Read-only** | Verify CI test and security scan status before gated merge |
| **Projects (v2)** | **Read-only** | Read custom roadmap fields (phase, lane, priority, estimate) |
| **Repository Contents** | **Read-only** | Read branch names and commit hashes for status tracking |
| **Workflows** | **Write** | Trigger `workflow_dispatch` for automated CI test runs |

> **Crucial Rule**: Direct branch pushes are **forbidden**. The GitHub App has no permission to push directly to `main` (enforced via GitHub Branch Protection Rules `protect-main`).

---

## 3. Webhook Events Subscribed

The GitHub App must subscribe to the following repository webhook events:
1. `issues` (opened, closed, labeled, unlabeled)
2. `pull_request` (opened, closed, merged, synchronize, review_requested)
3. `pull_request_review` (submitted, edited)
4. `check_run` / `workflow_run` (completed, requested_action)

Webhook endpoint in WAIMS 2.0:
```
POST https://waims.org/api/github/webhook
```

---

## 4. Environment Variables Configuration

Set the following environment variables in `.env` (server-side only, never prefixed with `NEXT_PUBLIC_`):

```bash
# GitHub App Configuration (Server-Side Only)
GITHUB_APP_ID="123456"
GITHUB_CLIENT_ID="Iv1.xxxxxxxxxxxx"
GITHUB_CLIENT_SECRET="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
GITHUB_WEBHOOK_SECRET="replace-with-a-cryptographically-random-64-char-string"
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----"
GITHUB_REPO_OWNER="mr-vaibhav24"
GITHUB_REPO_NAME="Waims-2"
```

---

## 5. Security & Verification Measures

1. **HMAC-SHA256 Verification**: Every incoming webhook payload must be validated against `X-Hub-Signature-256` using `crypto.timingSafeEqual` to prevent timing attacks.
2. **Replay Defense**: Webhooks with timestamps older than 300 seconds (5 minutes) are rejected.
3. **Role-Based Access Control**: All write endpoints (`/api/github/issues`, `/api/github/workflows/trigger`, `/api/github/pulls/merge`) strictly enforce active user authentication and require `super_admin` role.
4. **Audit Trail**: Every state mutation produces an immutable record in `audit_logs` table via `logAuditEvent`.

