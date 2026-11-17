# Payment Gateway Architecture & Capability Evaluation

## 1. Executive Summary
WAIMS 2.0 serves both domestic Indian academic scholars and international institutions. A single payment provider is insufficient:
- **Domestic (India)**: Requires UPI AutoPay, RuPay, Netbanking, fast 1-click checkout, and GST invoices.
- **International**: Requires PayPal, international credit/debit cards (Visa, MasterCard, Amex), and multi-currency settlement.

## 2. Gateway Comparison Matrix

| Capability | GoKwik | PayPal | Razorpay (Fallback) |
|---|---|---|---|
| **Primary Region** | India (Domestic) | Global (200+ countries) | India + Global |
| **Checkout Experience** | 1-Click Headless / RTO protection | PayPal Modal / Redirect | Standard Modal / Checkout |
| **UPI & Wallets** | Direct UPI Intent, QR, GooglePay | Limited / N/A in India | Complete UPI & Wallets |
| **Recurring Subscriptions** | Developing / Custom | Native Subscriptions API | Full Native Recurring Subscriptions |
| **International Cards** | Limited (Domestic focus) | Excellent global coverage | Supported with KYC |
| **Webhook Security** | HMAC-SHA256 signature header | CRC32 / RSA Cert & Webhook ID | HMAC-SHA256 (`x-razorpay-signature`) |
| **Idempotency** | Required via `request_id` | Native `PayPal-Request-Id` | Supported via `X-Razorpay-Idempotency` |
| **Standard MDR / Fees** | Competitive (1.5% - 1.8% UPI) | 3.49% - 4.4% + fixed fee | 2.0% (Domestic), 3.0% (Intl) |

## 3. Production Routing Strategy
- **Domestic (INR)**:
  - Route one-off book purchases and chapter unlocks to **GoKwik**.
  - Route recurring institutional subscriptions or fallback to **Razorpay**.
- **International (USD / EUR / GBP / Multi-currency)**:
  - Route to **PayPal REST v2**.

## 4. Security & Failure-Safe Rules (OWASP A08 & A10)
1. **Never Trust Client Status**: Orders are ONLY marked `paid` upon verified webhook signature verification or server-to-server capture API call.
2. **Idempotent Processing**: Webhook event IDs are stored in an append-only processed events log; duplicate delivery returns HTTP 200 without re-crediting.
3. **Fail-Closed State Machine**: Unknown status codes or tampered payloads immediately transition order to `review_required` or `failed`.
