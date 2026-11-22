'use client';

import * as React from 'react';
import type { DiffChunk, EditSuggestionRecord } from '@waims/types';
import {
  Check,
  CheckCheck,
  GitCompareArrows,
  History,
  Loader2,
  MessageSquare,
  PenLine,
  Send,
  X,
  Edit3,
  Eye,
  FileCheck2,
  Trash2,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { Dropdown } from '@waims/ui';
import {
  commentAction,
  decideAction,
  diffAction,
  loadTrackedAction,
  suggestAction,
} from '../../app/tracked-edits-actions';
import type { Scope, TrackedState } from '../../lib/tracked-edits';

type Tab = 'changes' | 'trail' | 'compare';
type ViewMode = 'suggesting' | 'direct' | 'clean';

const fmt = (d: string) =>
  new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const STATUS: Record<string, [string, string]> = {
  pending: ['warn', 'Pending'],
  accepted: ['ok', 'Accepted'],
  rejected: ['', 'Rejected'],
};

/**
 * Strips raw HTML tags and unescapes leaked HTML entities so that
 * raw JSX or HTML (`&lt;div className="p-head"&gt;`) never pollutes the editor view.
 */
function cleanManuscriptText(raw: string): string {
  if (!raw) return '';
  let s = raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ');

  // If raw contains actual HTML/JSX elements, extract readable text
  if (/<[a-z][\s\S]*>/i.test(s)) {
    s = s.replace(/<[^>]+>/g, ' ');
  }
  return s.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

/** Locate a pending suggestion in the current text (ranges drift after earlier accepts). */
function locate(text: string, s: EditSuggestionRecord) {
  if (s.originalText) {
    if (text.slice(s.rangeStart, s.rangeEnd) === s.originalText) {
      return [s.rangeStart, s.rangeEnd] as const;
    }
    const i = text.indexOf(s.originalText);
    return i >= 0 ? ([i, i + s.originalText.length] as const) : null;
  }
  return s.rangeStart <= text.length ? ([s.rangeStart, s.rangeStart] as const) : null;
}

/** Inline rendering with MS Word style tracked changes markup */
function InlineSuggestView({
  text,
  pending,
  active,
  onPick,
}: {
  text: string;
  pending: EditSuggestionRecord[];
  active: string | null;
  onPick: (id: string) => void;
}) {
  const marks = pending
    .map((s) => ({ s, r: locate(text, s) }))
    .filter((m) => m.r)
    .sort((a, b) => a.r![0] - b.r![0]);

  const out: React.ReactNode[] = [];
  let at = 0;

  for (const { s, r } of marks) {
    const [a, b] = r!;
    if (a < at) continue;
    out.push(text.slice(at, a));
    const isActive = active === s.id;

    out.push(
      <span
        key={s.id}
        onClick={(e) => {
          e.stopPropagation();
          onPick(s.id);
        }}
        data-sugg={s.id}
        className={`inline cursor-pointer rounded-[4px] px-0.5 transition-all ${
          isActive
            ? 'ring-2 ring-blue-600 bg-blue-100/40 shadow-xs'
            : 'hover:ring-1 hover:ring-blue-400'
        }`}
        title={`${s.suggestedByName} (${s.kind}): ${s.reason || 'Click to view / decide'}`}
      >
        {s.originalText && (
          <del className="bg-rose-100/90 text-rose-800 line-through decoration-rose-500 font-medium px-0.5 rounded-[2px]">
            {text.slice(a, b)}
          </del>
        )}
        {s.suggestedText && (
          <ins className="bg-emerald-100/90 text-emerald-800 underline decoration-emerald-600 font-semibold px-0.5 rounded-[2px]">
            {s.suggestedText}
          </ins>
        )}
      </span>
    );
    at = b;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

export function TrackedEdits({
  scope,
  submissionId,
  canSuggest,
  canDecide,
  initial,
}: {
  scope: Scope;
  submissionId: string;
  canSuggest: boolean;
  canDecide: boolean;
  initial: TrackedState | null;
}) {
  const [st, setSt] = React.useState<TrackedState | null | 'error'>(initial ?? 'error');
  const [tab, setTab] = React.useState<Tab>('changes');
  const [mode, setMode] = React.useState<ViewMode>('suggesting');
  const [active, setActive] = React.useState<string | null>(null);

  // Direct editing / quick suggestion state
  const [directText, setDirectText] = React.useState('');
  const [hasEditedDirectly, setHasEditedDirectly] = React.useState(false);

  // Selection state for suggesting
  const [sel, setSel] = React.useState<{ start: number; end: number; text: string } | null>(null);
  const [draft, setDraft] = React.useState({ replacement: '', reason: '' });
  const [msg, setMsg] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const pane = React.useRef<HTMLDivElement>(null);

  // Sync initial clean text
  React.useEffect(() => {
    if (st && st !== 'error') {
      const clean = cleanManuscriptText(st.text);
      if (!hasEditedDirectly) {
        setDirectText(clean);
      }
    }
  }, [st, hasEditedDirectly]);

  const reload = React.useCallback(async () => {
    const loaded = await loadTrackedAction(scope, submissionId).catch(() => null);
    setSt(loaded ?? 'error');
  }, [scope, submissionId]);

  const flash = (tone: 'ok' | 'danger', text: string) => {
    setMsg({ tone, text });
    window.setTimeout(() => setMsg(null), 3500);
  };

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (r.ok) {
      flash('ok', okText);
      await reload();
    } else {
      flash('danger', r.error ?? 'Something went wrong.');
    }
    return r.ok;
  };

  // Map DOM selection inside the plain-text pane to character offsets
  const onMouseUp = () => {
    if (!canSuggest || !pane.current || !st || st === 'error' || mode !== 'suggesting') return;
    const s = window.getSelection();
    if (!s || s.rangeCount === 0) return;
    const r = s.getRangeAt(0);
    if (!pane.current.contains(r.commonAncestorContainer)) return;

    const pre = document.createRange();
    pre.selectNodeContents(pane.current);
    pre.setEnd(r.startContainer, r.startOffset);
    const text = r.toString();
    if (!text.trim()) {
      setSel(null);
      return;
    }

    const before = pre.toString().length;
    const cleanText = cleanManuscriptText(st.text);
    // Find matched text in clean text
    const idx = cleanText.indexOf(text, Math.max(0, before - 20));
    const start = idx >= 0 ? idx : before;
    const end = start + text.length;

    setSel({ start, end, text });
    setDraft({ replacement: text, reason: '' });
  };

  /** Fast-track single-click deletion suggestion */
  const handleQuickDelete = async () => {
    if (!sel) return;
    const ok = await run(
      () =>
        suggestAction(scope, submissionId, {
          start: sel.start,
          end: sel.end,
          original: sel.text,
          replacement: '',
          reason: 'Remove text',
        }),
      'Deletion suggested'
    );
    if (ok) setSel(null);
  };

  /** Record batch changes from direct editor mode into tracked changes */
  const handleRecordDirectChanges = async () => {
    if (!st || st === 'error') return;
    const base = cleanManuscriptText(st.text);
    const next = directText;
    if (base === next) {
      flash('ok', 'No text modifications detected.');
      setMode('suggesting');
      return;
    }

    // Record as whole replacement suggestion
    const ok = await run(
      () =>
        suggestAction(scope, submissionId, {
          start: 0,
          end: base.length,
          original: base,
          replacement: next,
          reason: 'Direct editorial revisions',
        }),
      'Revisions recorded as tracked changes'
    );
    if (ok) {
      setHasEditedDirectly(false);
      setMode('suggesting');
    }
  };

  if (st === 'error') {
    return (
      <div role="alert" className="p-card solid text-[13px] text-ink-2">
        Tracked changes are not available for this manuscript right now. Please reload the page.
      </div>
    );
  }

  if (!st) {
    return (
      <div className="p-card solid flex items-center gap-2 text-[13px] text-ink-2">
        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        Loading manuscript review editor…
      </div>
    );
  }

  const cleanBaseText = cleanManuscriptText(st.text);
  const pending = st.suggestions.filter((s) => s.status === 'pending');

  return (
    <section className="p-card solid grid gap-4 !p-5" aria-label="MS Word Style Tracked Changes Review">
      {/* Header & MS Word Style Mode Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--p-border)] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-blue-600 text-white shadow-xs">
            <PenLine size={15} />
          </span>
          <div>
            <h3 className="text-[16px] font-semibold text-ink">Manuscript Track Changes</h3>
            <p className="text-[12px] text-ink-2">
              Version {st.version} · {st.suggestions.length} total edits recorded
            </p>
          </div>
          {pending.length > 0 && (
            <span className="ml-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-800">
              {pending.length} pending
            </span>
          )}
        </div>

        {/* Mode Selector */}
        <div className="flex items-center rounded-lg bg-[var(--p-surface-2)] p-1 text-[12.5px] font-medium text-ink-2">
          <button
            type="button"
            onClick={() => setMode('suggesting')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-all ${
              mode === 'suggesting'
                ? 'bg-white text-blue-700 shadow-xs font-semibold'
                : 'hover:text-ink'
            }`}
            title="Type or select text to suggest insertions & deletions"
          >
            <PenLine size={13} />
            Suggesting
          </button>
          <button
            type="button"
            onClick={() => setMode('direct')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-all ${
              mode === 'direct'
                ? 'bg-white text-blue-700 shadow-xs font-semibold'
                : 'hover:text-ink'
            }`}
            title="Directly edit manuscript and record changes"
          >
            <Edit3 size={13} />
            Direct Edit
          </button>
          <button
            type="button"
            onClick={() => setMode('clean')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-all ${
              mode === 'clean'
                ? 'bg-white text-blue-700 shadow-xs font-semibold'
                : 'hover:text-ink'
            }`}
            title="Preview clean text without markup"
          >
            <Eye size={13} />
            Clean Preview
          </button>
        </div>
      </div>

      {msg && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-[12.5px] font-medium shadow-xs ${
            msg.tone === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.tone === 'ok' ? <FileCheck2 size={15} /> : <X size={15} />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Main Two-Column Layout (Manuscript 65% / Balloons 35%) */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column: Manuscript Reading & Direct Editing Canvas */}
        <div className="relative space-y-3">
          {/* Instructions banner */}
          <div className="flex items-center justify-between text-[12px] text-ink-2">
            <span>
              {mode === 'suggesting' && 'Highlight any text to propose revisions or strike out words.'}
              {mode === 'direct' && 'Direct manuscript mode: type directly into the text below.'}
              {mode === 'clean' && 'Clean preview: displaying manuscript text without tracked marks.'}
            </span>
            <span className="text-[11.5px]">
              {cleanBaseText.split(/\s+/).filter(Boolean).length} words
            </span>
          </div>

          {/* Mode 1: Suggesting Mode View */}
          {mode === 'suggesting' && (
            <div
              ref={pane}
              onMouseUp={onMouseUp}
              className="min-h-[500px] max-h-[640px] overflow-y-auto rounded-xl border border-stone-200/90 bg-[#FFFDF8] p-6 font-serif text-[15.5px] leading-[1.85] text-[#1c1917] whitespace-pre-line shadow-inner selection:bg-blue-200 selection:text-blue-950"
            >
              {cleanBaseText ? (
                <InlineSuggestView
                  text={cleanBaseText}
                  pending={pending}
                  active={active}
                  onPick={(id) => {
                    setActive(id);
                    setTab('changes');
                    document.getElementById(`sugg-${id}`)?.scrollIntoView({
                      block: 'nearest',
                      behavior: 'smooth',
                    });
                  }}
                />
              ) : (
                <span className="italic text-stone-400">No manuscript text content found.</span>
              )}
            </div>
          )}

          {/* Mode 2: Direct Edit Mode */}
          {mode === 'direct' && (
            <div className="space-y-3">
              <textarea
                value={directText}
                onChange={(e) => {
                  setDirectText(e.target.value);
                  setHasEditedDirectly(true);
                }}
                rows={18}
                className="w-full rounded-xl border border-blue-300 bg-white p-6 font-serif text-[15.5px] leading-[1.85] text-[#1c1917] outline-none shadow-sm focus:ring-2 focus:ring-blue-500"
                placeholder="Type your edits directly..."
              />
              <div className="flex items-center justify-between bg-stone-50 p-3 rounded-lg border border-stone-200">
                <span className="text-[12.5px] text-ink-2">
                  Click below to record your edits as MS Word-style tracked revisions.
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDirectText(cleanBaseText);
                      setHasEditedDirectly(false);
                      setMode('suggesting');
                    }}
                    className="p-btn slim plain"
                  >
                    <RotateCcw size={13} /> Reset
                  </button>
                  <button
                    type="button"
                    disabled={busy || directText === cleanBaseText}
                    onClick={handleRecordDirectChanges}
                    className="p-btn primary slim flex items-center gap-1.5 shadow-sm"
                  >
                    <Sparkles size={13} />
                    {busy ? 'Recording...' : 'Record Tracked Changes'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mode 3: Clean Preview Mode */}
          {mode === 'clean' && (
            <div className="min-h-[500px] max-h-[640px] overflow-y-auto rounded-xl border border-stone-200/90 bg-[#FFFDF8] p-6 font-serif text-[15.5px] leading-[1.85] text-[#1c1917] whitespace-pre-line shadow-inner">
              {cleanBaseText}
            </div>
          )}

          {/* Floating Suggestion Popover (MS Word Floating Inspector) */}
          {sel && mode === 'suggesting' && (
            <form
              className="absolute left-6 right-6 bottom-4 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur-md p-4 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.25)] space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await run(
                  () =>
                    suggestAction(scope, submissionId, {
                      start: sel.start,
                      end: sel.end,
                      original: sel.text,
                      replacement: draft.replacement,
                      reason: draft.reason,
                    }),
                  'Edit suggestion proposed'
                );
                if (ok) setSel(null);
              }}
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <div className="flex items-center gap-2 text-[13px]">
                  <b className="text-blue-700">Suggest Revision</b>
                  <span className="truncate max-w-[280px] text-ink-2 text-[12px]">
                    for “{sel.text}”
                  </span>
                </div>
                <button
                  type="button"
                  className="rounded-full p-1 text-ink-2 hover:bg-stone-100 hover:text-ink"
                  onClick={() => setSel(null)}
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-ink-2">
                  Replace with (leave empty to strike out/delete):
                </label>
                <textarea
                  autoFocus
                  rows={2}
                  value={draft.replacement}
                  onChange={(e) => setDraft({ ...draft, replacement: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 p-2.5 text-[14px] text-ink outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <input
                  type="text"
                  value={draft.reason}
                  onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                  placeholder="Optional note for author (e.g. Clarity, Grammar, Flow)"
                  className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-[12.5px] text-ink outline-none focus:border-blue-500"
                />

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleQuickDelete}
                    className="p-btn slim plain text-rose-700 hover:bg-rose-50 flex items-center gap-1 text-[12px]"
                    title="Mark selected text as struck-out deletion"
                  >
                    <Trash2 size={13} /> Strike Out
                  </button>
                  <button
                    type="submit"
                    disabled={busy || draft.replacement === sel.text}
                    className="p-btn primary slim flex items-center gap-1.5 text-[12px] shadow-sm"
                  >
                    {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    Suggest
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Right Column: MS Word Balloon Rail (Suggestions, Comments, Version Diff) */}
        <div className="flex flex-col gap-3">
          {/* Navigation Tabs */}
          <div className="flex border-b border-[var(--p-border)] pb-1">
            <button
              type="button"
              onClick={() => setTab('changes')}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold border-b-2 transition-all ${
                tab === 'changes'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-ink-2 hover:text-ink'
              }`}
            >
              <CheckCheck size={14} />
              Changes ({pending.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('trail')}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold border-b-2 transition-all ${
                tab === 'trail'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-ink-2 hover:text-ink'
              }`}
            >
              <MessageSquare size={14} />
              Discussion
            </button>
            <button
              type="button"
              onClick={() => setTab('compare')}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold border-b-2 transition-all ${
                tab === 'compare'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-ink-2 hover:text-ink'
              }`}
            >
              <GitCompareArrows size={14} />
              Compare
            </button>
          </div>

          {/* Tab 1: Review Balloons */}
          {tab === 'changes' && (
            <div className="space-y-3">
              {/* Batch Actions Bar */}
              {canDecide && pending.length > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-blue-50/70 p-2.5 border border-blue-200">
                  <span className="text-[12px] font-semibold text-blue-900">
                    {pending.length} pending revision{pending.length > 1 ? 's' : ''}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => decideAction(scope, submissionId, 'all', 'accept'),
                          'All suggestions accepted'
                        )
                      }
                      className="p-btn primary slim !py-1 text-[11.5px] flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 shadow-xs"
                    >
                      <CheckCheck size={13} /> Accept all
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => decideAction(scope, submissionId, 'all', 'reject'),
                          'All suggestions rejected'
                        )
                      }
                      className="p-btn plain slim !py-1 text-[11.5px] text-rose-700 hover:bg-rose-100"
                    >
                      Reject all
                    </button>
                  </div>
                </div>
              )}

              {/* Suggestions Cards List */}
              {st.suggestions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-200 p-8 text-center text-[13px] text-ink-2">
                  <p className="font-semibold text-ink">No revisions recorded yet</p>
                  <p className="mt-1 text-xs">
                    Highlight text in the reading pane to suggest an edit.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {[...st.suggestions]
                    .sort(
                      (a, b) =>
                        (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) ||
                        b.createdAt.localeCompare(a.createdAt)
                    )
                    .map((s) => {
                      const [tone, label] = STATUS[s.status];
                      const isActive = active === s.id;

                      return (
                        <li
                          key={s.id}
                          id={`sugg-${s.id}`}
                          onClick={() => setActive(s.id)}
                          className={`group relative rounded-xl border p-3.5 text-[12.5px] transition-all cursor-pointer shadow-xs ${
                            isActive
                              ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                              : s.status === 'pending'
                              ? 'border-amber-200 bg-white hover:border-blue-400'
                              : 'border-stone-200 bg-stone-50/70 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-semibold text-ink">
                              <span className="grid h-5 w-5 place-items-center rounded-full bg-blue-100 text-[10px] text-blue-800">
                                {s.suggestedByName.charAt(0).toUpperCase()}
                              </span>
                              <span>{s.suggestedByName}</span>
                            </div>
                            <span className={`p-badge ${tone} !h-5 !text-[10.5px]`}>
                              {label}
                            </span>
                          </div>

                          {/* Visual Diff Box */}
                          <div className="mt-2.5 rounded-lg bg-stone-50 p-2.5 font-serif leading-relaxed text-stone-800">
                            {s.originalText && (
                              <del className="bg-rose-100 text-rose-800 px-1 py-0.5 rounded-[3px] line-through decoration-rose-500 mr-1.5">
                                {s.originalText.slice(0, 160)}
                              </del>
                            )}
                            {s.suggestedText && (
                              <ins className="bg-emerald-100 text-emerald-800 px-1 py-0.5 rounded-[3px] underline decoration-emerald-600 font-medium">
                                {s.suggestedText.slice(0, 160)}
                              </ins>
                            )}
                          </div>

                          {s.reason && (
                            <p className="mt-2 italic text-ink-2 text-[12px]">
                              Note: “{s.reason}”
                            </p>
                          )}

                          <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-stone-100 text-[11px] text-ink-2">
                            <span>{fmt(s.createdAt)}</span>
                            {s.decidedAt && <span>Decided: {fmt(s.decidedAt)}</span>}
                          </div>

                          {/* Action Buttons: Accept / Reject */}
                          {canDecide && s.status === 'pending' && (
                            <div className="mt-3 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void run(
                                    () => decideAction(scope, submissionId, s.id, 'accept'),
                                    'Revision accepted'
                                  );
                                }}
                                className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-center text-[12px] font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1"
                              >
                                <Check size={13} /> Accept
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void run(
                                    () => decideAction(scope, submissionId, s.id, 'reject'),
                                    'Revision rejected'
                                  );
                                }}
                                className="flex-1 rounded-lg border border-stone-200 bg-white py-1.5 text-center text-[12px] font-semibold text-stone-700 hover:bg-stone-50 transition-colors flex items-center justify-center gap-1"
                              >
                                <X size={13} /> Reject
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>
          )}

          {/* Tab 2: Trail / Discussion */}
          {tab === 'trail' && (
            <Trail
              st={st}
              onSend={(body) =>
                run(
                  () => commentAction(scope, submissionId, body, active ?? undefined),
                  'Message sent'
                )
              }
              busy={busy}
            />
          )}

          {/* Tab 3: Word-by-Word Version Compare */}
          {tab === 'compare' && (
            <Compare scope={scope} submissionId={submissionId} versions={st.versions} />
          )}
        </div>
      </div>
    </section>
  );
}

function Trail({
  st,
  onSend,
  busy,
}: {
  st: TrackedState;
  onSend: (b: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [body, setBody] = React.useState('');
  return (
    <div className="space-y-3">
      {st.trail.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-200 p-6 text-center text-[12.5px] text-ink-2">
          No discussion messages recorded yet.
        </p>
      ) : (
        <ol className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {st.trail.map((t) => (
            <li
              key={t.id}
              className="rounded-xl border border-stone-200/80 bg-white p-3 text-[12.5px] shadow-xs"
            >
              <div className="flex items-center gap-2">
                <b className="text-ink">{t.actorName}</b>
                <span className="text-[11px] capitalize text-ink-2">
                  {t.type.replace('_', ' ')}
                </span>
                <span className="ml-auto text-[11px] text-ink-2">{fmt(t.createdAt)}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-ink leading-relaxed">{t.bodyText}</p>
            </li>
          ))}
        </ol>
      )}
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (body.trim() && (await onSend(body))) setBody('');
        }}
      >
        <textarea
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          className="w-full rounded-lg border border-stone-300 p-2 text-[13px] text-ink outline-none focus:border-blue-500"
          placeholder="Reply to editor or author..."
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="p-btn primary slim flex items-center gap-1.5"
            disabled={busy || !body.trim()}
          >
            <Send size={13} /> Send message
          </button>
        </div>
      </form>
    </div>
  );
}

function Compare({
  scope,
  submissionId,
  versions,
}: {
  scope: Scope;
  submissionId: string;
  versions: TrackedState['versions'];
}) {
  const [from, setFrom] = React.useState(versions[versions.length - 1]?.version ?? 1);
  const [to, setTo] = React.useState(versions[0]?.version ?? 1);
  const [d, setD] = React.useState<{
    chunks: DiffChunk[];
    additionsCount: number;
    deletionsCount: number;
  } | null>(null);

  React.useEffect(() => {
    let live = true;
    if (from !== to) {
      void diffAction(scope, submissionId, from, to).then((r) => live && setD(r));
    } else {
      setD(null);
    }
    return () => {
      live = false;
    };
  }, [scope, submissionId, from, to]);

  if (versions.length < 2) {
    return (
      <p className="flex items-center gap-1.5 rounded-xl border border-dashed border-stone-200 p-6 text-[12.5px] text-ink-2">
        <History size={14} aria-hidden="true" />
        Only version 1 exists so far. Accepting revisions creates version 2.
      </p>
    );
  }

  const opt = versions.map((v) => ({
    value: String(v.version),
    label: `v${v.version} · ${fmt(v.createdAt)}`,
  }));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 text-[12px] text-ink-2">
        <label className="grid gap-1">
          From
          <Dropdown
            aria-label="From version"
            value={String(from)}
            onChange={(v) => setFrom(Number(v))}
            options={opt}
          />
        </label>
        <label className="grid gap-1">
          To
          <Dropdown
            aria-label="To version"
            value={String(to)}
            onChange={(v) => setTo(Number(v))}
            options={opt}
          />
        </label>
      </div>

      {d && (
        <p className="text-[12px] font-semibold text-ink-2">
          <span className="text-emerald-700">+{d.additionsCount}</span> ·{' '}
          <span className="text-rose-700">−{d.deletionsCount}</span> words changed
        </p>
      )}

      <div className="max-h-[380px] overflow-y-auto rounded-xl border border-stone-200 bg-[#FFFDF8] p-4 font-serif text-[13.5px] leading-[1.75] text-[#1c1917] whitespace-pre-line">
        {from === to
          ? 'Select two distinct versions above to compare.'
          : !d
          ? 'Computing diff…'
          : d.chunks.map((c, i) =>
              c.type === 'added' ? (
                <ins
                  key={i}
                  className="bg-emerald-100 text-emerald-800 underline decoration-emerald-600 font-medium px-0.5 rounded-[2px]"
                >
                  {c.text}
                </ins>
              ) : c.type === 'removed' ? (
                <del
                  key={i}
                  className="bg-rose-100 text-rose-800 line-through decoration-rose-500 px-0.5 rounded-[2px]"
                >
                  {c.text}
                </del>
              ) : (
                <span key={i}>{c.text}</span>
              )
            )}
      </div>
    </div>
  );
}
