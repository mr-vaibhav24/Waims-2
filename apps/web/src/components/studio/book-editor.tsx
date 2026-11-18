'use client';

import * as React from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import { Dropdown } from '@waims/ui';
import { isMuted, penStroke, setMuted } from './sounds';
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Undo2, Redo2, Plus, Trash2, GripVertical, Check, Loader2, Strikethrough, Volume2, VolumeX,
} from 'lucide-react';

/*
 * P2-T02 book editor core: chapter outline + rich text (Tiptap, MIT) + autosave + word count.
 * Drafts are saved on this device (localStorage) until the books API lands (Lane A); the storage
 * layer is isolated in `draftStore` so it can be swapped for the server without UI changes.
 */
export interface Chapter { id: string; title: string; html: string }
export type WritingFont = 'serif' | 'sans' | 'hand';
export interface Draft { id: string; title: string; chapters: Chapter[]; updatedAt: string; font?: WritingFont }
const FONT_CLASS: Record<WritingFont, string> = { serif: 'font-serif-read', sans: 'font-sans-ui', hand: 'font-hand' };

const KEY = (id: string) => `waims_draft:${id}`;
export const draftStore = {
  load(id: string): Draft | null { try { const s = localStorage.getItem(KEY(id)); return s ? (JSON.parse(s) as Draft) : null; } catch { return null; } },
  save(d: Draft) { try { localStorage.setItem(KEY(d.id), JSON.stringify(d)); return true; } catch { return false; } },
  list(): Draft[] {
    const out: Draft[] = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('waims_draft:')) { const d = draftStore.load(k.slice(12)); if (d) out.push(d); } } } catch { /* storage blocked */ }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  remove(id: string) { try { localStorage.removeItem(KEY(id)); } catch { /* ignore */ } },
};

const uid = () => crypto.randomUUID();
const blank = (id: string): Draft => ({ id, title: '', chapters: [{ id: uid(), title: 'Chapter 1', html: '' }], updatedAt: new Date().toISOString() });

function Tool({ on, label, onClick, children, disabled }: { on?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-pressed={on}
      className={`grid h-8 w-8 place-items-center rounded-[8px] transition-colors disabled:opacity-40 ${on ? 'bg-[var(--p-surface-2)] text-ink' : 'text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink'}`}>
      {children}
    </button>
  );
}

