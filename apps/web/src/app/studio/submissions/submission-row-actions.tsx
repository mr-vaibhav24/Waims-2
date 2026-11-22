'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Eye,
  PenLine,
  BookOpen,
  Headphones,
  Trash2,
  Loader2,
  X,
} from 'lucide-react';
import { withdrawSubmissionAction } from './actions';

export function SubmissionRowActions({
  submissionId,
  publicationId,
  title,
}: {
  submissionId: string;
  publicationId: string;
  title: string;
  status?: string;
}) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleWithdraw = async () => {
    setBusy(true);
    setError(null);
    const res = await withdrawSubmissionAction(submissionId);
    setBusy(false);
    if (res.ok) {
      setConfirmOpen(false);
    } else {
      setError(res.message || 'Could not withdraw submission.');
    }
  };

  const pubId = publicationId || submissionId;

  return (
    <div className="flex items-center justify-end gap-1.5">
      {/* 1. View Submission Status */}
      <Link
        href={`/studio/submissions/${submissionId}`}
        className="p-btn plain slim !py-1 text-[11.5px] hover:bg-stone-100 flex items-center gap-1"
        title="View review status and editor suggestions"
      >
        <Eye size={12} className="text-blue-700" />
        <span>View</span>
      </Link>

      {/* 2. Edit Manuscript in Studio */}
      <Link
        href={`/studio/books/${pubId}`}
        className="p-btn plain slim !py-1 text-[11.5px] hover:bg-stone-100 flex items-center gap-1"
        title="Edit draft manuscript in Book Studio"
      >
        <PenLine size={12} className="text-amber-700" />
        <span>Edit</span>
      </Link>

      {/* 3. Flipbook View */}
      <Link
        href={`/studio/books/${pubId}/read`}
        className="p-btn plain slim !py-1 text-[11.5px] hover:bg-stone-100 flex items-center gap-1"
        title="Read manuscript in 3D interactive Flipbook preview"
      >
        <BookOpen size={12} className="text-emerald-700" />
        <span>Flipbook</span>
      </Link>

      {/* 4. Text-to-Audio / Listen */}
      <Link
        href={`/studio/books/${pubId}/audio`}
        className="p-btn plain slim !py-1 text-[11.5px] hover:bg-stone-100 flex items-center gap-1"
        title="Listen to audio narration & manage read-along production"
      >
        <Headphones size={12} className="text-indigo-700" />
        <span>Audio</span>
      </Link>

      {/* 5. Withdraw / Delete */}
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="p-btn plain slim !py-1 text-[11.5px] text-rose-700 hover:bg-rose-50 flex items-center gap-1"
        title="Withdraw and delete this submission"
      >
        <Trash2 size={12} />
      </button>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-[14.5px] font-bold text-ink flex items-center gap-1.5 text-rose-700">
                <Trash2 size={16} /> Withdraw Submission
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-full p-1 text-ink-2 hover:bg-stone-100"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-[12.5px] text-ink leading-relaxed">
              Are you sure you want to withdraw <b>"{title}"</b>? This will cancel editorial review and remove the manuscript from the review queue. Your studio draft will remain intact.
            </p>

            {error && (
              <p className="text-[11.5px] text-rose-700 font-medium">{error}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="p-btn plain slim"
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={busy}
                className="p-btn plain slim bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                Withdraw
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
