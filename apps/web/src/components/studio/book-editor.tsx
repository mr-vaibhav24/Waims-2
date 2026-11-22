'use client';

import * as React from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import TextStyle from '@tiptap/extension-text-style';
import Image from '@tiptap/extension-image';
import { Color } from '@tiptap/extension-color';
import { Dropdown } from '@waims/ui';
import { isMuted, keyClick, setMuted } from './sounds';
import { PenStrip } from './pen-strip';
import { pullDraft, pushDraft, type SyncDraft } from './draft-sync';
import { GrammarPanel } from './grammar-panel';
import { SlashMenu, type SlashHandle } from './slash-menu';
import { DictationBar } from './dictation/dictation-bar';
import { BeautifyReviewBar } from './beautify/beautify-review-bar';
import { useBeautify } from './beautify/use-beautify';
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Undo2, Redo2, Plus, Trash2, GripVertical, Check, Loader2, Strikethrough, Volume2, VolumeX, Keyboard, PenTool, CloudOff, AlertTriangle, Sparkles,
} from 'lucide-react';

/*
 * P2-T02 book editor core: chapter outline + rich text (Tiptap, MIT) + autosave + word count.
 * Drafts are saved on this device (localStorage) until the books API lands (Lane A); the storage
 * layer is isolated in `draftStore` so it can be swapped for the server without UI changes.
 */
export interface Chapter { id: string; title: string; html: string }
export type WritingFont = 'serif' | 'sans' | 'hand' | 'hand2' | 'hand3';
export type InkColor = 'black' | 'blue' | 'red';
export interface Draft { id: string; title: string; chapters: Chapter[]; updatedAt: string; font?: WritingFont; ink?: InkColor }
const FONT_CLASS: Record<WritingFont, string> = { serif: 'font-serif-read', sans: 'font-sans-ui', hand: 'font-hand', hand2: 'font-hand2', hand3: 'font-hand3' };
const FONT_OPTIONS = [
  { value: 'serif', label: 'Book serif' }, { value: 'sans', label: 'Clean sans' },
  { value: 'hand', label: 'Handwriting · flowing' }, { value: 'hand2', label: 'Handwriting · neat (Hindi too)' }, { value: 'hand3', label: 'Handwriting · casual' },
];
export const INK: Record<InkColor, { label: string; hex: string }> = { black: { label: 'Black ink', hex: '#1C1C1C' }, blue: { label: 'Blue ink', hex: '#1E3A8A' }, red: { label: 'Red ink', hex: '#9F1239' } };
const isHand = (f?: WritingFont) => f === 'hand' || f === 'hand2' || f === 'hand3';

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

/* Pen / handwriting input is paused (owner 2026-11-19: accuracy too low); voice dictation replaces it (docs/plans/VOICE-DICTATION.md). */
const PEN_ENABLED = process.env.NEXT_PUBLIC_FEATURE_PEN === 'on';

