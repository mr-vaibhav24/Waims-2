import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:3000';

export function runCheckoutScenario() {
  // Step 1: Calculate GST for a plan
  const taxPayload = JSON.stringify({
    amountPaise: 49900,
    buyerState: 'MH',
    sellerState: 'DL',
  });

  const taxRes = http.post(`${BASE_URL}/api/commerce/calculate-tax`, taxPayload, {
    tags: { name: 'Checkout_TaxCalculation' },
    headers: { 'Content-Type': 'application/json' },
  });

  check(taxRes, {
    'tax calculation status 200': (r) => r.status === 200,
    'tax latency under 200ms': (r) => r.timings.duration < 200,
  });

  // Step 2: Validate a promotional coupon
  const couponPayload = JSON.stringify({
    code: 'LAUNCH20',
    orderTotalPaise: 49900,
  });

  const couponRes = http.post(`${BASE_URL}/api/commerce/validate-coupon`, couponPayload, {
    tags: { name: 'Checkout_CouponValidation' },
    headers: { 'Content-Type': 'application/json' },
  });

  check(couponRes, {
    'coupon check status 200 or 400': (r) => r.status === 200 || r.status === 400,
    'coupon latency under 200ms': (r) => r.timings.duration < 200,
  });

  sleep(0.5 + Math.random() * 0.5);
}

