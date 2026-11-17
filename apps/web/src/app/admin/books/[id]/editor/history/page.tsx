'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import {
  type DocumentSnapshot,
  type DocumentDiffResponse,
  type AutosaveStatus,
} from '@waims/types';

export default function DocumentHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: documentId } = use(params);

  const [snapshots, setSnapshots] = useState<DocumentSnapshot[]>([]);
  const [selectedSnapshot, setSelectedSnapshot] = useState<DocumentSnapshot | null>(null);
  const [compareSnapshot, setCompareSnapshot] = useState<DocumentSnapshot | null>(null);
  const [diffResult, setDiffResult] = useState<DocumentDiffResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [diffLoading, setDiffLoading] = useState(false);
  const [autosaveStatus] = useState<AutosaveStatus>('saved');
  const [restoring, setRestoring] = useState(false);
  const [restoreReason, setRestoreReason] = useState('');
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchSnapshots = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/snapshots`);
      const data = await res.json();
      if (data.success && Array.isArray(data.snapshots)) {
        setSnapshots(data.snapshots);
        if (data.snapshots.length > 0) {
          setSelectedSnapshot(data.snapshots[0]);
          if (data.snapshots.length > 1) {
            setCompareSnapshot(data.snapshots[1]);
          }
        }
      }
    } catch {
      setMessage({ text: 'Failed to fetch document version history', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshots();
  }, [documentId]);

  useEffect(() => {
    if (!selectedSnapshot || !compareSnapshot) {
      setDiffResult(null);
      return;
    }

    const fetchDiff = async () => {
      setDiffLoading(true);
      try {
        const res = await fetch(
          `/api/documents/${documentId}/diff?from=${compareSnapshot.id}&to=${selectedSnapshot.id}`
        );
        const data = await res.json();
        if (data.success) {
          setDiffResult(data.diff);
        }
      } catch {
        setDiffResult(null);
      } finally {
        setDiffLoading(false);
      }
    };

    fetchDiff();
  }, [documentId, selectedSnapshot, compareSnapshot]);

  const handleRestore = async () => {
    if (!selectedSnapshot) return;
    setRestoring(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshotId: selectedSnapshot.id,
          reason: restoreReason || `Restored from version ${selectedSnapshot.version}`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({
          text: `Document successfully restored to Version ${selectedSnapshot.version}. Safety backup saved.`,
          type: 'success',
        });
        setShowRestoreModal(false);
        setRestoreReason('');
        await fetchSnapshots();
      } else {
        setMessage({ text: data.error || 'Failed to restore snapshot', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Error restoring snapshot', type: 'error' });
    } finally {
      setRestoring(false);
    }
  };

  const getTriggerBadge = (trigger: string) => {
    switch (trigger) {
      case 'manual':
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-blue-100 text-blue-800">Manual Save</span>;
      case 'timer':
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-100 text-slate-700">Autosave</span>;
      case 'ai_accept':
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-purple-100 text-purple-800">AI Accepted</span>;
      case 'admin_edit':
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-amber-100 text-amber-800">Admin Edit</span>;
      case 'restore':
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-emerald-100 text-emerald-800">Restored</span>;
      default:
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-gray-100 text-gray-800">{trigger}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link
              href={`/admin/books/${documentId}/editor`}
              className="text-sm font-medium text-slate-500 hover:text-slate-800 transition"
            >
              &larr; Back to Editor
            </Link>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Version History & Autosave
            </h1>
            <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-emerald-100 text-emerald-800 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {autosaveStatus === 'saved' ? 'Autosave Active' : autosaveStatus}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            {selectedSnapshot && (
              <button
                onClick={() => setShowRestoreModal(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-sm font-medium shadow-sm transition"
              >
                Restore to v{selectedSnapshot.version}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Snapshot Timeline List */}
          <div className="lg:col-span-4 bg-white rounded-lg border border-slate-200 p-4 shadow-sm h-[calc(100vh-160px)] overflow-y-auto">
            <h2 className="text-sm font-semibold text-slate-700 mb-3 uppercase tracking-wider">
              Document Snapshots ({snapshots.length})
            </h2>

            {loading ? (
              <div className="text-sm text-slate-500 py-8 text-center">Loading versions...</div>
            ) : snapshots.length === 0 ? (
              <div className="text-sm text-slate-500 py-8 text-center">No snapshots recorded yet.</div>
            ) : (
              <div className="space-y-2">
                {snapshots.map((snap) => {
                  const isSelected = selectedSnapshot?.id === snap.id;
                  const isCompare = compareSnapshot?.id === snap.id;

                  return (
                    <div
                      key={snap.id}
                      onClick={() => setSelectedSnapshot(snap)}
                      className={`p-3 rounded-lg border cursor-pointer transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-sm text-slate-900">
                          Version {snap.version}
                        </span>
                        {getTriggerBadge(snap.trigger)}
                      </div>

                      <div className="text-xs text-slate-600 line-clamp-1 mb-2 font-medium">
                        {snap.title || 'Untitled snapshot'}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{new Date(snap.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span>{snap.wordCount} words</span>
                        <span>By {snap.authorName}</span>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCompareSnapshot(snap);
                          }}
                          className={`hover:underline font-medium ${
                            isCompare ? 'text-indigo-600 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {isCompare ? 'Comparing Base' : 'Set as Comparison Base'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Diff & Preview Pane */}
          <div className="lg:col-span-8 bg-white rounded-lg border border-slate-200 p-6 shadow-sm h-[calc(100vh-160px)] flex flex-col">
            {selectedSnapshot ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">
                      {selectedSnapshot.title || `Version ${selectedSnapshot.version}`}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Created on {new Date(selectedSnapshot.createdAt).toLocaleString()} by{' '}
                      <span className="font-medium text-slate-700">{selectedSnapshot.authorName}</span> ({selectedSnapshot.authorRole}) &bull;{' '}
                      {selectedSnapshot.wordCount} words &bull; {selectedSnapshot.characterCount} chars
                    </p>
                  </div>

                  {compareSnapshot && diffResult && (
                    <div className="flex items-center gap-3 text-xs bg-slate-50 px-3 py-1.5 rounded-md border border-slate-200">
                      <span className="font-medium text-slate-600">
                        Diff with v{compareSnapshot.version}:
                      </span>
                      <span className="text-emerald-700 font-semibold">
                        +{diffResult.additionsCount} words
                      </span>
                      <span className="text-rose-700 font-semibold">
                        -{diffResult.deletionsCount} words
                      </span>
                    </div>
                  )}
                </div>

                {/* Diff Viewer Pane */}
                <div className="flex-1 overflow-y-auto pr-2">
                  {diffLoading ? (
                    <div className="py-12 text-center text-sm text-slate-400">
                      Computing word-level diff...
                    </div>
                  ) : diffResult && diffResult.chunks.length > 0 ? (
                    <div className="text-sm leading-relaxed font-serif text-slate-800 whitespace-pre-wrap">
                      {diffResult.chunks.map((chunk, idx) => {
                        if (chunk.type === 'added') {
                          return (
                            <span
                              key={idx}
                              className="bg-emerald-100 text-emerald-950 px-0.5 py-0.5 rounded font-medium border-b-2 border-emerald-400"
                              title="Added in this version"
                            >
                              {chunk.text}
                            </span>
                          );
                        }
                        if (chunk.type === 'removed') {
                          return (
                            <span
                              key={idx}
                              className="bg-rose-100 text-rose-950 px-0.5 py-0.5 rounded line-through opacity-75 border-b-2 border-rose-400"
                              title="Removed in this version"
                            >
                              {chunk.text}
                            </span>
                          );
                        }
                        return <span key={idx}>{chunk.text}</span>;
                      })}
                    </div>
                  ) : (
                    <div className="text-sm leading-relaxed font-serif text-slate-800 whitespace-pre-wrap">
                      {selectedSnapshot.contentText}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                Select a version from the left panel to inspect or compare.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Restore Confirmation Modal */}
      {showRestoreModal && selectedSnapshot && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              Restore to Version {selectedSnapshot.version}?
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              Restoring will revert active chapter content to this historical state. WAIMS will automatically
              create a safety backup of your current content so zero progress is lost.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Reason for Restore (Optional)
              </label>
              <input
                type="text"
                value={restoreReason}
                onChange={(e) => setRestoreReason(e.target.value)}
                placeholder="e.g. Reverting accidental section cut"
                className="w-full text-sm border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowRestoreModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestore}
                disabled={restoring}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-sm font-semibold shadow-sm transition disabled:opacity-50"
              >
                {restoring ? 'Restoring...' : 'Confirm Restore'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
