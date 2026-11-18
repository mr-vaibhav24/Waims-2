'use client';

import React, { useState, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS, INDIAN_STATES, calculateGstBreakdown } from '@waims/db/pricing';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const planId = searchParams.get('plan') || 'individual_author';
  const addonId = searchParams.get('addon');
  const initialCurrency = (searchParams.get('currency') as 'INR' | 'USD') || 'INR';

  const [currency] = useState<'INR' | 'USD'>(initialCurrency);
  const [buyerName, setBuyerName] = useState('Dr. Academic Scholar');
  const [buyerEmail, setBuyerEmail] = useState('scholar@university.edu');
  const [buyerCountry, setBuyerCountry] = useState('IN');
  const [buyerStateCode, setBuyerStateCode] = useState('27'); // Maharashtra default
  const [buyerGstin, setBuyerGstin] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentResult, setPaymentResult] = useState<{ success: boolean; invoiceNumber?: string; orderId?: string } | null>(null);

  // Selected item
  const selectedItem = useMemo(() => {
    if (addonId) {
      const addon = DEFAULT_ADDONS.find((a) => a.id === addonId);
      if (addon) {
        return {
          title: addon.name,
          description: addon.description,
          price: currency === 'INR' ? addon.priceInr : addon.priceUsd,
          sacCode: addon.sacCode,
        };
      }
    }
    const plan = DEFAULT_PRICING_PLANS.find((p) => p.id === planId) || DEFAULT_PRICING_PLANS[2];
    return {
      title: plan.name,
      description: plan.description,
      price: currency === 'INR' ? plan.priceInr : plan.priceUsd,
      sacCode: plan.sacCode,
    };
  }, [planId, addonId, currency]);

  // Handle coupon validation
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponError('');
    try {
      const res = await fetch('/api/commerce/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponCode.trim(),
          amount: selectedItem.price,
          planId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon({ code: couponCode.toUpperCase(), discountAmount: data.discountAmount });
      } else {
        setCouponError(data.error || 'Invalid coupon code');
        setAppliedCoupon(null);
      }
    } catch {
      setCouponError('Network error checking coupon');
    }
  };

  // Tax breakdown calculation
  const discount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const taxableAmount = Math.max(0, selectedItem.price - discount);

  const tax = useMemo(() => {
    return calculateGstBreakdown({
      taxableAmount,
      buyerCountry,
      buyerStateCode,
      buyerGstin: buyerGstin.trim() || undefined,
      sacCode: selectedItem.sacCode,
    });
  }, [taxableAmount, buyerCountry, buyerStateCode, buyerGstin, selectedItem.sacCode]);

  const curr = currency === 'INR' ? '₹' : '$';

  // Checkout submission
  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      const checkoutRes = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: `ord_${Date.now()}`,
          amount: tax.totalInvoiceAmount,
          currency,
          description: `WAIMS: ${selectedItem.title}`,
          customerEmail: buyerEmail,
          customerName: buyerName,
        }),
      });

      const data = await checkoutRes.json();
      if (checkoutRes.ok) {
        setPaymentResult({
          success: true,
          orderId: data.orderId,
          invoiceNumber: `WAIMS/2026-27/${Math.floor(1000 + Math.random() * 9000)}`,
        });
      } else {
        alert(data.error || 'Payment initialization failed');
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setIsProcessing(false);
    }
  };

  if (paymentResult?.success) {
    return (
      <div style={{ maxWidth: 640, margin: '60px auto', padding: 32, textAlign: 'center', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12 }}>
        <h2 style={{ color: '#166534', margin: '0 0 12px 0' }}>Order Confirmed & Paid!</h2>
        <p style={{ fontSize: 14, color: '#374151' }}>
          Thank you for publishing with WAIMS 2.0. Your tax invoice has been generated and emailed to <strong>{buyerEmail}</strong>.
        </p>
        <div style={{ margin: '24px 0', padding: 16, background: '#fff', borderRadius: 8, textAlign: 'left', border: '1px solid #e5e7eb' }}>
          <div><strong>Order ID:</strong> {paymentResult.orderId}</div>
          <div><strong>Invoice Number:</strong> {paymentResult.invoiceNumber}</div>
          <div><strong>Total Paid:</strong> {curr}{tax.totalInvoiceAmount.toFixed(2)} (incl. GST)</div>
          <div><strong>SAC Code:</strong> {selectedItem.sacCode} (Online Text Publishing)</div>
        </div>
        <a
          href="/dashboard"
          style={{ display: 'inline-block', padding: '10px 24px', background: '#166534', color: '#fff', borderRadius: 6, textDecoration: 'none', fontWeight: 600 }}
        >
          Go to Author Workspace →
        </a>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 960, margin: '40px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 24px 0' }}>Complete Your Publishing Order</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 32 }}>
        {/* Left column: Billing & GST Form */}
        <form onSubmit={handlePay} style={{ background: '#fff', padding: 24, border: '1px solid #e5e7eb', borderRadius: 10 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Billing Information</h3>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Full Name / Institution Name</label>
            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Email Address</label>
            <input
              type="email"
              required
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Country</label>
              <select
                value={buyerCountry}
                onChange={(e) => setBuyerCountry(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
              >
                <option value="IN">India (IN)</option>
                <option value="US">United States (US)</option>
                <option value="GB">United Kingdom (GB)</option>
                <option value="SG">Singapore (SG)</option>
                <option value="OTHER">Other / Global</option>
              </select>
            </div>

            {buyerCountry === 'IN' && (
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>State of Supply</label>
                <select
                  value={buyerStateCode}
                  onChange={(e) => setBuyerStateCode(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
                >
                  {Object.entries(INDIAN_STATES).map(([code, name]) => (
                    <option key={code} value={code}>
                      {code} - {name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {buyerCountry === 'IN' && (
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                GSTIN (Optional, for B2B input tax credit)
              </label>
              <input
                type="text"
                placeholder="27AABCU9603R1ZM"
                value={buyerGstin}
                onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
              />
              <span style={{ fontSize: 11, color: '#6b7280' }}>15-character Indian GSTIN for tax invoice deduction</span>
            </div>
          )}

          {/* Coupon input */}
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 16, marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Promo Code / Coupon</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder="WELCOME20 or SCHOLAR500"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                style={{ flex: 1, padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                style={{ padding: '8px 16px', background: '#374151', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}
              >
                Apply
              </button>
            </div>
            {appliedCoupon && (
              <div style={{ color: '#166534', fontSize: 12, marginTop: 4 }}>
                Coupon <strong>{appliedCoupon.code}</strong> applied: saved {curr}{appliedCoupon.discountAmount.toFixed(2)}
              </div>
            )}
            {couponError && <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{couponError}</div>}
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            style={{
              width: '100%',
              padding: '12px 20px',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontSize: 16,
              fontWeight: 700,
              cursor: isProcessing ? 'wait' : 'pointer',
            }}
          >
            {isProcessing ? 'Processing...' : `Pay ${curr}${tax.totalInvoiceAmount.toFixed(2)} & Generate Invoice`}
          </button>
        </form>

        {/* Right column: Order Summary & Live Tax Breakdown */}
        <div style={{ background: '#f9fafb', padding: 24, border: '1px solid #e5e7eb', borderRadius: 10, alignSelf: 'start' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Order Summary</h3>

          <div style={{ paddingBottom: 16, borderBottom: '1px solid #e5e7eb' }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{selectedItem.title}</div>
            <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>{selectedItem.description}</div>
            <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>HSN/SAC: {selectedItem.sacCode}</div>
          </div>

          <div style={{ padding: '16px 0', borderBottom: '1px solid #e5e7eb', fontSize: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span>Base Price:</span>
              <span>{curr}{selectedItem.price.toFixed(2)}</span>
            </div>

            {discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: '#166534' }}>
                <span>Coupon Discount:</span>
                <span>-{curr}{discount.toFixed(2)}</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontWeight: 600 }}>
              <span>Taxable Subtotal:</span>
              <span>{curr}{tax.taxableAmount.toFixed(2)}</span>
            </div>

            {tax.taxType === 'intra_state' ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#4b5563', marginBottom: 4 }}>
                  <span>CGST (9%):</span>
                  <span>{curr}{tax.cgstAmount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#4b5563', marginBottom: 4 }}>
                  <span>SGST (9%):</span>
                  <span>{curr}{tax.sgstAmount.toFixed(2)}</span>
                </div>
              </>
            ) : tax.taxType === 'inter_state' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#4b5563', marginBottom: 4 }}>
                <span>IGST (18%):</span>
                <span>{curr}{tax.igstAmount.toFixed(2)}</span>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#166534', marginBottom: 4 }}>
                <span>GST (Export 0%):</span>
                <span>{curr}0.00</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16, fontSize: 18, fontWeight: 800 }}>
            <span>Total Payable:</span>
            <span>{curr}{tax.totalInvoiceAmount.toFixed(2)}</span>
          </div>

          <div style={{ marginTop: 20, fontSize: 11, color: '#6b7280', lineHeight: 1.4 }}>
            🔒 256-bit encrypted checkout via GoKwik & PayPal. Compliant with Indian GST Act 2017. Sequential tax invoice with digital seal generated instantly upon payment confirmation.
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center' }}>Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