interface ToolbarProps {
  editor: Editor | null;
  font: WritingFont;
  onFont: (f: WritingFont) => void;
  ink: InkColor;
  onInk: (c: InkColor) => void;
  muted: boolean;
  onMute: () => void;
  mode: 'type' | 'pen';
  onMode: (m: 'type' | 'pen') => void;
  projectId?: string;
  onInsertDictation?: (text: string) => void;
  onExecuteCommand?: (cmd: string) => void;
  onTriggerBeautify?: () => void;
  isBeautifying?: boolean;
}
function Toolbar({
  editor,
  font,
  onFont,
  ink,
  onInk,
  muted,
  onMute,
  mode,
  onMode,
  projectId,
  onInsertDictation,
  onExecuteCommand,
  onTriggerBeautify,
  isBeautifying,
}: ToolbarProps) {
  if (!editor) return null;
  const c = () => editor.chain().focus();
  const s = { size: 16, strokeWidth: 1.75 } as const;
  return (
    <div role="toolbar" aria-label="Formatting" className="p-glass sticky top-2 z-30 flex flex-wrap items-center gap-0.5 rounded-[12px] p-1">
      {PEN_ENABLED && (
      <div className="mr-1 flex rounded-[9px] bg-[var(--p-surface-2)] p-0.5" role="radiogroup" aria-label="Input mode">
          {([['type', 'Type', Keyboard], ['pen', 'Pen', PenTool]] as const).map(([m, l, I]) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => onMode(m)} className={`flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[12.5px] font-medium transition-all ${mode === m ? 'bg-[var(--p-surface)] text-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}><I size={14} strokeWidth={1.75} aria-hidden="true" />{l}</button>
          ))}
        </div>
      )}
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
      {<div className="w-[210px]"><Dropdown aria-label="Writing font" value={font} onChange={(v) => onFont(v as WritingFont)} options={FONT_OPTIONS} /></div>}
      <div className="ml-1 flex items-center gap-0.5" role="radiogroup" aria-label="Ink colour">
        {(Object.keys(INK) as InkColor[]).map((c) => <button key={c} type="button" className="waims-ink" role="radio" aria-checked={ink === c} aria-pressed={ink === c} aria-label={`${INK[c].label} (selected text or what you write next)`} title={INK[c].label} onMouseDown={(e) => e.preventDefault()} onClick={() => onInk(c)} style={{ ['--c' as string]: INK[c].hex }}><span /></button>)}
      </div>
      <span className="mx-1 h-5 w-px bg-[var(--p-border)]" aria-hidden="true" />
      <DictationBar
        projectId={projectId}
        onInsertText={(text) => onInsertDictation?.(text)}
        onExecuteCommand={(cmd) => onExecuteCommand?.(cmd)}
      />
      <button
        type="button"
        onClick={onTriggerBeautify}
        disabled={isBeautifying}
        aria-label={isBeautifying ? 'Beautifying chapter with AI...' : 'AI Beautify chapter'}
        title="AI Beautify (clean speech, remove fillers & fix punctuation)"
        className={`flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12px] font-medium transition-all ${
          isBeautifying
            ? 'animate-pulse bg-blue-100 text-blue-700'
            : 'text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink'
        }`}
      >
        <Sparkles size={14} className={isBeautifying ? 'animate-spin text-blue-600' : 'text-amber-500'} />
        <span className="hidden sm:inline">Beautify</span>
      </button>
      <span className="ml-auto" />
      <Tool label={muted ? 'Turn typing and pen sounds on' : 'Mute typing and pen sounds'} on={!muted} onClick={onMute}>{muted ? <VolumeX size={16} strokeWidth={1.75} /> : <Volume2 size={16} strokeWidth={1.75} />}</Tool>
      {<><Tool label="Undo (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => c().undo().run()}><Undo2 {...s} /></Tool>
      <Tool label="Redo (Ctrl+Shift+Z)" disabled={!editor.can().redo()} onClick={() => c().redo().run()}><Redo2 {...s} /></Tool></>}
    </div>
  );
}

export function BookEditor({ draftId }: { draftId: string }) {
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [active, setActive] = React.useState(0);
  const [saved, setSaved] = React.useState<'saved' | 'saving' | 'local' | 'conflict' | 'error'>('saved');
  const activeRef = React.useRef(0);
  const [muted, setMutedState] = React.useState(true);
  React.useEffect(() => setMutedState(isMuted()), []);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const [mode, setMode] = React.useState<'type' | 'pen'>('type');
  const slash = React.useRef<SlashHandle>(null);

  // Open the newest copy (server or this browser)
  React.useEffect(() => { let live = true; pullDraft(draftId).then((d) => { if (live) setDraft(d ?? blank(draftId)); }); return () => { live = false; }; }, [draftId]);

  // Debounced autosave (800 ms after the last change)
  const persist = React.useCallback((next: Draft) => {
    setDraft(next); setSaved('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      // 1) this browser, at once  2) the server (version-checked)
      const local = { ...(draftStore.load(next.id) as SyncDraft | null), ...next, updatedAt: new Date().toISOString(), dirty: true } as SyncDraft;
      if (!draftStore.save(local)) { setSaved('error'); return; }
      const r = await pushDraft(local);
      setSaved(r.status);
    }, 800);
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Placeholder.configure({ placeholder: 'Start writing this chapter… Type / for headings, lists and more.' }), CharacterCount, TextStyle, Color, Image.configure({ inline: true, allowBase64: true, HTMLAttributes: { class: 'hand-ink', alt: 'Handwriting' } })],
    editorProps: {
      attributes: { class: 'min-h-[60vh] outline-none', 'aria-label': 'Chapter text' },
      handleKeyDown: (_v, e) => { if (slash.current?.onKey(e)) { e.preventDefault(); return true; } if (e.ctrlKey || e.metaKey) return false; if (e.key === ' ' || e.key === 'Enter') keyClick('space'); else if (e.key === 'Backspace' || e.key === 'Delete') keyClick('delete'); else if (e.key.length === 1) keyClick('key'); return false; },
    },
    onUpdate: ({ editor: e }) => setDraft((d) => {
      if (!d) return d;
      const chapters = d.chapters.map((ch, i) => (i === activeRef.current ? { ...ch, html: e.getHTML() } : ch));
      const next = { ...d, chapters }; persist(next); return next;
    }),
  });

  const insertDictatedText = React.useCallback((text: string) => {
    if (!editor) return;
    const { from } = editor.state.selection;
    const before = from > 1 ? editor.state.doc.textBetween(from - 1, from, ' ', ' ') : '';
    const spacing = before && !/\s$/.test(before) ? ' ' : '';
    editor.chain().focus().insertContent(spacing + text).run();
  }, [editor]);

  const executeVoiceCommand = React.useCallback((cmd: string) => {
    if (!editor) return;
    const c = editor.chain().focus();
    switch (cmd) {
      case 'new_paragraph':
        c.enter().run();
        break;
      case 'full_stop':
        c.insertContent('. ').run();
        break;
      case 'comma':
        c.insertContent(', ').run();
        break;
      case 'question_mark':
        c.insertContent('? ').run();
        break;
      case 'heading':
        c.toggleHeading({ level: 2 }).run();
        break;
      case 'delete_that': {
        const { from } = editor.state.selection;
        const textBefore = editor.state.doc.textBetween(Math.max(0, from - 40), from, ' ');
        const match = textBefore.match(/\b\S+\b\s*$/);
        if (match) {
          c.deleteRange({ from: from - match[0].length, to: from }).run();
        } else {
          c.undo().run();
        }
        break;
      }
      case 'undo':
        c.undo().run();
        break;
      default:
        break;
    }
  }, [editor]);

  const beautify = useBeautify();
  const handleTriggerBeautify = React.useCallback(() => {
    if (!editor) return;
    const text = editor.getText();
    beautify.requestBeautify(text, 'auto');
  }, [editor, beautify]);

  // Load the selected chapter into the editor
  React.useEffect(() => {
    activeRef.current = active;
    if (editor && draft) editor.commands.setContent(draft.chapters[active]?.html ?? '', false);
  }, [editor, active, draft?.id]);

  if (!draft) return <div className="p-card solid h-64 animate-pulse" aria-busy="true" />;

  const words = editor?.storage.characterCount?.words?.() ?? 0;
  const loadNewer = async () => {
    const local = draftStore.load(draft.id) as SyncDraft | null;
    if (local) draftStore.save({ ...local, dirty: false, version: -1 } as SyncDraft); // force the server copy to win
    const d = await pullDraft(draft.id);
    if (d) { setDraft(d); editor?.commands.setContent(d.chapters[active]?.html ?? '', false); }
    setSaved('saved');
  };
  const keepMine = async () => {
    const { getDraftAction } = await import('../../app/studio/drafts-actions');
    const server = await getDraftAction(draft.id);
    const local = { ...(draftStore.load(draft.id) as SyncDraft), version: server?.version ?? 0, dirty: true } as SyncDraft;
    draftStore.save(local);
    setSaved((await pushDraft(local)).status);
  };
  const font: WritingFont = draft.font ?? 'serif';
  const penInk: InkColor = draft.ink ?? (isHand(font) ? 'blue' : 'black');
  const atCursor = editor?.getAttributes('textStyle').color as string | undefined;
  const ink: InkColor = (Object.keys(INK) as InkColor[]).find((k) => INK[k].hex.toLowerCase() === atCursor?.toLowerCase()) ?? penInk;
  // Pick up a pen: colours the selection, or (no selection) everything typed or written next. Black = default ink.
  const chooseInk = (c: InkColor) => {
    if (editor) {
      const chain = editor.chain().focus();
      if (c === 'black') chain.unsetColor().run(); else chain.setColor(INK[c].hex).run();
    }
    persist({ ...draft, ink: c });
  };
  // Pen strip result: insert at the cursor as normal text (same layer as typing), with a space between words
  const insertWritten = (text: string) => {
    if (!editor) return;
    const { from } = editor.state.selection;
    const before = from > 1 ? editor.state.doc.textBetween(from - 1, from, ' ', ' ') : '';
    const t = (before && !/\s/.test(before) ? ' ' : '') + text;
    const marks = penInk === 'black' ? [] : [{ type: 'textStyle', attrs: { color: INK[penInk].hex } }];
    editor.chain().focus().insertContent({ type: 'text', text: t, marks }).run();
  };
  // "Keep my handwriting": the ink itself, as an inline PNG on the ruled line (sanitiser allows only this)
  const insertInk = (png: string) => {
    if (!editor || !/^data:image\/png;base64,/.test(png)) return;
    editor.chain().focus().insertContent([{ type: 'image', attrs: { src: png, alt: 'Handwriting' } }, { type: 'text', text: ' ' }]).run();
  };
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
            {saved === 'saving' ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Saving…</>
              : saved === 'error' ? <span className="text-danger">Could not save. Copy your text to be safe.</span>
              : saved === 'local' ? <><CloudOff size={13} className="text-warn" aria-hidden="true" />Saved on this device only</>
              : saved === 'conflict' ? <><AlertTriangle size={13} className="text-warn" aria-hidden="true" />Newer copy on another device</>
              : <><Check size={13} className="text-ok" aria-hidden="true" />Saved</>}
          </span>
          {saved === 'conflict' && (
            <span className="mt-1 flex flex-wrap gap-1.5">
              <button type="button" className="p-btn slim" onClick={loadNewer}>Load newer</button>
              <button type="button" className="p-btn plain slim" onClick={keepMine}>Keep mine</button>
            </span>
          )}
          <span className="tabular-nums">{words.toLocaleString('en-IN')} words in this chapter</span>
        </div>
        <GrammarPanel editor={editor} />
      </aside>

      <div className="grid content-start gap-3">
        <input value={draft.title} onChange={(e) => persist({ ...draft, title: e.target.value })} placeholder="Book title" aria-label="Book title" maxLength={200}
          className="w-full bg-transparent font-read text-[30px] font-semibold leading-tight text-ink outline-none placeholder:text-ink-2/60" />
        <input value={draft.chapters[active]?.title ?? ''} onChange={(e) => setChapters(draft.chapters.map((c, i) => (i === active ? { ...c, title: e.target.value } : c)))} placeholder="Chapter title" aria-label="Chapter title" maxLength={200}
          className="w-full bg-transparent text-[17px] font-semibold text-ink-2 outline-none" />
        <Toolbar
          editor={editor}
          font={font}
          onFont={(f) => persist({ ...draft, font: f })}
          ink={ink}
          onInk={chooseInk}
          muted={muted}
          onMute={() => { setMuted(!muted); setMutedState(!muted); }}
          mode={mode}
          onMode={(m) => { setMode(m); if (m === 'pen' && !isHand(font)) persist({ ...draft, font: 'hand' }); }}
          projectId={draft.id}
          onInsertDictation={insertDictatedText}
          onExecuteCommand={executeVoiceCommand}
          onTriggerBeautify={handleTriggerBeautify}
          isBeautifying={beautify.isLoading}
        />
        <div className={`waims-paper rounded-[14px] border border-[var(--p-border)] bg-[#FFFDF8] px-6 py-8 shadow-sm transition-shadow sm:px-14 ${isHand(font) || mode === 'pen' ? 'hand-margin' : ''}`}>
          <div className={`waims-prose ${FONT_CLASS[font]}`}><EditorContent editor={editor} /></div>
          <SlashMenu ref={slash} editor={editor} />
        </div>
        {mode === 'pen' && <PenStrip ink={INK[penInk].hex} onText={insertWritten} onInk={insertInk} onUndo={() => editor?.chain().focus().undo().run()} />}
        <BeautifyReviewBar
          suggestions={beautify.suggestions}
          currentIndex={beautify.currentIndex}
          onPrev={beautify.prevSuggestion}
          onNext={beautify.nextSuggestion}
          onAcceptCurrent={() => beautify.acceptCurrent(editor)}
          onRejectCurrent={beautify.rejectCurrent}
          onAcceptAll={() => beautify.acceptAll(editor)}
          onRejectAll={beautify.rejectAll}
        />
      </div>
    </div>
  );
}