function Toolbar({ editor, font, onFont, muted, onMute }: { editor: Editor | null; font: WritingFont; onFont: (f: WritingFont) => void; muted: boolean; onMute: () => void }) {
  if (!editor) return null;
  const c = () => editor.chain().focus();
  const s = { size: 16, strokeWidth: 1.75 } as const;
  return (
    <div role="toolbar" aria-label="Formatting" className="p-glass sticky top-2 z-30 flex flex-wrap items-center gap-0.5 rounded-[12px] p-1">
      <Tool label="Heading" on={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 {...s} /></Tool>
      <Tool label="Subheading" on={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 {...s} /></Tool>
      <span className="mx-1 h-5 w-px bg-[var(--p-border)]" aria-hidden="true" />
      <Tool label="Bold (Ctrl+B)" on={editor.isActive('bold')} onClick={() => c().toggleBold().run()}><Bold {...s} /></Tool>
      <Tool label="Italic (Ctrl+I)" on={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}><Italic {...s} /></Tool>
      <Tool label="Strikethrough" on={editor.isActive('strike')} onClick={() => c().toggleStrike().run()}><Strikethrough {...s} /></Tool>
      <span className="mx-1 h-5 w-px bg-[var(--p-border)]" aria-hidden="true" />
      <Tool label="Bulleted list" on={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}><List {...s} /></Tool>
      <Tool label="Numbered list" on={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}><ListOrdered {...s} /></Tool>
      <Tool label="Quote" on={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}><Quote {...s} /></Tool>
      <span className="mx-1 h-5 w-px bg-[var(--p-border)]" aria-hidden="true" />
      <div className="w-[190px]"><Dropdown aria-label="Writing font" value={font} onChange={(v) => onFont(v as WritingFont)} options={[{ value: 'serif', label: 'Book serif' }, { value: 'sans', label: 'Clean sans' }, { value: 'hand', label: 'Handwriting (blue pen)' }]} /></div>
      <span className="ml-auto" />
      <Tool label={muted ? 'Turn writing sound on' : 'Mute writing sound'} on={!muted} onClick={onMute}>{muted ? <VolumeX size={16} strokeWidth={1.75} /> : <Volume2 size={16} strokeWidth={1.75} />}</Tool>
      <Tool label="Undo (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => c().undo().run()}><Undo2 {...s} /></Tool>
      <Tool label="Redo (Ctrl+Shift+Z)" disabled={!editor.can().redo()} onClick={() => c().redo().run()}><Redo2 {...s} /></Tool>
    </div>
  );
}

export function BookEditor({ draftId }: { draftId: string }) {
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [active, setActive] = React.useState(0);
  const [saved, setSaved] = React.useState<'saved' | 'saving' | 'error'>('saved');
  const activeRef = React.useRef(0);
  const [muted, setMutedState] = React.useState(true);
  React.useEffect(() => setMutedState(isMuted()), []);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  React.useEffect(() => { setDraft(draftStore.load(draftId) ?? blank(draftId)); }, [draftId]);

  // Debounced autosave (800 ms after the last change)
  const persist = React.useCallback((next: Draft) => {
    setDraft(next); setSaved('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(draftStore.save({ ...next, updatedAt: new Date().toISOString() }) ? 'saved' : 'error'), 800);
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Placeholder.configure({ placeholder: 'Start writing this chapter…' }), CharacterCount],
    editorProps: {
      attributes: { class: 'min-h-[60vh] outline-none', 'aria-label': 'Chapter text' },
      handleKeyDown: (_v, e) => { if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') penStroke(); return false; },
    },
    onUpdate: ({ editor: e }) => setDraft((d) => {
      if (!d) return d;
      const chapters = d.chapters.map((ch, i) => (i === activeRef.current ? { ...ch, html: e.getHTML() } : ch));
      const next = { ...d, chapters }; persist(next); return next;
    }),
  });
  // Load the selected chapter into the editor
  React.useEffect(() => {
    activeRef.current = active;
    if (editor && draft) editor.commands.setContent(draft.chapters[active]?.html ?? '', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, active, draft?.id]);

  if (!draft) return <div className="p-card solid h-64 animate-pulse" aria-busy="true" />;

  const words = editor?.storage.characterCount?.words?.() ?? 0;
  const setChapters = (chapters: Chapter[]) => persist({ ...draft, chapters });
  const addChapter = () => { setChapters([...draft.chapters, { id: uid(), title: `Chapter ${draft.chapters.length + 1}`, html: '' }]); setActive(draft.chapters.length); };
  const removeChapter = (i: number) => {
    if (draft.chapters.length === 1 || !confirm(`Delete “${draft.chapters[i]!.title}”? This cannot be undone.`)) return;
    setChapters(draft.chapters.filter((_, j) => j !== i)); setActive(Math.max(0, i - 1));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="grid content-start gap-3 lg:sticky lg:top-4">
        <div className="p-card solid !p-2">
          <p className="px-2 pb-1 pt-1 text-[11.5px] font-semibold uppercase tracking-wide text-ink-2">Outline</p>
          <ol className="grid gap-0.5">
            {draft.chapters.map((ch, i) => (
              <li key={ch.id} className={`group flex items-center gap-1 rounded-[8px] pr-1 transition-colors ${i === active ? 'bg-[var(--p-surface-2)]' : 'hover:bg-[var(--p-surface-2)]'}`}>
                <GripVertical size={14} className="ml-1 flex-none text-ink-2 opacity-40" aria-hidden="true" />
                <button type="button" onClick={() => setActive(i)} aria-current={i === active ? 'true' : undefined} className={`min-w-0 flex-1 truncate py-1.5 text-left text-[13px] ${i === active ? 'font-semibold text-ink' : 'text-ink-2'}`}>{ch.title || 'Untitled chapter'}</button>
                {draft.chapters.length > 1 && <button type="button" onClick={() => removeChapter(i)} aria-label={`Delete ${ch.title}`} className="grid h-6 w-6 place-items-center rounded-[6px] text-ink-2 opacity-0 hover:text-danger focus:opacity-100 group-hover:opacity-100"><Trash2 size={13} /></button>}
              </li>
            ))}
          </ol>
          <button type="button" onClick={addChapter} className="p-btn plain slim mt-1 w-full justify-start"><Plus size={14} aria-hidden="true" />Add chapter</button>
        </div>
        <div className="p-card solid grid gap-1 text-[12.5px] text-ink-2">
          <span className="flex items-center gap-1.5" role="status" aria-live="polite">
            {saved === 'saving' ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Saving…</> : saved === 'error' ? <span className="text-danger">Could not save on this device</span> : <><Check size={13} className="text-ok" aria-hidden="true" />Saved on this device</>}
          </span>
          <span className="tabular-nums">{words.toLocaleString('en-IN')} words in this chapter</span>
        </div>
      </aside>

      <div className="grid content-start gap-3">
        <input value={draft.title} onChange={(e) => persist({ ...draft, title: e.target.value })} placeholder="Book title" aria-label="Book title" maxLength={200}
          className="w-full bg-transparent font-read text-[30px] font-semibold leading-tight text-ink outline-none placeholder:text-ink-2/60" />
        <input value={draft.chapters[active]?.title ?? ''} onChange={(e) => setChapters(draft.chapters.map((c, i) => (i === active ? { ...c, title: e.target.value } : c)))} placeholder="Chapter title" aria-label="Chapter title" maxLength={200}
          className="w-full bg-transparent text-[17px] font-semibold text-ink-2 outline-none" />
        <Toolbar editor={editor} font={draft.font ?? 'serif'} onFont={(f) => persist({ ...draft, font: f })} muted={muted} onMute={() => { setMuted(!muted); setMutedState(!muted); }} />
        <div className={`waims-paper rounded-[14px] border border-[var(--p-border)] bg-[#FFFDF8] px-6 py-8 shadow-sm transition-shadow sm:px-14 ${draft.font === 'hand' ? 'hand-margin' : ''}`}>
          <div className={`waims-prose ${FONT_CLASS[draft.font ?? 'serif']}`}><EditorContent editor={editor} /></div>
        </div>
      </div>
    </div>
  );
}
