'use client';

import * as React from 'react';
import { Sparkles, Check, X, ChevronLeft, ChevronRight, CheckCheck, Trash2 } from 'lucide-react';
import type { BeautifySuggestion } from './use-beautify';

export interface BeautifyReviewBarProps {
  suggestions: BeautifySuggestion[];
  currentIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onAcceptCurrent: () => void;
  onRejectCurrent: () => void;
  onAcceptAll: () => void;
  onRejectAll: () => void;
}

export function BeautifyReviewBar({
  suggestions,
  currentIndex,
  onPrev,
  onNext,
  onAcceptCurrent,
  onRejectCurrent,
  onAcceptAll,
  onRejectAll,
}: BeautifyReviewBarProps) {
  if (suggestions.length === 0) return null;

  const current = suggestions[currentIndex];
  if (!current) return null;

  return (
    <aside
      className="p-glass sticky bottom-4 z-40 mx-auto w-full max-w-2xl rounded-[14px] border border-blue-200/80 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md"
      role="region"
      aria-label="AI Beautify Suggestions Review"
    >
      {/* Header with counter and badges */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--p-border)]">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-tr from-pink-500 to-orange-400 text-white shadow-xs">
            <Sparkles size={13} />
          </span>
          <span className="text-[13px] font-semibold text-ink">AI Beautify Review</span>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11.5px] font-medium text-blue-800">
            {currentIndex + 1} of {suggestions.length}
          </span>
        </div>

        {current.reason && (
          <span className="text-[11.5px] text-ink-2 bg-[var(--p-surface-2)] px-2 py-0.5 rounded-[5px]">
            {current.reason}
          </span>
        )}
      </div>

      {/* Difference Preview Box */}
      <div className="my-2.5 rounded-[8px] border border-[var(--p-border)] bg-[var(--p-surface-2)]/50 p-2.5 text-[13px] leading-relaxed">
        <div className="flex flex-wrap items-center gap-2">
          {current.original && (
            <span className="rounded bg-red-100/80 px-1.5 py-0.5 font-mono text-[12.5px] text-red-900 line-through decoration-red-600 decoration-2">
              {current.original}
            </span>
          )}
          <span className="text-ink-2/50 text-[11px] font-semibold">➔</span>
          {current.suggested && (
            <span className="rounded bg-emerald-100/90 px-1.5 py-0.5 font-mono text-[12.5px] font-medium text-emerald-900 underline decoration-emerald-600 decoration-2">
              {current.suggested}
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {/* Navigation Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous suggestion"
            title="Previous suggestion"
            className="grid h-7 w-7 place-items-center rounded-[6px] text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink disabled:opacity-30"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next suggestion"
            title="Next suggestion"
            className="grid h-7 w-7 place-items-center rounded-[6px] text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink disabled:opacity-30"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Individual Item Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRejectCurrent}
            className="p-btn plain slim flex items-center gap-1 text-[12px]"
          >
            <X size={13} />
            Reject
          </button>
          <button
            type="button"
            onClick={onAcceptCurrent}
            className="p-btn primary slim flex items-center gap-1 bg-[#1D41BD] text-[12px]"
          >
            <Check size={13} />
            Accept
          </button>
        </div>

        {/* Batch Actions */}
        <div className="flex items-center gap-1.5 border-l border-[var(--p-border)] pl-2">
          <button
            type="button"
            onClick={onRejectAll}
            className="p-btn plain slim text-danger text-[11.5px] flex items-center gap-1"
          >
            <Trash2 size={12} />
            Reject All
          </button>
          <button
            type="button"
            onClick={onAcceptAll}
            className="p-btn primary slim bg-emerald-700 hover:bg-emerald-800 text-[11.5px] flex items-center gap-1"
          >
            <CheckCheck size={13} />
            Accept All ({suggestions.length})
          </button>
        </div>
      </div>
    </aside>
  );
}
