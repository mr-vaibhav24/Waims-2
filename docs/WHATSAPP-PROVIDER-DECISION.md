# P6-T06 · WhatsApp Notifications Provider Decision (Paid-Item Note)

**Status:** Recommended for Owner Approval (fallback = email already live)  
**Ticket:** `P6-T06` WhatsApp notifications channel  
**Owner Approval Required:** Yes (paid per-conversation Meta messaging cost)

---

## 1. Why WhatsApp?
Authors, scholars, and consultation guests in India check WhatsApp faster than email for time-sensitive events:
- Booking confirmations & 1-hour meeting reminders (`P5-T03`)
- Peer-review / editorial approval updates (`P2-T13`)
- Publication launch & Qrate confirmation alerts (`P2-T19`, `P2-T15`)

## 2. Provider Comparison

| Provider | Platform Fee / Month | Per-Message Cost (India Utility) | DPDP / Data Residency | API Lock-in |
|---|---|---|---|---|
| **Meta WhatsApp Business Cloud API (Direct)** *(Recommended)* | **₹0** | ~₹0.12–₹0.15 per utility template (service conversations free) | Direct to Meta (no third-party BSP middleman storing phone/messages) | Standard Graph API v21.0 |
| Interakt / Gupshup / Wati | ₹2,500–₹4,000/mo | Meta rate + 10–15% BSP markup | Extra data processor (DPDP sub-processor) | Vendor SDK / webhook wrapper |
| Twilio WhatsApp | ₹0 base | Meta rate + \$0.005/msg markup (~₹0.42 extra) | US data processor | Twilio REST API |

## 3. Decision
Use **Meta WhatsApp Business Cloud API directly** (server-side Graph API v21.0):
- **Zero monthly SaaS fee**; at 5,000 utility notifications/month in India, estimated cost is **~₹600–₹750/month**.
- **Minimal DPDP footprint**: no intermediate BSP retains author phone numbers or notification content.
- **Zero-cost fallback**: whenever `WHATSAPP_CLOUD_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` are unset, a send fails, a user has not explicitly opted in, or the user is inside quiet hours, `NotificationService` automatically falls back to **email** (`EmailChannelAdapter`).

## 4. Security & DPDP Compliance Controls
- `WHATSAPP_CLOUD_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are stored strictly server-side (OWASP A04) — never exposed to browser clients.
- **Explicit opt-in only**: default is `optedIn: false`. No WhatsApp message is ever dispatched without recorded DPDP consent (`consentGrantedAt`, `consentVersion`, `consentIp`).
- **One-click opt-out**: `DELETE /api/notifications/whatsapp-consent` withdraws consent immediately and writes an immutable audit log entry.
- **Quiet hours**: defaults to `22:00–08:00` in the user's timezone (`Asia/Kolkata` default); non-security messages during quiet hours defer to email instead of waking users.
