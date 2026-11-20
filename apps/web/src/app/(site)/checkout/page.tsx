'use client';

import { useMemo, useState, Suspense, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { Dropdown } from '@waims/ui';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS, INDIAN_STATES, calculateGstBreakdown } from '@waims/db/pricing';

/*
 * Checkout: billing details + live GST breakdown, then hand-off to the payment provider's hosted page.
 * This page never says "paid" and never makes up an invoice: payment is confirmed only by the
 * provider's verified webhook, and invoices are issued from that confirmation.
 */
const COUNTRIES = [
  { value: 'IN', label: 'India' },
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'SG', label: 'Singapore' },
  { value: 'OTHER', label: 'Another country' },
];
const STATES = Object.entries(INDIAN_STATES).map(([code, name]) => ({ value: code, label: name as string })).sort((a, b) => a.label.localeCompare(b.label));

function CheckoutContent() {
  const sp = useSearchParams();
  const urlAddons = (sp.get('addons') ?? sp.get('addon') ?? '').split(',').filter((id) => DEFAULT_ADDONS.some((a) => a.id === id)).slice(0, 10);
  const askedPlan = DEFAULT_PRICING_PLANS.find((x) => x.id === sp.get('plan') && x.priceInr > 0);
  // No plan and no add-ons in the link -> default to the most popular plan
  const planId = askedPlan?.id ?? (urlAddons.length ? null : DEFAULT_PRICING_PLANS.find((x) => x.isPopular)?.id ?? null);
  const currency: 'INR' | 'USD' = sp.get('currency') === 'USD' ? 'USD' : 'INR';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(currency === 'USD' ? 'OTHER' : 'IN');
  const [stateCode, setStateCode] = useState('');
  const [gstin, setGstin] = useState('');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [addons, setAddons] = useState<string[]>(urlAddons);
  const addonKey = addons.join(',');
  /** Add or remove an add-on here; keep the address bar in sync so a refresh keeps the order. */
  const toggleAddon = (id: string) => {
    const next = addons.includes(id) ? addons.filter((x) => x !== id) : [...addons, id];
    setAddons(next);
    setApplied(null); // a promo is re-checked against the new total
    const q = new URLSearchParams(window.location.search);
    if (next.length) q.set('addons', next.join(',')); else q.delete('addons');
    q.delete('addon');
    window.history.replaceState(null, '', `?${q.toString()}`);
  };

  const lines = useMemo(() => {
    const ids = addonKey ? addonKey.split(',') : [];
    const pick = (x: { id: string; name: string; description: string; priceInr: number; priceUsd: number; sacCode?: string }, addon: boolean) =>
      ({ id: x.id, addon, title: x.name, description: x.description, price: currency === 'INR' ? x.priceInr : x.priceUsd, sacCode: x.sacCode });
    const plan = planId ? DEFAULT_PRICING_PLANS.find((x) => x.id === planId) : undefined;
    return [...(plan ? [pick(plan, false)] : []), ...DEFAULT_ADDONS.filter((a) => ids.includes(a.id)).map((a) => pick(a, true))];
  }, [planId, addonKey, currency]);
  const main = lines.find((l) => !l.addon);
  const item = {
    title: main ? main.title : lines.length === 1 ? lines[0]!.title : `${lines.length} add-on services`,
    description: main ? main.description : lines.map((l) => l.title).join(', '),
    price: lines.reduce((s, l) => s + l.price, 0),
    sacCode: lines[0]?.sacCode,
  };

  const discount = applied?.discountAmount ?? 0;
  const tax = useMemo(() => calculateGstBreakdown({
    taxableAmount: Math.max(0, item.price - discount), buyerCountry: country,
    buyerStateCode: country === 'IN' ? stateCode || '27' : undefined, buyerGstin: gstin.trim() || undefined, sacCode: item.sacCode,
  }), [item, discount, country, stateCode, gstin]);
  const cur = currency === 'INR' ? '₹' : '$';
  const fmt = (n: number) => `${cur}${n.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  async function applyCoupon() {
    if (!coupon.trim()) return;
    setCouponError('');
    try {
      const res = await fetch('/api/commerce/validate-coupon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: coupon.trim(), amount: item.price, planId: planId ?? undefined }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.valid) setApplied({ code: coupon.trim().toUpperCase(), discountAmount: d.discountAmount });
      else { setApplied(null); setCouponError(d.error || 'That code isn’t valid.'); }
    } catch { setCouponError('Couldn’t check the code. Please try again.'); }
  }

  async function pay(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!lines.length) return setError('Your order is empty. Choose a plan or an add-on first.');
    if (country === 'IN' && !stateCode) return setError('Choose your state so we can apply the right GST.');
    if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin.trim())) return setError('A GSTIN has 15 characters, starting with your 2-digit state code.');
    setBusy(true);
    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: `ord_${crypto.randomUUID()}`, amount: tax.totalInvoiceAmount, currency, description: `WAIMS: ${item.title}`, customerEmail: email, customerName: name }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setError('We couldn’t start the payment. Please try again.');
      const url = typeof d.checkoutUrl === 'string' && /^https:\/\//.test(d.checkoutUrl) ? d.checkoutUrl : null;
      if (url) window.location.assign(url);
      else setPending(String(d.orderId ?? ''));
    } catch { setError('We couldn’t reach the server. Check your connection and try again.'); }
    finally { setBusy(false); }
  }

  if (pending !== null) {
    return (
      <div className="co-card p-glass mx-auto mt-10 max-w-xl text-center">
        <h1 className="text-[24px] font-bold">Your order is created, not paid yet</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-2">Online payment isn’t switched on yet, so nothing has been charged. Our team will contact you at <b className="text-ink">{email}</b> to complete it.</p>
        {pending && <p className="mt-3 text-[13px] text-ink-2">Order reference: <span className="font-mono text-ink">{pending}</span></p>}
        <Link href="/pricing" className="p-btn large mt-6"><ArrowLeft size={15} aria-hidden="true" /> Back to pricing</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12.5px] text-ink-2"><Link href="/pricing" className="hover:text-ink">Pricing</Link> / <span className="text-ink">Checkout</span></nav>
      <h1 className="mb-6 text-[28px] font-bold tracking-tight sm:text-[34px]">Checkout</h1>
      <div className="co">
        <form onSubmit={pay} className="co-card p-glass grid gap-6" aria-describedby={error ? 'co-error' : undefined}>
          {DEFAULT_ADDONS.length > 0 && (
            <div className="co-sugg">
              <h2>{main ? 'Recommended for your book' : 'Add more services'}</h2>
              {DEFAULT_ADDONS.map((a) => (
                <label key={a.id} className="sugg">
                  <input type="checkbox" checked={addons.includes(a.id)} onChange={() => toggleAddon(a.id)} aria-label={`Add ${a.name}`} />
                  <span className="t"><b>{a.name}</b><span>{a.description}</span></span>
                  <span className="p">+{fmt(currency === 'INR' ? a.priceInr : a.priceUsd)}</span>
                </label>
              ))}
            </div>
          )}
          <div className="border-t border-[var(--line)] pt-5">
            <h2>Billing details</h2>
            <div className="co-grid">
              <div className="p-field"><label htmlFor="co-name">Full name or institution</label><input id="co-name" className="p-input" autoComplete="name" required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="p-field"><label htmlFor="co-email">Email for the receipt</label><input id="co-email" type="email" className="p-input" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
              <div className="co-grid two">
                <div className="p-field"><label htmlFor="co-country">Country</label><Dropdown id="co-country" options={COUNTRIES} value={country} onChange={setCountry} /></div>
                {country === 'IN' && <div className="p-field"><label htmlFor="co-state">State</label><Dropdown id="co-state" options={STATES} value={stateCode} onChange={setStateCode} placeholder="Choose your state" /></div>}
              </div>
              {country === 'IN' && (
                <div className="p-field">
                  <label htmlFor="co-gstin">GSTIN <span className="text-ink-2">(optional, for business invoices)</span></label>
                  <input id="co-gstin" className="p-input font-mono uppercase" maxLength={15} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} aria-describedby="co-gstin-help" />
                  <span id="co-gstin-help" className="field-help">15 characters. Lets you claim input tax credit.</span>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-[var(--line)] pt-5">
            <div className="p-field">
              <label htmlFor="co-coupon">Promo code</label>
              <div className="flex gap-2">
                <input id="co-coupon" className="p-input flex-1 uppercase" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} aria-describedby={couponError ? 'co-coupon-err' : undefined} />
                <button type="button" className="p-btn" onClick={applyCoupon} disabled={!coupon.trim()}>Apply</button>
              </div>
              {applied && <span className="field-help" style={{ color: 'var(--st-done)' }} role="status">{applied.code} applied, you save {fmt(applied.discountAmount)}.</span>}
              {couponError && <span id="co-coupon-err" className="field-err" role="alert">{couponError}</span>}
            </div>
          </div>
          {error && <p id="co-error" className="field-err" role="alert">{error}</p>}
          <button type="submit" className="p-btn primary large w-full" disabled={busy}>
            <Lock size={15} aria-hidden="true" /> {busy ? 'Starting payment…' : `Continue to payment · ${fmt(tax.totalInvoiceAmount)}`}
          </button>
          <p className="field-help -mt-3 text-center">You’ll pay on our payment partner’s secure page. You’re only charged after you confirm there.</p>
        </form>

        <aside className="co-card p-glass co-sum" aria-label="Order summary">
          <h2>Order summary</h2>
          {main && <div className="co-item"><b>{main.title}</b><p>{main.description}</p>{main.sacCode && <small>SAC {main.sacCode}</small>}</div>}
          {lines.map((l) => <div key={l.id} className="co-line"><span>{l.addon ? `+ ${l.title}` : l.title}</span><span>{fmt(l.price)}</span></div>)}
          {!lines.length && <p className="field-help">Your order is empty.</p>}
          {discount > 0 && <div className="co-line ok"><span>Promo {applied?.code}</span><span>−{fmt(discount)}</span></div>}
          {tax.taxType === 'intra_state' ? (<>
            <div className="co-line sub"><span>CGST 9%</span><span>{fmt(tax.cgstAmount)}</span></div>
            <div className="co-line sub"><span>SGST 9%</span><span>{fmt(tax.sgstAmount)}</span></div>
          </>) : tax.taxType === 'inter_state' ? (
            <div className="co-line sub"><span>IGST 18%</span><span>{fmt(tax.igstAmount)}</span></div>
          ) : (
            <div className="co-line sub"><span>GST (export, 0%)</span><span>{fmt(0)}</span></div>
          )}
          <div className="co-total"><span>Total</span><span>{fmt(tax.totalInvoiceAmount)}</span></div>
          {country === 'IN' && !stateCode && <p className="field-help mt-3">GST shown for Maharashtra until you choose your state.</p>}
        </aside>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-ink-2">Loading checkout…</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
