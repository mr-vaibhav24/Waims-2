'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import type { PressRelease } from '@waims/types';
import {
  Newspaper,
  Radio,
  Search,
  ExternalLink,
  PlusCircle,
  X,
  CheckCircle,
  Sparkles,
} from 'lucide-react';

interface Props {
  initialReleases: PressRelease[];
}

const WIRE_OUTLETS = [
  'Press Trust of India (PTI)',
  'Asian News International (ANI)',
  'The Hindu Education Plus',
  'EdexLive & National Science Wire',
  'Dainik Jagran / Amar Ujala',
  'Global Scholarly Syndicate',
];

export function NewsroomView({ initialReleases }: Props) {
  const [releases, setReleases] = useState<PressRelease[]>(initialReleases);
  const [selectedOutlet, setSelectedOutlet] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isOrderModalOpen, setIsOrderModalOpen] = useState<boolean>(false);

  // Order modal form state
  const [orderHeadline, setOrderHeadline] = useState<string>('');
  const [orderBody, setOrderBody] = useState<string>('');
  const [orderBookId, setOrderBookId] = useState<string>('book-user-submission-01');
  const [selectedWires, setSelectedWires] = useState<string[]>([
    'Press Trust of India (PTI)',
    'The Hindu Education Plus',
  ]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [orderSuccess, setOrderSuccess] = useState<boolean>(false);

  const filteredReleases = useMemo(() => {
    return releases.filter((r) => {
      const matchesOutlet =
        selectedOutlet === 'all' ||
        r.targetOutlets.some((o) => o.toLowerCase().includes(selectedOutlet.toLowerCase()));
      const matchesSearch =
        !searchQuery.trim() ||
        r.headline.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.body.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesOutlet && matchesSearch;
    });
  }, [releases, selectedOutlet, searchQuery]);

  const handleToggleWire = (wire: string) => {
    setSelectedWires((prev) =>
      prev.includes(wire) ? prev.filter((w) => w !== wire) : [...prev, wire]
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderHeadline || !orderBody || selectedWires.length === 0) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/press-releases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: orderBookId,
          headline: orderHeadline,
          body: orderBody,
          targetOutlets: selectedWires,
          status: 'ordered',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setReleases((prev) => [data.pressRelease, ...prev]);
        setOrderSuccess(true);
        setTimeout(() => {
          setOrderSuccess(false);
          setIsOrderModalOpen(false);
          setOrderHeadline('');
          setOrderBody('');
        }, 2200);
      }
    } catch {
      // Fallback
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-10">
      {/* Control bar: Search + Wire Filter Pills + Order Action */}
      <div className="flex flex-col gap-4 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            type="search"
            placeholder="Search press releases and announcements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-bg)] py-2 pl-9 pr-3 text-[13.5px] text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Wires' },
              { id: 'PTI', label: 'PTI Wire' },
              { id: 'ANI', label: 'ANI Feed' },
              { id: 'Hindu', label: 'The Hindu' },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedOutlet(id)}
                className={`rounded-full px-3 py-1 text-[12px] font-medium transition ${
                  selectedOutlet === id
                    ? 'bg-accent text-white'
                    : 'bg-[var(--p-hover)] text-ink-2 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsOrderModalOpen(true)}
            className="p-btn primary slim flex items-center gap-1.5 whitespace-nowrap"
          >
            <PlusCircle size={14} />
            Order Press Release
          </button>
        </div>
      </div>

      {/* Hero Announcement Feature */}
      {filteredReleases[0] && (
        <article className="relative overflow-hidden rounded-[18px] border border-accent/25 bg-gradient-to-br from-accent/5 via-[var(--p-card-bg)] to-accent/10 p-7 shadow-sm sm:p-9">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="p-badge ok">Featured Wire Release</span>
            <span className="text-ink-2">
              {new Date(filteredReleases[0].createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>

          <h2 className="mt-3 text-[clamp(20px,2.4vw,28px)] font-bold tracking-tight text-ink">
            <Link
              href={`/newsroom/${filteredReleases[0].id}`}
              className="hover:text-accent transition hover:underline"
            >
              {filteredReleases[0].headline}
            </Link>
          </h2>

          <p className="mt-3 max-w-4xl text-[14.5px] leading-relaxed text-ink-2">
            {filteredReleases[0].body}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--p-border)] pt-4">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-2">
              <Radio size={13} className="text-accent" />
              <span>Syndicated Outlets:</span>
              {filteredReleases[0].targetOutlets.map((outlet) => (
                <span
                  key={outlet}
                  className="rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent"
                >
                  {outlet}
                </span>
              ))}
            </div>

            <Link
              href={`/newsroom/${filteredReleases[0].id}`}
              className="p-link text-[13px] font-semibold flex items-center gap-1 text-accent"
            >
              View Full Announcement <ExternalLink size={13} />
            </Link>
          </div>
        </article>
      )}

      {/* Grid of Remaining Releases */}
      <div className="grid gap-6 sm:grid-cols-2">
        {filteredReleases.slice(1).map((release) => (
          <article
            key={release.id}
            className="flex flex-col justify-between rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6 shadow-sm transition hover:border-accent hover:shadow"
          >
            <div>
              <div className="flex items-center justify-between text-[12px] text-ink-2">
                <span className="flex items-center gap-1 font-medium">
                  <Newspaper size={13} className="text-accent" />
                  WAIMS Newsdesk
                </span>
                <time dateTime={release.createdAt}>
                  {new Date(release.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
              </div>

              <h3 className="mt-3 text-[17px] font-semibold leading-snug text-ink">
                <Link
                  href={`/newsroom/${release.id}`}
                  className="hover:text-accent transition"
                >
                  {release.headline}
                </Link>
              </h3>

              <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-ink-2">
                {release.body}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--p-border)] pt-3.5">
              <div className="flex flex-wrap gap-1">
                {release.targetOutlets.slice(0, 2).map((o) => (
                  <span
                    key={o}
                    className="rounded bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent"
                  >
                    {o}
                  </span>
                ))}
                {release.targetOutlets.length > 2 && (
                  <span className="text-[11px] text-ink-2">
                    +{release.targetOutlets.length - 2} more
                  </span>
                )}
              </div>

              <span className={`p-badge ${release.status === 'distributed' ? 'ok' : 'warn'} text-[11px]`}>
                {release.status === 'distributed' ? 'Distributed' : 'Editorial Review'}
              </span>
            </div>
          </article>
        ))}
      </div>

      {filteredReleases.length === 0 && (
        <div className="rounded-[14px] border border-dashed border-[var(--p-border)] p-12 text-center">
          <Newspaper size={32} className="mx-auto text-ink-2" />
          <h3 className="mt-3 text-[16px] font-semibold text-ink">No press releases match your filter</h3>
          <p className="mt-1 text-[13px] text-ink-2">Try clearing your search query or selecting &quot;All Wires&quot;.</p>
        </div>
      )}

      {/* Order Press Release Add-on Modal */}
      {isOrderModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[16px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setIsOrderModalOpen(false)}
              aria-label="Close dialog"
              className="absolute right-4 top-4 rounded-full p-1.5 text-ink-2 hover:bg-[var(--p-hover)]"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2 text-accent">
              <Sparkles size={20} />
              <span className="text-[12px] font-bold uppercase tracking-wider">
                WAIMS Add-on Catalogue
              </span>
            </div>
            <h2 className="mt-1 text-[20px] font-bold text-ink">
              Order Press Release & Media Wire Distribution
            </h2>
            <p className="mt-1 text-[13px] text-ink-2">
              Get syndicated newsroom coverage across PTI, ANI, and Indian academic feeds upon editorial approval.
            </p>

            {orderSuccess ? (
              <div className="my-8 rounded-[12px] bg-emerald-500/10 p-6 text-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle size={36} className="mx-auto" />
                <h3 className="mt-2 text-[16px] font-bold">Press Release Order Placed!</h3>
                <p className="mt-1 text-[13px]">
                  Your draft has been submitted to the WAIMS Editorial Review Desk. It will be published to the newsroom once approved.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCreateOrder} className="mt-5 grid gap-4">
                <div>
                  <label htmlFor="order-book-id" className="block text-[12.5px] font-semibold text-ink">
                    Associated Publication / Book ID
                  </label>
                  <input
                    id="order-book-id"
                    type="text"
                    required
                    value={orderBookId}
                    onChange={(e) => setOrderBookId(e.target.value)}
                    placeholder="e.g. book-indic-linguistics-01"
                    className="mt-1 w-full rounded-[9px] border border-[var(--p-border)] bg-[var(--p-bg)] p-2.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="order-headline" className="block text-[12.5px] font-semibold text-ink">
                    Announcement Headline (15–180 chars)
                  </label>
                  <input
                    id="order-headline"
                    type="text"
                    required
                    minLength={15}
                    maxLength={180}
                    value={orderHeadline}
                    onChange={(e) => setOrderHeadline(e.target.value)}
                    placeholder="e.g. Breakthrough Findings on Clean Water Tech Published by WAIMS Press"
                    className="mt-1 w-full rounded-[9px] border border-[var(--p-border)] bg-[var(--p-bg)] p-2.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="order-body" className="block text-[12.5px] font-semibold text-ink">
                    Press Release Body / Draft
                  </label>
                  <textarea
                    id="order-body"
                    required
                    rows={4}
                    minLength={50}
                    value={orderBody}
                    onChange={(e) => setOrderBody(e.target.value)}
                    placeholder="Describe the milestone, research findings, authors, institutional affiliations, and public relevance..."
                    className="mt-1 w-full rounded-[9px] border border-[var(--p-border)] bg-[var(--p-bg)] p-2.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-ink">
                    Select Target Syndicate Wires
                  </label>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {WIRE_OUTLETS.map((wire) => {
                      const isChecked = selectedWires.includes(wire);
                      return (
                        <label
                          key={wire}
                          className={`flex cursor-pointer items-center gap-2 rounded-[8px] border p-2.5 text-[12.5px] transition ${
                            isChecked
                              ? 'border-accent bg-accent-soft text-ink font-medium'
                              : 'border-[var(--p-border)] bg-[var(--p-bg)] text-ink-2'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleWire(wire)}
                            className="rounded border-[var(--p-border)] text-accent focus:ring-accent"
                          />
                          <span>{wire}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Pricing Card */}
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--p-border)] bg-[var(--p-bg)] p-3.5 text-[13px]">
                  <div>
                    <span className="font-semibold text-ink">Add-on Fee: ₹4,999</span>
                    <span className="block text-[11px] text-ink-2">+ 18% GST (₹5,899 incl. taxes)</span>
                  </div>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Syndication Guaranteed
                  </span>
                </div>

                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOrderModalOpen(false)}
                    className="p-btn secondary slim"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="p-btn primary slim flex items-center gap-1.5"
                  >
                    {isSubmitting ? 'Submitting Order...' : 'Confirm & Order Wire (₹5,899)'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
