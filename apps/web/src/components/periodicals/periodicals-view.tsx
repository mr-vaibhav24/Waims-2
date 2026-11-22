'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Periodical, PeriodicalIssue, CallForPapers } from '@waims/types';
import {
  BookOpen,
  Calendar,
  Layers,
  ArrowRight,
  Search,
  Sparkles,
  Send,
  Users,
  CheckCircle,
} from 'lucide-react';

interface Props {
  initialPeriodicals: Periodical[];
  initialIssuesMap: Record<string, PeriodicalIssue[]>;
  initialCfps: Array<CallForPapers & { periodicalTitle: string; issn: string }>;
}

export function PeriodicalsView({
  initialPeriodicals,
  initialIssuesMap,
  initialCfps,
}: Props) {
  const [activeTab, setActiveTab] = useState<'all' | 'journals' | 'magazines' | 'cfps'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPeriodicalForSubmit, setSelectedPeriodicalForSubmit] = useState<string | null>(null);
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalAbstract, setProposalAbstract] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const filteredPeriodicals = initialPeriodicals.filter((p) => {
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'journals' && p.type === 'journal') ||
      (activeTab === 'magazines' && p.type === 'magazine');
    const matchesSearch =
      !searchQuery.trim() ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.issn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const filteredCfps = initialCfps.filter((c) => {
    return (
      !searchQuery.trim() ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.topics.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalTitle || !proposalAbstract) return;
    setSubmitSuccess(true);
    setTimeout(() => {
      setSubmitSuccess(false);
      setSelectedPeriodicalForSubmit(null);
      setProposalTitle('');
      setProposalAbstract('');
    }, 2500);
  };

  return (
    <div className="grid gap-10">
      {/* Search and Navigation Bar */}
      <div className="flex flex-col gap-4 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            type="search"
            placeholder="Search journals, ISSNs, topics, issues..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-bg)] py-2 pl-9 pr-3 text-[13.5px] text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: 'All Periodicals' },
            { id: 'journals' as const, label: 'Peer-Reviewed Journals' },
            { id: 'magazines' as const, label: 'Academic Magazines' },
            { id: 'cfps' as const, label: `Calls for Papers (${initialCfps.length})` },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-full px-3.5 py-1 text-[12.5px] font-medium transition ${
                activeTab === id
                  ? 'bg-accent text-white shadow-sm'
                  : 'bg-[var(--p-hover)] text-ink-2 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'cfps' ? (
        /* Calls for Papers dedicated view */
        <div className="grid gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-ink">Active Calls for Papers (CFP)</h2>
            <span className="text-[13px] text-ink-2">Blind Peer Review · Rapid Turnaround</span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {filteredCfps.map((cfp) => (
              <div
                key={cfp.id}
                className="flex flex-col justify-between rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6 shadow-sm transition hover:border-accent"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-accent">{cfp.periodicalTitle}</span>
                    <span className="font-mono text-ink-2">ISSN: {cfp.issn}</span>
                  </div>

                  <h3 className="mt-2.5 text-[17px] font-bold text-ink">{cfp.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{cfp.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cfp.topics.map((topic) => (
                      <span
                        key={topic}
                        className="rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--p-border)] pt-4">
                  <div className="text-[12px] text-ink-2">
                    <span className="block font-medium text-ink">Submission Deadline:</span>
                    <time className="font-semibold text-amber-600 dark:text-amber-400">
                      {new Date(cfp.deadline).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </time>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedPeriodicalForSubmit(cfp.periodicalTitle)}
                    className="p-btn primary slim flex items-center gap-1.5"
                  >
                    <Send size={13} />
                    Submit Proposal
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Periodicals Grid & Issues Archive */
        <div className="grid gap-8">
          {filteredPeriodicals.map((periodical) => {
            const issues = initialIssuesMap[periodical.id] || [];

            return (
              <div
                key={periodical.id}
                className="rounded-[16px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6 shadow-sm transition hover:shadow-md sm:p-8"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`p-badge ${periodical.type === 'journal' ? 'ok' : 'accent'}`}>
                        {periodical.type === 'journal' ? 'Refereed Journal' : 'Annual Magazine'}
                      </span>
                      <span className="font-mono text-[12px] font-bold text-ink">
                        ISSN: {periodical.issn}
                      </span>
                      <span className="text-[12px] text-ink-2">· {periodical.frequency}</span>
                    </div>

                    <h2 className="mt-2 text-[22px] font-bold tracking-tight text-ink">
                      <Link
                        href={`/periodicals/${periodical.id}`}
                        className="hover:text-accent transition hover:underline"
                      >
                        {periodical.title}
                      </Link>
                    </h2>

                    <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
                      {periodical.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-2">
                      <Users size={13} className="text-accent" />
                      <span className="font-semibold text-ink">Editorial Board:</span>
                      <span>{periodical.editorialBoard.join(' · ')}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                    <Link
                      href={`/periodicals/${periodical.id}`}
                      className="p-btn primary slim flex items-center gap-1.5"
                    >
                      <BookOpen size={14} />
                      Browse Journal
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedPeriodicalForSubmit(periodical.title)}
                      className="p-btn secondary slim flex items-center gap-1.5"
                    >
                      <Send size={13} />
                      Call for Papers
                    </button>
                  </div>
                </div>

                {/* Published Issues Shelf */}
                <div className="mt-6 border-t border-[var(--p-border)] pt-5">
                  <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                    <Layers size={14} className="text-accent" />
                    Archive of Published Issues ({issues.length} available)
                  </h3>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {issues.map((issue) => (
                      <div
                        key={issue.id}
                        className="flex flex-col justify-between rounded-[10px] border border-[var(--p-border)] bg-[var(--p-bg)] p-4 text-[12.5px] transition hover:border-accent"
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-ink-2">
                            <span className="font-bold text-accent">
                              Vol. {issue.volume}, No. {issue.issueNumber}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar size={11} />
                              {new Date(issue.publicationDate).toLocaleDateString('en-IN', {
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-semibold leading-snug text-ink">
                            {issue.title}
                          </h4>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[var(--p-border)] pt-2 text-[11px] text-ink-2">
                          <span>{issue.articlesCount} Peer-Reviewed Articles</span>
                          <span className="font-semibold text-accent">Open Access</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submit Paper / Abstract Modal */}
      {selectedPeriodicalForSubmit && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[16px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-accent">
              <Sparkles size={18} />
              <span className="text-[12px] font-bold uppercase tracking-wider">
                Call for Papers Submission Desk
              </span>
            </div>
            <h2 className="mt-1 text-[19px] font-bold text-ink">
              Submit Manuscript to {selectedPeriodicalForSubmit}
            </h2>
            <p className="mt-1 text-[13px] text-ink-2">
              Manuscripts undergo double-blind peer review with confirmed Qrate scoring.
            </p>

            {submitSuccess ? (
              <div className="my-8 rounded-[12px] bg-emerald-500/10 p-6 text-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle size={36} className="mx-auto" />
                <h3 className="mt-2 text-[16px] font-bold">Paper Proposal Submitted!</h3>
                <p className="mt-1 text-[13px]">
                  Your manuscript abstract has been routed to the editorial board. You will receive acknowledgement within 48 hours.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitProposal} className="mt-5 grid gap-4">
                <div>
                  <label htmlFor="proposal-title" className="block text-[12.5px] font-semibold text-ink">
                    Paper Title
                  </label>
                  <input
                    id="proposal-title"
                    type="text"
                    required
                    value={proposalTitle}
                    onChange={(e) => setProposalTitle(e.target.value)}
                    placeholder="e.g. Acoustic Phonetic Modeling for Bhojpuri Dialects"
                    className="mt-1 w-full rounded-[9px] border border-[var(--p-border)] bg-[var(--p-bg)] p-2.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="proposal-abstract" className="block text-[12.5px] font-semibold text-ink">
                    Structured Abstract (200–500 words)
                  </label>
                  <textarea
                    id="proposal-abstract"
                    required
                    rows={5}
                    value={proposalAbstract}
                    onChange={(e) => setProposalAbstract(e.target.value)}
                    placeholder="Objectives, methodology, primary findings, and theoretical contribution..."
                    className="mt-1 w-full rounded-[9px] border border-[var(--p-border)] bg-[var(--p-bg)] p-2.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPeriodicalForSubmit(null)}
                    className="p-btn secondary slim"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="p-btn primary slim flex items-center gap-1.5">
                    Submit to Editorial Desk <ArrowRight size={13} />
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
