'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Info } from 'lucide-react';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS } from '@waims/db/pricing';

type Currency = 'INR' | 'USD';
const CURRENCIES: Array<{ value: Currency; label: string }> = [
  { value: 'INR', label: '₹ INR · India' },
  { value: 'USD', label: '$ USD · Outside India' },
];

const money = (c: Currency, inr: number, usd: number) => (c === 'INR' ? `₹${inr.toLocaleString('en-IN')}` : `$${usd.toLocaleString('en-US')}`);

export default function PricingPage() {
  const [currency, setCurrency] = useState<Currency>('INR');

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

      <section className="plans mt-8" aria-label="Plans">
        {DEFAULT_PRICING_PLANS.map((plan) => {
          const paid = plan.priceInr > 0;
          return (
            <article key={plan.id} className={`plan p-glass${plan.isPopular ? ' pop' : ''}`}>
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
              <Link href={paid ? `/checkout?plan=${plan.id}&currency=${currency}` : '/register'} className={`pub-btn ${plan.isPopular ? 'prim' : 'sec2'}`}>
                {paid ? 'Choose plan' : 'Start free'} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </section>

      <section className="pub-sec mt-16" aria-labelledby="addons">
        <h2 id="addons">Add-on services</h2>
        <p className="lead">Extras you can add to any published work.</p>
        <div className="addons mt-6">
          {DEFAULT_ADDONS.map((a) => (
            <Link key={a.id} href={`/checkout?addon=${a.id}&currency=${currency}`} className="addon p-glass p-lift">
              <h4>{a.name}</h4>
              <p>{a.description}</p>
              <div className="row">{money(currency, a.priceInr, a.priceUsd)}<span>Add <ArrowRight size={13} aria-hidden="true" className="inline" /></span></div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
