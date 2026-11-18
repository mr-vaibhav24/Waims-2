'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS } from '@waims/db/pricing';

export default function PricingPage() {
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 20px', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ textAlign: 'center', marginBottom: 48 }}>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: '0 0 12px 0' }}>Transparent Academic Publishing Plans</h1>
        <p style={{ fontSize: 16, color: '#4b5563', maxWidth: 640, margin: '0 auto' }}>
          Open-access distribution, DOI/ISBN allocation, AI editorial review, and global academic discoverability with transparent GST-compliant pricing.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 24 }}>
          <button
            type="button"
            onClick={() => setCurrency('INR')}
            style={{
              padding: '8px 16px',
              borderRadius: 6,
              border: '1px solid #d1d5db',
              background: currency === 'INR' ? '#111827' : '#fff',
              color: currency === 'INR' ? '#fff' : '#374151',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            INR (₹) - India + GST
          </button>
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            style={{
              padding: '8px 16px',
              borderRadius: 6,
              border: '1px solid #d1d5db',
              background: currency === 'USD' ? '#111827' : '#fff',
              color: currency === 'USD' ? '#fff' : '#374151',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            USD ($) - Global (0% Export)
          </button>
        </div>
      </header>

      {/* Plans Grid */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24, marginBottom: 64 }}>
        {DEFAULT_PRICING_PLANS.map((plan) => {
          const price = currency === 'INR' ? `₹${plan.priceInr.toLocaleString('en-IN')}` : `$${plan.priceUsd}`;
          const isPaid = plan.priceInr > 0;

          return (
            <div
              key={plan.id}
              style={{
                border: plan.isPopular ? '2px solid #2563eb' : '1px solid #e5e7eb',
                borderRadius: 12,
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                background: '#fff',
                boxShadow: plan.isPopular ? '0 10px 15px -3px rgba(37, 99, 235, 0.1)' : 'none',
                position: 'relative',
              }}
            >
              {plan.badge && (
                <span
                  style={{
                    position: 'absolute',
                    top: -12,
                    right: 20,
                    background: plan.isPopular ? '#2563eb' : '#374151',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    borderRadius: 999,
                  }}
                >
                  {plan.badge}
                </span>
              )}

              <div>
                <h3 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px 0' }}>{plan.name}</h3>
                <p style={{ fontSize: 13, color: '#6b7280', minHeight: 40, margin: 0 }}>{plan.description}</p>

                <div style={{ margin: '20px 0' }}>
                  <span style={{ fontSize: 32, fontWeight: 800 }}>{price}</span>
                  <span style={{ fontSize: 13, color: '#6b7280', marginLeft: 4 }}>
                    {plan.interval === 'yearly' ? '/ year' : plan.priceInr === 0 ? '' : '/ project'}
                  </span>
                  {currency === 'INR' && isPaid && (
                    <div style={{ fontSize: 11, color: '#9ca3af' }}>+ 18% GST applicable</div>
                  )}
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: '16px 0', fontSize: 13, lineHeight: 1.6 }}>
                  {plan.features.map((feature, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 8 }}>
                      <span style={{ color: '#10b981', marginRight: 8, fontWeight: 'bold' }}>✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={{ marginTop: 20 }}>
                <Link
                  href={isPaid ? `/checkout?plan=${plan.id}&currency=${currency}` : '/register'}
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    padding: '10px 16px',
                    borderRadius: 8,
                    background: plan.isPopular ? '#2563eb' : '#111827',
                    color: '#fff',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: 14,
                  }}
                >
                  {isPaid ? 'Select Plan' : 'Get Started Free'}
                </Link>
              </div>
            </div>
          );
        })}
      </section>

      {/* Add-ons Catalogue */}
      <section style={{ borderTop: '1px solid #e5e7eb', paddingTop: 48 }}>
        <h2 style={{ fontSize: 24, fontWeight: 700, textAlign: 'center', marginBottom: 8 }}>Publishing Add-On Services</h2>
        <p style={{ textAlign: 'center', color: '#6b7280', fontSize: 14, marginBottom: 32 }}>
          Enhance your publication with neural audio narration, copyright filing, translation, and deluxe print editions.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {DEFAULT_ADDONS.map((addon) => {
            const price = currency === 'INR' ? `₹${addon.priceInr.toLocaleString('en-IN')}` : `$${addon.priceUsd}`;

            return (
              <div
                key={addon.id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: 8,
                  padding: 18,
                  background: '#f9fafb',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: 16, fontWeight: 600 }}>{addon.name}</h4>
                  <p style={{ fontSize: 12, color: '#4b5563', margin: '0 0 12px 0' }}>{addon.description}</p>
                </div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700, margin: '8px 0' }}>{price}</div>
                  <Link
                    href={`/checkout?addon=${addon.id}&currency=${currency}`}
                    style={{
                      display: 'inline-block',
                      fontSize: 12,
                      color: '#2563eb',
                      fontWeight: 600,
                      textDecoration: 'none',
                    }}
                  >
                    Add to order →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
