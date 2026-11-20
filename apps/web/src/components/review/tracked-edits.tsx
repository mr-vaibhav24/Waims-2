'use client';
import { Dropdown } from '@waims/ui';

import * as React from 'react';
import type { DiffChunk, EditSuggestionRecord } from '@waims/types';
import { Check, CheckCheck, GitCompareArrows, History, Loader2, MessageSquare, PenLine, Send, X } from 'lucide-react';
import { commentAction, decideAction, diffAction, loadTrackedAction, suggestAction } from '../../app/tracked-edits-actions';
import type { Scope, TrackedState } from '../../lib/tracked-edits';

/*
 * P2-T23 tracked edits. Reading pane shows the current text with pending changes inline
 * (strike = remove, green = add). Editors select text → "Suggest edit". Authors accept / reject,
 * one by one or all. Tabs: Changes · Conversation · Compare versions.
 */
type Tab = 'changes' | 'trail' | 'compare';
const fmt = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const STATUS: Record<string, [string, string]> = { pending: ['warn', 'Pending'], accepted: ['ok', 'Accepted'], rejected: ['', 'Rejected'] };

/** Locate a pending suggestion in the current text (ranges drift after earlier accepts). */
function locate(text: string, s: EditSuggestionRecord) {
  if (s.originalText) {
    if (text.slice(s.rangeStart, s.rangeEnd) === s.originalText) return [s.rangeStart, s.rangeEnd] as const;
    const i = text.indexOf(s.originalText); return i >= 0 ? ([i, i + s.originalText.length] as const) : null;
  }
  return s.rangeStart <= text.length ? ([s.rangeStart, s.rangeStart] as const) : null;
}

