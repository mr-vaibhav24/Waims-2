'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { type Submission, type ReviewComment, type EditorialDecision } from '@waims/types';

export default function EditorialReviewWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: submissionId } = use(params);

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [decision, setDecision] = useState<EditorialDecision | null>(null);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [recommendation, setRecommendation] = useState<ReviewComment['recommendation']>('neutral');
  const [decisionType, setDecisionType] = useState<'accepted' | 'revisions_requested' | 'rejected'>('accepted');
  const [decisionRationale, setDecisionRationale] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/editorial/submissions/${submissionId}`);
      const data = await res.json();
      if (data.success) {
        setSubmission(data.submission);
        if (data.decision) setDecision(data.decision);
      }

      const commentsRes = await fetch(`/api/editorial/submissions/${submissionId}/comments`);
      const commentsData = await commentsRes.json();
      if (commentsData.success && Array.isArray(commentsData.comments)) {
        setComments(commentsData.comments);
      }
    } catch {
      setMessage({ text: 'Failed to fetch submission details', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [submissionId]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`/api/editorial/submissions/${submissionId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentText: newComment,
          recommendation,
          authorVisible: true,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setNewComment('');
        setMessage({ text: 'Review comment posted.', type: 'success' });
        await fetchDetails();
      } else {
        setMessage({ text: data.error || 'Failed to post comment', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Error posting comment', type: 'error' });
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleRecordDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (decisionRationale.trim().length < 10) {
      setMessage({ text: 'Decision rationale must be at least 10 characters', type: 'error' });
      return;
    }

    setSubmittingDecision(true);
    try {
      const res = await fetch(`/api/editorial/submissions/${submissionId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: decisionType,
          rationale: decisionRationale,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({
          text: `Formal decision recorded: ${decisionType.toUpperCase()}. Author notified.`,
          type: 'success',
        });
        setSubmission(data.submission);
        setDecision(data.decision);
      } else {
        setMessage({ text: data.error || 'Failed to record decision', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Error recording decision', type: 'error' });
    } finally {
      setSubmittingDecision(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading editorial review workspace...
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-lg font-bold text-slate-900 mb-2">Submission Not Found</h2>
        <Link href="/admin/editorial/submissions" className="text-sm text-indigo-600 hover:underline">
          &larr; Return to Editorial Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link
              href="/admin/editorial/submissions"
              className="text-sm font-medium text-slate-500 hover:text-slate-800 transition"
            >
              &larr; Queue
            </Link>
            <div>
              <h1 className="text-lg font-bold text-slate-900 line-clamp-1">{submission.title}</h1>
              <p className="text-xs text-slate-500">
                Author: {submission.authorName} &bull; Locked Version {submission.lockedVersion} &bull;{' '}
                {submission.publicationType.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 uppercase tracking-wider">
              {submission.status.replace('_', ' ')}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {message && (
          <div
            className={`mb-6 p-4 rounded-md text-sm font-medium flex items-center justify-between ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-slate-600">
              &times;
            </button>
          </div>
        )}

        {/* Automated Checks Report Bar */}
        {submission.automatedChecks && (
          <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm mb-6">
            <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                  Automated Pre-Review Checks Report
                </h2>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                Checked at {new Date(submission.automatedChecks.checkedAt).toLocaleTimeString()}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">Grammar & Spell</div>
                <div className="text-xl font-bold text-slate-900">
                  {submission.automatedChecks.grammarIssuesCount} Flags
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">Similarity / Corpus</div>
                <div className="text-xl font-bold text-slate-900">
                  {submission.automatedChecks.similarityPercent}%
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">AI-Assistance Est.</div>
                <div className="text-xl font-bold text-slate-900">
                  {submission.automatedChecks.aiAssistancePercent}%
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">Length Standard</div>
                <div className="text-xl font-bold text-slate-900 capitalize">
                  {submission.automatedChecks.wordCountStatus.replace('_', ' ')}
                </div>
                <div className="text-[11px] text-slate-400">{submission.automatedChecks.wordCount} words</div>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Locked Manuscript Text */}
          <div className="lg:col-span-7 bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
              Locked Manuscript Content (v{submission.lockedVersion})
            </h3>
            <div className="text-sm font-serif leading-relaxed text-slate-800 whitespace-pre-wrap max-h-[600px] overflow-y-auto pr-2">
              {submission.lockedContentText}
            </div>
          </div>

          {/* Right Column: Review Comments & Editorial Decision */}
          <div className="lg:col-span-5 space-y-6">
            {/* Inline Review Comments Thread */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                Review Comments & Recommendations ({comments.length})
              </h3>

              <div className="space-y-3 max-h-[300px] overflow-y-auto mb-4 pr-1">
                {comments.length === 0 ? (
                  <div className="text-xs text-slate-400 italic py-4 text-center">
                    No review comments recorded yet.
                  </div>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-800">{c.reviewerName}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-200 text-slate-700">
                          {c.recommendation.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-slate-700 mb-1.5">{c.commentText}</p>
                      {c.authorResponse && (
                        <div className="mt-2 pt-1.5 border-t border-slate-200 text-[11px] text-indigo-900 bg-indigo-50/50 p-1.5 rounded">
                          <span className="font-semibold">Author response:</span> {c.authorResponse}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment Form */}
              <form onSubmit={handleAddComment} className="space-y-3 pt-3 border-t border-slate-100">
                <textarea
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Leave actionable editorial feedback or note..."
                  className="w-full text-xs border border-slate-300 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />

                <div className="flex items-center justify-between">
                  <select
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value as any)}
                    className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 focus:outline-none"
                  >
                    <option value="neutral">Neutral Note</option>
                    <option value="minor_revision">Minor Revision</option>
                    <option value="major_revision">Major Revision</option>
                    <option value="accept">Recommend Accept</option>
                    <option value="reject">Recommend Reject</option>
                  </select>

                  <button
                    type="submit"
                    disabled={submittingComment || !newComment.trim()}
                    className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-semibold shadow-sm transition disabled:opacity-50"
                  >
                    {submittingComment ? 'Posting...' : 'Post Comment'}
                  </button>
                </div>
              </form>
            </div>

            {/* Formal Decision Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                Formal Editorial Decision
              </h3>

              {decision ? (
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-900 uppercase">
                      Decision: {decision.decision.replace('_', ' ')}
                    </span>
                    <span className="text-slate-400">
                      {new Date(decision.decidedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-slate-700 mb-2 italic">
                    &quot;{decision.rationale}&quot;
                  </p>
                  <div className="text-[11px] text-slate-400">
                    Recorded by {decision.editorName}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRecordDecision} className="space-y-3">
                  <div className="flex gap-2">
                    {(['accepted', 'revisions_requested', 'rejected'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDecisionType(t)}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded capitalize border transition ${
                          decisionType === t
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {t.replace('_', ' ')}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Decision Rationale (Mandatory)
                    </label>
                    <textarea
                      rows={3}
                      value={decisionRationale}
                      onChange={(e) => setDecisionRationale(e.target.value)}
                      placeholder="Explain the academic and editorial justification for this decision..."
                      className="w-full text-xs border border-slate-300 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingDecision || decisionRationale.trim().length < 10}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold uppercase tracking-wider shadow-sm transition disabled:opacity-50"
                  >
                    {submittingDecision ? 'Recording...' : 'Record Decision & Notify Author'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

