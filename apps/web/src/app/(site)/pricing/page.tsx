'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookA, Check, Plus, ShoppingBag, X, Copyright, Headphones, Info, Languages, Megaphone, type LucideIcon } from 'lucide-react';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS } from '@waims/db/pricing';

type Currency = 'INR' | 'USD';
const CURRENCIES: Array<{ value: Currency; label: string }> = [
  { value: 'INR', label: '₹ INR · India' },
  { value: 'USD', label: '$ USD · Outside India' },
];

const ADDON_ICONS: Record<string, LucideIcon> = { audiobook_narration: Headphones, hindi_translation: Languages, press_release: Megaphone, copyright_registration: Copyright, hardcover_print_pack: BookA };

const money = (c: Currency, inr: number, usd: number) => (c === 'INR' ? `₹${inr.toLocaleString('en-IN')}` : `$${usd.toLocaleString('en-US')}`);

export default function PricingPage() {
  const [currency, setCurrency] = useState<Currency>('INR');
  const personal = DEFAULT_PRICING_PLANS.filter((p) => p.interval !== 'yearly');
  const organisations = DEFAULT_PRICING_PLANS.filter((p) => p.interval === 'yearly');
  // Add-on cart: a per-visitor convenience; the real order is built at checkout
  const [cart, setCart] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('waims.addonCart') ?? '[]');
      if (Array.isArray(saved)) setCart(saved.filter((id) => DEFAULT_ADDONS.some((a) => a.id === id)));
    } catch { /* storage unavailable */ }
  }, []);
  const toggle = (id: string) => setCart((prev) => {
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    try { localStorage.setItem('waims.addonCart', JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const inCart = DEFAULT_ADDONS.filter((a) => cart.includes(a.id));
  const subtotal = inCart.reduce((s, a) => s + (currency === 'INR' ? a.priceInr : a.priceUsd), 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <section className="show mt-6 !px-5 !py-12 text-center sm:!px-10 sm:!py-16">
        <span className="blob b1" aria-hidden="true" /><span className="blob b2" aria-hidden="true" />
        <span className="eyebrow">Pricing</span>
        <h1 className="mx-auto mt-3 max-w-[22ch] text-[32px] font-bold leading-tight tracking-tight sm:text-[44px]">Simple plans for publishing your work</h1>
        <p className="lead mx-auto mt-4 max-w-[60ch] text-ink-2">Editorial review, a verifiable certificate and your book live on WAIMS. You keep your copyright on every plan.</p>
        <div className="mt-7 flex justify-center">
          <div className="seg" role="radiogroup" aria-label="Currency">
            {CURRENCIES.map((c) => (
              <button key={c.value} type="button" role="radio" aria-checked={currency === c.value} onClick={() => setCurrency(c.value)}>{c.label}</button>
            ))}
          </div>
        </div>
      </section>

      <p className="note mx-auto mt-6 max-w-3xl"><Info size={16} aria-hidden="true" className="mt-0.5 flex-none" />Prices are indicative while we prepare for launch and may change. You always see the final amount, including tax, before you pay.</p>

      <section className="plans three mt-8" aria-label="Plans for authors and readers">
        {personal.map((plan) => <PlanCard key={plan.id} plan={plan} currency={currency} />)}
      </section>

      <div className="sec-h">
        <div><h2>For institutions and publishers</h2><p>Yearly plans for universities, presses and consortia.</p></div>
      </div>
      <section className="plans two" aria-label="Plans for institutions and publishers">
        {organisations.map((plan) => <PlanCard key={plan.id} plan={plan} currency={currency} org />)}
      </section>

      <div className="sec-h">
        <div><h2 id="addons">Add-on services</h2><p>Extras you can add to any published work.</p></div>
      </div>
      <section aria-labelledby="addons">
        <div className="bento">
          {DEFAULT_ADDONS.map((a) => {
            const on = cart.includes(a.id);
            const I = ADDON_ICONS[a.id];
            return (
              <article key={a.id} className={`addon p-glass p-lift${on ? ' on' : ''}`}>
                {I && <span className="ic"><I size={17} aria-hidden="true" /></span>}
                <h4>{a.name}</h4>
                <p>{a.description}</p>
                <div className="row">
                  {money(currency, a.priceInr, a.priceUsd)}
                  <button type="button" className="add" aria-pressed={on} onClick={() => toggle(a.id)}>
                    {on ? <><Check size={14} aria-hidden="true" />Added</> : <><Plus size={14} aria-hidden="true" />Add</>}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {inCart.length > 0 && (
        <section className="cart p-glass" aria-label="Your add-ons" aria-live="polite">
          <span className="cnt"><ShoppingBag size={17} aria-hidden="true" /><b>{inCart.length}</b></span>
          <div className="chips">
            {inCart.map((a) => (
              <span key={a.id} className="chip"><span>{a.name}</span>
                <button type="button" onClick={() => toggle(a.id)} aria-label={`Remove ${a.name}`}><X size={12} aria-hidden="true" /></button>
              </span>
            ))}
          </div>
          <div className="sum"><b>{money(currency, subtotal, subtotal)}</b><small>{currency === 'INR' ? '+ 18% GST at checkout' : 'No GST outside India'}</small></div>
          <Link href={`/checkout?addons=${cart.join(',')}&currency=${currency}`} className="pub-btn ink">Checkout <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      )}
    </div>
  );
}

type Plan = (typeof DEFAULT_PRICING_PLANS)[number];

function PlanCard({ plan, currency, org }: { plan: Plan; currency: Currency; org?: boolean }) {
  const paid = plan.priceInr > 0;
  return (
    <article className={`plan p-glass${plan.isPopular ? ' pop' : ''}${org ? ' org' : ''}`}>
      {plan.badge && <span className="tag">{plan.badge}</span>}
      <h3>{plan.name}</h3>
      <p className="desc">{plan.description}</p>
      <div className="amt">
        <b>{paid ? money(currency, plan.priceInr, plan.priceUsd) : 'Free'}</b>
        {paid && <span>{plan.interval === 'yearly' ? 'per year' : 'per book'}</span>}
      </div>
      <div className="tax">{paid ? (currency === 'INR' ? '+ 18% GST' : 'No GST outside India') : ''}</div>
      <ul>
        {plan.features.map((f) => <li key={f}><Check size={15} aria-hidden="true" />{f}</li>)}
      </ul>
      <Link href={paid ? `/checkout?plan=${plan.id}&currency=${currency}` : '/register'} className={`pub-btn ${plan.isPopular ? 'prim' : 'ink'}`}>
        {org ? 'Choose yearly plan' : paid ? 'Choose plan' : 'Start free'} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </article>
  );
}