function Inline({ text, pending, active, onPick }: { text: string; pending: EditSuggestionRecord[]; active: string | null; onPick: (id: string) => void }) {
  const marks = pending.map((s) => ({ s, r: locate(text, s) })).filter((m) => m.r).sort((a, b) => a.r![0] - b.r![0]);
  const out: React.ReactNode[] = []; let at = 0;
  for (const { s, r } of marks) {
    const [a, b] = r!; if (a < at) continue;
    out.push(text.slice(at, a));
    out.push(
      <button key={s.id} type="button" onClick={() => onPick(s.id)} data-sugg={s.id}
        className={`rounded-[4px] px-0.5 transition-shadow ${active === s.id ? 'ring-2 ring-accent' : 'hover:ring-1 hover:ring-accent/50'}`}
        title={`${s.suggestedByName}${s.reason ? ': ' + s.reason : ''}`}>
        {s.originalText && <del className="bg-[#FDECEC] text-[#9B1C1C] decoration-[#B91C1C]">{text.slice(a, b)}</del>}
        {s.suggestedText && <ins className="bg-[#E7F6EC] text-[#14532D] no-underline">{s.suggestedText}</ins>}
      </button>,
    );
    at = b;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

export function TrackedEdits({ scope, submissionId, canSuggest, canDecide, initial }: { scope: Scope; submissionId: string; canSuggest: boolean; canDecide: boolean; initial: TrackedState | null }) {
  const [st, setSt] = React.useState<TrackedState | null | 'error'>(initial ?? 'error');
  const [tab, setTab] = React.useState<Tab>('changes');
  const [active, setActive] = React.useState<string | null>(null);
  const [sel, setSel] = React.useState<{ start: number; end: number; text: string } | null>(null);
  const [draft, setDraft] = React.useState({ replacement: '', reason: '' });
  const [msg, setMsg] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const pane = React.useRef<HTMLDivElement>(null);

  const reload = React.useCallback(async () => { setSt((await loadTrackedAction(scope, submissionId).catch(() => null)) ?? 'error'); }, [scope, submissionId]);

  const flash = (tone: 'ok' | 'danger', text: string) => { setMsg({ tone, text }); window.setTimeout(() => setMsg(null), 3200); };
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) => {
    setBusy(true); const r = await fn(); setBusy(false);
    if (r.ok) { flash('ok', okText); await reload(); } else flash('danger', r.error ?? 'Something went wrong.');
    return r.ok;
  };

  // Map a DOM selection inside the plain-text pane to character offsets (only when no marks are inside it).
  const onMouseUp = () => {
    if (!canSuggest || !pane.current || !st || st === 'error') return;
    const s = window.getSelection(); if (!s || s.rangeCount === 0) return;
    const r = s.getRangeAt(0); if (!pane.current.contains(r.commonAncestorContainer)) return;
    const pre = document.createRange(); pre.selectNodeContents(pane.current); pre.setEnd(r.startContainer, r.startOffset);
    const text = r.toString(); if (!text.trim()) { setSel(null); return; }
    const before = pre.toString().length;
    // only exact text (no pending marks inside) maps cleanly
    if (st.text.slice(before, before + text.length) !== text) { flash('danger', 'Select plain text outside other pending changes.'); return; }
    setSel({ start: before, end: before + text.length, text }); setDraft({ replacement: text, reason: '' });
  };

  if (st === 'error') return <div role="alert" className="p-card solid text-[13px] text-ink-2">Tracked changes are not available for this manuscript right now. Please reload the page.</div>;
  if (!st) return <div className="p-card solid flex items-center gap-2 text-[13px] text-ink-2"><Loader2 size={15} className="animate-spin" aria-hidden="true" />Loading tracked changes…</div>;
  const pending = st.suggestions.filter((s) => s.status === 'pending');

  return (
    <section className="p-card solid grid gap-3" aria-label="Tracked changes">
      <div className="p-card-title">
        <h3><PenLine size={16} strokeWidth={1.75} aria-hidden="true" />Tracked changes</h3>
        <span className="flex items-center gap-2 text-[12px] text-ink-2">Version {st.version}{pending.length > 0 && <span className="p-badge warn">{pending.length} pending</span>}</span>
      </div>

      {msg && <p role="status" className={`p-badge ${msg.tone} !h-auto w-fit !py-1`}>{msg.text}</p>}

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative">
          {canSuggest && <p className="mb-2 text-[12px] text-ink-2">Select words in the text to suggest a change.</p>}
          <div ref={pane} onMouseUp={onMouseUp} className="max-h-[560px] overflow-y-auto rounded-[12px] bg-[#FFFDF8] p-5 font-read text-[15px] leading-[1.8] text-[#1C1C1C] whitespace-pre-line shadow-[inset_0_0_0_1px_rgba(0,0,0,.05)]">
            {st.text ? <Inline text={st.text} pending={pending} active={active} onPick={(id) => { setActive(id); setTab('changes'); document.getElementById(`sugg-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }} /> : 'No text content.'}
          </div>

          {sel && (
            <form className="p-card glass mt-3 grid gap-2 !p-3 shadow-[0_18px_40px_-20px_rgba(26,26,26,.35)]" onSubmit={async (e) => { e.preventDefault(); if (await run(() => suggestAction(scope, submissionId, { start: sel.start, end: sel.end, original: sel.text, replacement: draft.replacement, reason: draft.reason }), 'Suggestion added')) setSel(null); }}>
              <div className="flex items-center gap-2 text-[12.5px]"><b className="text-ink">Suggest an edit</b><span className="truncate text-ink-2">for “{sel.text.slice(0, 60)}{sel.text.length > 60 ? '…' : ''}”</span>
                <button type="button" className="p-icon-btn ml-auto" aria-label="Cancel" onClick={() => setSel(null)}><X size={15} /></button></div>
              <label className="grid gap-1 text-[12px] text-ink-2">Replace with (leave empty to delete)
                <textarea autoFocus rows={2} value={draft.replacement} onChange={(e) => setDraft({ ...draft, replacement: e.target.value })} className="p-input !h-auto py-2 text-[14px]" /></label>
              <label className="grid gap-1 text-[12px] text-ink-2">Why (optional, helps the author)
                <input value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} maxLength={300} className="p-input" placeholder="e.g. Clearer wording" /></label>
              <div className="flex justify-end gap-2"><button type="button" className="p-btn slim" onClick={() => setSel(null)}>Cancel</button>
                <button className="p-btn primary slim" disabled={busy || draft.replacement === sel.text}>{busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}Suggest</button></div>
            </form>
          )}
        </div>

        <div className="grid content-start gap-3">
          <div className="p-tabs !mb-0" role="tablist">
            {([['changes', 'Changes', CheckCheck], ['trail', 'Conversation', MessageSquare], ['compare', 'Compare', GitCompareArrows]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={`p-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><I size={14} aria-hidden="true" />{l}</button>
            ))}
          </div>

          {tab === 'changes' && (
            <div className="grid gap-2">
              {canDecide && pending.length > 1 && (
                <div className="flex gap-2">
                  <button type="button" className="p-btn primary slim flex-1 justify-center" disabled={busy} onClick={() => run(() => decideAction(scope, submissionId, 'all', 'accept'), 'All changes accepted')}><CheckCheck size={14} aria-hidden="true" />Accept all</button>
                  <button type="button" className="p-btn slim flex-1 justify-center" disabled={busy} onClick={() => run(() => decideAction(scope, submissionId, 'all', 'reject'), 'All changes rejected')}>Reject all</button>
                </div>
              )}
              {st.suggestions.length === 0 ? <p className="rounded-[10px] border border-dashed border-[var(--p-border)] p-4 text-center text-[12.5px] text-ink-2">{canSuggest ? 'No changes yet. Select text to suggest the first one.' : 'No changes suggested yet.'}</p> : (
                <ul className="grid max-h-[500px] gap-2 overflow-y-auto pr-1">
                  {[...st.suggestions].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.createdAt.localeCompare(a.createdAt)).map((s) => {
                    const [tone, label] = STATUS[s.status];
                    return (
                      <li key={s.id} id={`sugg-${s.id}`} onClick={() => setActive(s.id)}
                        className={`p-lift cursor-pointer rounded-[12px] border p-3 text-[12.5px] transition-colors ${active === s.id ? 'border-accent bg-accent-soft/40' : 'border-[var(--p-border)] hover:bg-[var(--p-surface-2)]'}`}>
                        <div className="flex items-center gap-2"><b className="text-ink">{s.suggestedByName}</b><span className={`p-badge ${tone} ml-auto !h-5 !text-[10.5px]`}>{label}</span></div>
                        <p className="mt-1.5 leading-relaxed">{s.originalText && <del className="bg-[#FDECEC] text-[#9B1C1C]">{s.originalText.slice(0, 140)}</del>}{s.originalText && s.suggestedText && ' → '}{s.suggestedText && <ins className="bg-[#E7F6EC] text-[#14532D] no-underline">{s.suggestedText.slice(0, 140)}</ins>}</p>
                        {s.reason && <p className="mt-1 text-ink-2">“{s.reason}”</p>}
                        <p className="mt-1 text-[11px] text-ink-2">{fmt(s.createdAt)}{s.decidedAt && ` · decided ${fmt(s.decidedAt)}`}</p>
                        {canDecide && s.status === 'pending' && (
                          <div className="mt-2 flex gap-1.5">
                            <button type="button" className="p-btn primary slim" disabled={busy} onClick={(e) => { e.stopPropagation(); void run(() => decideAction(scope, submissionId, s.id, 'accept'), 'Change accepted'); }}><Check size={13} aria-hidden="true" />Accept</button>
                            <button type="button" className="p-btn slim" disabled={busy} onClick={(e) => { e.stopPropagation(); void run(() => decideAction(scope, submissionId, s.id, 'reject'), 'Change rejected'); }}><X size={13} aria-hidden="true" />Reject</button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === 'trail' && <Trail st={st} onSend={(body) => run(() => commentAction(scope, submissionId, body, active ?? undefined), 'Message posted')} busy={busy} />}
          {tab === 'compare' && <Compare scope={scope} submissionId={submissionId} versions={st.versions} />}
        </div>
      </div>
    </section>
  );
}

function Trail({ st, onSend, busy }: { st: TrackedState; onSend: (b: string) => Promise<boolean>; busy: boolean }) {
  const [body, setBody] = React.useState('');
  return (
    <div className="grid gap-2">
      {st.trail.length === 0 ? <p className="text-[12.5px] text-ink-2">No messages yet.</p> : (
        <ol className="grid max-h-[400px] gap-2 overflow-y-auto pr-1">
          {st.trail.map((t) => (
            <li key={t.id} className="rounded-[10px] bg-[var(--p-surface-2)] p-2.5 text-[12.5px]">
              <div className="flex items-center gap-2"><b className="text-ink">{t.actorName}</b><span className="text-[11px] capitalize text-ink-2">{t.type.replace('_', ' ')}</span><span className="ml-auto text-[11px] text-ink-2">{fmt(t.createdAt)}</span></div>
              <p className="mt-1 whitespace-pre-line text-ink">{t.bodyText}</p>
            </li>
          ))}
        </ol>
      )}
      <form className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); if (body.trim() && (await onSend(body))) setBody(''); }}>
        <textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} className="p-input !h-auto py-2" placeholder="Write a reply…" aria-label="Message" />
        <button className="p-btn slim justify-self-end" disabled={busy || !body.trim()}><Send size={13} aria-hidden="true" />Send</button>
      </form>
    </div>
  );
}

function Compare({ scope, submissionId, versions }: { scope: Scope; submissionId: string; versions: TrackedState['versions'] }) {
  const [from, setFrom] = React.useState(versions[versions.length - 1]?.version ?? 1);
  const [to, setTo] = React.useState(versions[0]?.version ?? 1);
  const [d, setD] = React.useState<{ chunks: DiffChunk[]; additionsCount: number; deletionsCount: number } | null>(null);
  React.useEffect(() => { let live = true; if (from !== to) void diffAction(scope, submissionId, from, to).then((r) => live && setD(r)); else setD(null); return () => { live = false; }; }, [scope, submissionId, from, to]);
  if (versions.length < 2) return <p className="flex items-center gap-1.5 text-[12.5px] text-ink-2"><History size={14} aria-hidden="true" />Only one version so far. Accepting a change creates a new version.</p>;
  const opt = versions.map((v) => ({ value: String(v.version), label: `v${v.version} · ${fmt(v.createdAt)}` }));
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2 text-[12px] text-ink-2">
        <label className="grid gap-1">From<Dropdown aria-label="From version" value={String(from)} onChange={(v) => setFrom(Number(v))} options={opt} /></label>
        <label className="grid gap-1">To<Dropdown aria-label="To version" value={String(to)} onChange={(v) => setTo(Number(v))} options={opt} /></label>
      </div>
      {d && <p className="text-[12px] text-ink-2"><span className="text-ok">+{d.additionsCount}</span> · <span className="text-[#B91C1C]">−{d.deletionsCount}</span> words</p>}
      <div className="max-h-[380px] overflow-y-auto rounded-[10px] bg-[#FFFDF8] p-3 font-read text-[13.5px] leading-[1.7] text-[#1C1C1C] whitespace-pre-line">
        {from === to ? 'Pick two different versions.' : !d ? 'Loading…' : d.chunks.map((c, i) => c.type === 'added' ? <ins key={i} className="bg-[#E7F6EC] text-[#14532D] no-underline">{c.text}</ins> : c.type === 'removed' ? <del key={i} className="bg-[#FDECEC] text-[#9B1C1C]">{c.text}</del> : <span key={i}>{c.text}</span>)}
      </div>
    </div>
  );
}
