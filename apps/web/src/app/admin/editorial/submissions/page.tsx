'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { type Submission, type SubmissionStatus } from '@waims/types';

export default function EditorialQueuePage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const url = statusFilter !== 'all' ? `/api/editorial/submissions?status=${statusFilter}` : '/api/editorial/submissions';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && Array.isArray(data.submissions)) {
        setSubmissions(data.submissions);
      }
    } catch {
      setMessage({ text: 'Failed to fetch editorial queue', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [statusFilter]);

  const handleAssign = async () => {
    if (!selectedSub || !reviewerId) return;
    setAssigning(true);
    try {
      const res = await fetch(`/api/editorial/submissions/${selectedSub.id}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerId,
          reviewerName: reviewerName || reviewerId,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({ text: `Reviewer assigned successfully for "${selectedSub.title}".`, type: 'success' });
        setSelectedSub(null);
        setReviewerId('');
        setReviewerName('');
        await fetchSubmissions();
      } else {
        setMessage({ text: data.error || 'Failed to assign reviewer', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Error assigning reviewer', type: 'error' });
    } finally {
      setAssigning(false);
    }
  };

  const getStatusBadge = (status: SubmissionStatus) => {
    switch (status) {
      case 'submitted':
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">Submitted</span>;
      case 'in_review':
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800">In Review</span>;
      case 'revisions_requested':
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">Revisions Needed</span>;
      case 'accepted':
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">Accepted</span>;
      case 'rejected':
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-rose-100 text-rose-800">Rejected</span>;
      default:
        return <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const getChecksBadge = (checks?: Submission['automatedChecks']) => {
    if (!checks) return null;
    switch (checks.status) {
      case 'passed':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Checks: Passed</span>;
      case 'warnings':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-50 text-amber-700 border border-amber-200">Checks: Warnings</span>;
      case 'failed':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200">Checks: Failed</span>;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <header className="bg-white border-b border-slate-200 px-6 py-5 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              AI-assisted Editorial Review Queue
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review, assign proofreaders, inspect automated checks, and record publication decisions.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm border border-slate-300 rounded-md px-3 py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="in_review">In Review</option>
              <option value="revisions_requested">Revisions Requested</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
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

        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading submissions...</div>
          ) : submissions.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              No submissions match the selected filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3">Manuscript</th>
                  <th className="px-6 py-3">Author</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Automated Checks</th>
                  <th className="px-6 py-3">Assigned Reviewer</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900 line-clamp-1">{sub.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Version {sub.lockedVersion} &bull; {sub.publicationType.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{sub.authorName}</td>
                    <td className="px-6 py-4">{getStatusBadge(sub.status)}</td>
                    <td className="px-6 py-4">
                      {getChecksBadge(sub.automatedChecks)}
                      {sub.automatedChecks && (
                        <div className="text-[11px] text-slate-400 mt-1">
                          Sim: {sub.automatedChecks.similarityPercent}% &bull; AI: {sub.automatedChecks.aiAssistancePercent}%
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {sub.assignedReviewerName ? (
                        <div>
                          <span className="font-medium text-slate-800">{sub.assignedReviewerName}</span>
                          {sub.dueDate && (
                            <div className="text-[11px] text-slate-400">
                              Due: {new Date(sub.dueDate).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button
                        onClick={() => setSelectedSub(sub)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                      >
                        {sub.assignedReviewerId ? 'Reassign' : 'Assign'}
                      </button>
                      <Link
                        href={`/admin/editorial/review/${sub.id}`}
                        className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded transition"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Assignment Modal */}
      {selectedSub && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Assign Proofreader
            </h3>
            <p className="text-xs text-slate-500 mb-4 line-clamp-1">
              Manuscript: &quot;{selectedSub.title}&quot;
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Reviewer ID
                </label>
                <input
                  type="text"
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  placeholder="e.g. proofreader-10"
                  className="w-full text-sm border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Reviewer Full Name
                </label>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g. Dr. Ananya Roy"
                  className="w-full text-sm border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAssign}
                disabled={assigning || !reviewerId}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-sm font-semibold shadow-sm transition disabled:opacity-50"
              >
                {assigning ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

