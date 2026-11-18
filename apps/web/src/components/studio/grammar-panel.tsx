'use client';

import * as React from 'react';
import type { Editor } from '@tiptap/react';
import type { GrammarIssue } from '@waims/types';
import { CheckCheck, Loader2, SpellCheck2 } from 'lucide-react';
import { checkGrammarAction, ignoreWordAction } from '../../app/studio/grammar-actions';

/*
 * Grammar & spelling panel for the studio editor. Checks the current chapter (English / Hindi /
 * auto), lists issues; click to jump to the words, tap a suggestion to fix, ignore a word for good.
 * Text offsets are mapped back to editor positions so fixes land exactly on the right words.
 */
type Seg = { start: number; pos: number };
function docText(editor: Editor) {
  let text = ''; const segs: Seg[] = []; let first = true;
  editor.state.doc.descendants((node, pos) => {
    if (node.isTextblock) { if (!first) text += '\n'; first = false; }
    if (node.isText) { segs.push({ start: text.length, pos }); text += node.text ?? ''; }
    return true;
  });
  return { text, segs };
}
function posAt(segs: Seg[], off: number) {
  let s = segs[0]; for (const x of segs) { if (x.start <= off) s = x; else break; }
  return s ? s.pos + (off - s.start) : 1;
}
const TONE: Record<string, string> = { spelling: 'danger', grammar: 'warn', style: 'info' };

export function GrammarPanel({ editor }: { editor: Editor | null }) {
  const [issues, setIssues] = React.useState<GrammarIssue[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [lang, setLang] = React.useState<'auto' | 'en' | 'hi'>('auto');
  const segsRef = React.useRef<Seg[]>([]);

  const run = async () => {
    if (!editor) return;
    const { text, segs } = docText(editor);
    segsRef.current = segs;
    if (!text.trim()) { setIssues([]); return; }
    setBusy(true);
    const r = await checkGrammarAction(text, lang).catch(() => ({ ok: false, issues: [] as GrammarIssue[] }));
    setIssues(r.ok ? r.issues : []); setBusy(false);
  };
  const range = (i: GrammarIssue) => ({ from: posAt(segsRef.current, i.offset), to: posAt(segsRef.current, i.offset + i.length) });
  const jump = (i: GrammarIssue) => editor?.chain().focus().setTextSelection(range(i)).scrollIntoView().run();
  const fix = (i: GrammarIssue, rep: string) => {
    if (!editor) return;
    editor.chain().focus().insertContentAt(range(i), rep).run();
    const delta = rep.length - i.length;
    // keep later offsets in step with the edited text
    setIssues((list) => (list ?? []).filter((x) => x.id !== i.id).map((x) => (x.offset > i.offset ? { ...x, offset: x.offset + delta } : x)));
    segsRef.current = docText(editor).segs;
  };
  const ignore = async (i: GrammarIssue) => {
    const word = i.context?.text?.slice(i.context.offset, i.context.offset + i.context.length) ?? '';
    await ignoreWordAction(word);
    setIssues((list) => (list ?? []).filter((x) => x.id !== i.id));
  };

  return (
    <div className="p-card solid grid gap-2 !p-3">
      <div className="flex items-center gap-2">
        <SpellCheck2 size={15} className="text-accent" aria-hidden="true" />
        <b className="text-[13px] text-ink">Spelling & grammar</b>
        <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="ml-auto rounded-[6px] bg-transparent text-[12px] text-ink-2">
          <option value="auto">Auto</option><option value="en">English</option><option value="hi">हिन्दी</option>
        </select>
      </div>
      <button type="button" className="p-btn slim w-full justify-center" onClick={run} disabled={busy || !editor}>{busy ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Checking…</> : 'Check this chapter'}</button>
      {issues && issues.length === 0 && !busy && <p className="flex items-center gap-1.5 text-[12.5px] text-ok"><CheckCheck size={14} aria-hidden="true" />No issues found</p>}
      {issues && issues.length > 0 && (
        <ul className="grid max-h-[46vh] gap-1.5 overflow-y-auto pr-1" aria-label={`${issues.length} issues`}>
          {issues.map((i) => (
            <li key={i.id} className="rounded-[10px] border border-[var(--p-border)] p-2 text-[12.5px] transition-colors hover:bg-[var(--p-surface-2)]">
              <button type="button" onClick={() => jump(i)} className="block w-full text-left">
                <span className={`p-badge ${TONE[i.type] ?? ''} !h-5 !text-[10.5px] capitalize`}>{i.type}</span>
                <span className="mt-1 block text-ink">{i.message}</span>
              </button>
              <span className="mt-1.5 flex flex-wrap gap-1">
                {i.replacements.slice(0, 3).map((r) => <button key={r} type="button" onClick={() => fix(i, r)} className="rounded-[6px] bg-accent-soft px-2 py-0.5 text-[12px] font-medium text-accent hover:brightness-95">{r || '(remove)'}</button>)}
                {i.type === 'spelling' && <button type="button" onClick={() => ignore(i)} className="rounded-[6px] px-2 py-0.5 text-[12px] text-ink-2 hover:bg-[var(--p-surface-2)]">Ignore word</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
