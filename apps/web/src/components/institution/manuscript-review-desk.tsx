'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  MessageSquare,
  Scissors,
  ArrowUp,
  ArrowDown,
  History,
  AlertCircle,
  BookOpen,
} from 'lucide-react';

export interface ChapterItem {
  id: string;
  bookId: string;
  bookTitle: string;
  chapterNumber: number;
  title: string;
  authorName: string;
  authorEmail: string;
  wordCount: number;
  pageCount: number;
  status: 'pending' | 'approved' | 'revision_requested' | 'trimmed';
  submittedAt: string;
  abstract?: string;
  contentSnippet?: string;
}

export interface AuditHistoryEntry {
  institutionId: string;
  chapterId: string;
  action: string;
  newOrder?: number;
  feedback?: string;
  auditedAt: string;
}

interface ManuscriptReviewDeskProps {
  institutionId: string;
  institutionName?: string;
}

export function ManuscriptReviewDesk({ institutionId, institutionName = 'Academic Institution' }: ManuscriptReviewDeskProps) {
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [history, setHistory] = useState<AuditHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [activeFeedbackModal, setActiveFeedbackModal] = useState<{
    chapterId: string;
    chapterTitle: string;
    action: 'trim' | 'request_revision';
  } | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const fetchDeskData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/institutions/${encodeURIComponent(institutionId)}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setChapters(data.queue || []);
        setHistory(data.history || []);
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => {
    fetchDeskData();
  }, [fetchDeskData]);

  const handleApprove = async (chapterId: string) => {
    try {
      setIsSubmitting(true);
      const res = await fetch(`/api/institutions/${encodeURIComponent(institutionId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          action: 'approve',
          feedback: 'Approved by institution admin.',
        }),
      });
      if (res.ok) {
        await fetchDeskData();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReorder = async (chapterId: string, direction: 'up' | 'down') => {
    const sorted = [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
    const index = sorted.findIndex((c) => c.id === chapterId);
    if (index === -1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const currentItem = sorted[index];
    const targetItem = sorted[targetIndex];
    if (!currentItem || !targetItem) return;

    const newOrder = targetItem.chapterNumber;

    try {
      setIsSubmitting(true);
      // Swap order
      await fetch(`/api/institutions/${encodeURIComponent(institutionId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: currentItem.id,
          action: 'reorder',
          newOrder,
          feedback: `Reordered to position ${newOrder}`,
        }),
      });

      await fetchDeskData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFeedbackModal || !feedbackText.trim()) return;

    try {
      setIsSubmitting(true);
      const res = await fetch(`/api/institutions/${encodeURIComponent(institutionId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: activeFeedbackModal.chapterId,
          action: activeFeedbackModal.action,
          feedback: feedbackText.trim(),
        }),
      });
      if (res.ok) {
        setActiveFeedbackModal(null);
        setFeedbackText('');
        await fetchDeskData();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredChapters = chapters
    .filter((c) => (filterStatus === 'all' ? true : c.status === filterStatus))
    .sort((a, b) => a.chapterNumber - b.chapterNumber);

  const stats = {
    total: chapters.length,
    approved: chapters.filter((c) => c.status === 'approved').length,
    pending: chapters.filter((c) => c.status === 'pending').length,
    revisions: chapters.filter((c) => c.status === 'revision_requested').length,
  };

  const statusBadge = (st: ChapterItem['status']) => {
    switch (st) {
      case 'approved':
        return <span className="p-badge ok inline-flex items-center gap-1"><CheckCircle size={11} /> Approved</span>;
      case 'revision_requested':
        return <span className="p-badge warn inline-flex items-center gap-1"><AlertCircle size={11} /> Changes Requested</span>;
      case 'trimmed':
        return <span className="p-badge info inline-flex items-center gap-1"><Scissors size={11} /> Trimmed</span>;
      default:
        return <span className="p-badge brand inline-flex items-center gap-1"><Clock size={11} /> Under Review</span>;
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Navigation Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/admin/institutions/${encodeURIComponent(institutionId)}`}
            className="p-link mb-2 inline-flex items-center gap-1.5 text-[13px]"
          >
            <ArrowLeft size={14} /> Back to Institution Overview
          </Link>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">Manuscript Review Desk</h1>
          <p className="mt-1 text-[14px] text-ink-2">
            Level-2 Editorial Verification for <span className="font-medium text-ink">{institutionName}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
          className="p-btn plain slim inline-flex items-center gap-1.5"
        >
          <History size={15} />
          <span>Audit Log ({history.length})</span>
        </button>
      </div>

      {/* Bento Stats Counters */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="p-card solid flex flex-col gap-1 p-4">
          <span className="text-[12px] font-medium text-ink-2">Total Chapters</span>
          <span className="text-[28px] font-bold text-ink">{stats.total}</span>
        </div>
        <div className="p-card solid flex flex-col gap-1 p-4">
          <span className="text-[12px] font-medium text-ink-2">Approved</span>
          <span className="text-[28px] font-bold text-emerald-600">{stats.approved}</span>
        </div>
        <div className="p-card solid flex flex-col gap-1 p-4">
          <span className="text-[12px] font-medium text-ink-2">Pending Review</span>
          <span className="text-[28px] font-bold text-sky-600">{stats.pending}</span>
        </div>
        <div className="p-card solid flex flex-col gap-1 p-4">
          <span className="text-[12px] font-medium text-ink-2">Revisions Needed</span>
          <span className="text-[28px] font-bold text-amber-600">{stats.revisions}</span>
        </div>
      </div>

      {/* Main Review Section + Audit Sidebar Drawer */}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* Chapters Queue */}
        <div className="flex flex-col gap-4">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--p-border)] pb-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-ink">Filter:</span>
              <div className="flex gap-1 text-[12px]">
                {['all', 'pending', 'approved', 'revision_requested'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`rounded-[8px] px-2.5 py-1 capitalize transition-colors ${
                      filterStatus === st
                        ? 'bg-accent font-semibold text-white'
                        : 'text-ink-2 hover:bg-[var(--p-hover)]'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-[12.5px] text-ink-3">
              Drag &amp; reorder controls enabled
            </span>
          </div>

          {loading ? (
            <div className="py-16 text-center text-ink-2">Loading submitted manuscripts...</div>
          ) : filteredChapters.length === 0 ? (
            <div className="p-card solid flex flex-col items-center gap-2 py-16 text-center">
              <BookOpen size={30} className="text-ink-2" />
              <p className="text-[14px] font-semibold text-ink">No chapters in this view</p>
              <p className="text-[12.5px] text-ink-2">All chapters have been processed or match other filters.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredChapters.map((ch, idx) => {
                const canMoveUp = idx > 0;
                const canMoveDown = idx < filteredChapters.length - 1;

                return (
                  <article
                    key={ch.id}
                    className="p-card solid flex flex-col gap-3 p-5 transition-shadow hover:shadow-sm"
                  >
                    {/* Header info */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {/* Order badge & reorder controls */}
                        <div className="flex flex-col items-center gap-1">
                          <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-accent-soft font-mono text-[13px] font-bold text-accent">
                            #{ch.chapterNumber}
                          </span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={!canMoveUp || isSubmitting}
                              onClick={() => handleReorder(ch.id, 'up')}
                              className="rounded p-1 text-ink-3 hover:bg-[var(--p-hover)] hover:text-ink disabled:opacity-30"
                              title="Move chapter earlier"
                              aria-label="Move chapter up"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveDown || isSubmitting}
                              onClick={() => handleReorder(ch.id, 'down')}
                              className="rounded p-1 text-ink-3 hover:bg-[var(--p-hover)] hover:text-ink disabled:opacity-30"
                              title="Move chapter later"
                              aria-label="Move chapter down"
                            >
                              <ArrowDown size={13} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[15px] font-bold text-ink">{ch.title}</h3>
                            {statusBadge(ch.status)}
                          </div>
                          <p className="mt-0.5 text-[12.5px] text-ink-2">
                            by {ch.authorName} ({ch.authorEmail})
                          </p>
                          <div className="mt-1 flex items-center gap-3 font-mono text-[11.5px] text-ink-3">
                            <span>{ch.wordCount.toLocaleString()} words</span>
                            <span>·</span>
                            <span>~{ch.pageCount} pages</span>
                            <span>·</span>
                            <span>
                              Submitted {new Date(ch.submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Abstract / Content preview */}
                    {ch.abstract && (
                      <div className="rounded-[10px] bg-slate-50 p-3 text-[12.5px] text-ink-2 dark:bg-slate-900/40">
                        <span className="font-semibold text-ink">Abstract: </span>
                        {ch.abstract}
                      </div>
                    )}

                    {/* Admin Action Buttons */}
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--p-border)] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveFeedbackModal({
                            chapterId: ch.id,
                            chapterTitle: ch.title,
                            action: 'trim',
                          })
                        }
                        className="p-btn plain slim inline-flex items-center gap-1.5 text-[12px]"
                      >
                        <Scissors size={13} />
                        Trim / Suggest Cuts
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveFeedbackModal({
                            chapterId: ch.id,
                            chapterTitle: ch.title,
                            action: 'request_revision',
                          })
                        }
                        className="p-btn plain slim inline-flex items-center gap-1.5 text-[12px] text-amber-600 hover:text-amber-700"
                      >
                        <MessageSquare size={13} />
                        Request Revision
                      </button>

                      <button
                        type="button"
                        disabled={ch.status === 'approved' || isSubmitting}
                        onClick={() => handleApprove(ch.id)}
                        className="p-btn primary slim inline-flex items-center gap-1.5 text-[12px] disabled:opacity-50"
                      >
                        <CheckCircle size={13} />
                        {ch.status === 'approved' ? 'Approved' : 'Approve Chapter'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Audit Log Timeline Sidebar */}
        <aside aria-label="Review audit history">
          <div className="p-card solid sticky top-20 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              <History size={16} />
              <span>Audit Trail (Level-2)</span>
            </div>
            <p className="text-[12px] text-ink-2">
              Every admin review decision, trimming action, and chapter reordering is cryptographically logged and audited.
            </p>

            <div className="flex flex-col divide-y divide-[var(--p-border)] text-[12px]">
              {history.length === 0 ? (
                <p className="py-6 text-center text-ink-3">No actions recorded in audit log yet.</p>
              ) : (
                history.map((entry, i) => (
                  <div key={i} className="flex flex-col gap-1 py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold uppercase tracking-wider text-accent text-[10.5px]">
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                      <time className="font-mono text-[10.5px] text-ink-3">
                        {new Date(entry.auditedAt).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>
                    <span className="font-medium text-ink truncate">Chapter: {entry.chapterId}</span>
                    {entry.feedback && (
                      <p className="text-ink-2 italic line-clamp-2">
                        &ldquo;{entry.feedback}&rdquo;
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Trim / Revision Modal Dialog */}
      {activeFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[16px] border border-[var(--p-border)] bg-[var(--p-surface)] p-6 shadow-2xl">
            <h3 className="text-[17px] font-bold text-ink">
              {activeFeedbackModal.action === 'trim' ? 'Trim & Cut Feedback' : 'Request Chapter Revisions'}
            </h3>
            <p className="mt-1 text-[13px] text-ink-2">
              Chapter: <span className="font-semibold text-ink">{activeFeedbackModal.chapterTitle}</span>
            </p>

            <form onSubmit={handleSubmitFeedback} className="mt-4 flex flex-col gap-4">
              <div>
                <label htmlFor="modal-feedback" className="block text-[12.5px] font-medium text-ink">
                  {activeFeedbackModal.action === 'trim'
                    ? 'Specify sections, passages, or paragraphs to trim:'
                    : 'Detail required edits, references, or improvements for author:'}
                </label>
                <textarea
                  id="modal-feedback"
                  rows={4}
                  required
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Provide precise editorial comments..."
                  className="mt-1.5 w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-3 text-[13px] text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveFeedbackModal(null)}
                  className="p-btn plain slim text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !feedbackText.trim()}
                  className="p-btn primary slim text-[13px]"
                >
                  {isSubmitting ? 'Recording...' : 'Submit & Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
