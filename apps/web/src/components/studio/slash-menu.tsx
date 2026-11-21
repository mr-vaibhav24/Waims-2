'use client';

import * as React from 'react';
import type { ChainedCommands, Editor } from '@tiptap/react';
import { Heading2, Heading3, List, ListOrdered, Minus, Pilcrow, Quote, type LucideIcon } from 'lucide-react';

/*
 * P2-T02-S2 slash commands: type "/" at the start of a line or after a space to insert a block.
 * Filter by typing (/quo → Quote), ↑/↓ to choose, Enter to apply, Esc to close. Only blocks the
 * book schema allows (no foreign styles), so pasted/typed content stays inside the locked typography.
 */
type Item = { id: string; label: string; hint: string; keywords: string; icon: LucideIcon; run: (c: ChainedCommands) => ChainedCommands };
const ITEMS: Item[] = [
  { id: 'text', label: 'Text', hint: 'Plain paragraph', keywords: 'paragraph text normal p', icon: Pilcrow, run: (c) => c.setParagraph() },
  { id: 'h2', label: 'Heading', hint: 'Section title', keywords: 'heading title h2 section', icon: Heading2, run: (c) => c.setHeading({ level: 2 }) },
  { id: 'h3', label: 'Subheading', hint: 'Smaller title', keywords: 'subheading subtitle h3', icon: Heading3, run: (c) => c.setHeading({ level: 3 }) },
  { id: 'ul', label: 'Bulleted list', hint: 'Simple list', keywords: 'bullet list ul unordered', icon: List, run: (c) => c.toggleBulletList() },
  { id: 'ol', label: 'Numbered list', hint: 'List with numbers', keywords: 'numbered ordered list ol 1', icon: ListOrdered, run: (c) => c.toggleOrderedList() },
  { id: 'quote', label: 'Quote', hint: 'Quotation block', keywords: 'quote blockquote citation', icon: Quote, run: (c) => c.toggleBlockquote() },
  { id: 'hr', label: 'Divider', hint: 'Section break', keywords: 'divider line rule break hr separator', icon: Minus, run: (c) => c.setHorizontalRule() },
];

export interface SlashHandle { onKey: (e: KeyboardEvent) => boolean }

export const SlashMenu = React.forwardRef<SlashHandle, { editor: Editor | null }>(function SlashMenu({ editor }, ref) {
  const [state, setState] = React.useState<{ query: string; from: number; to: number; x: number; y: number } | null>(null);
  const [index, setIndex] = React.useState(0);
  const listId = React.useId();

  // Watch typing: open when the text before the cursor ends with "/word" at a line start or after a space
  React.useEffect(() => {
    if (!editor) return;
    const check = () => {
      const { selection } = editor.state;
      if (!selection.empty) return setState(null);
      const $from = selection.$from;
      if (!$from.parent.isTextblock || $from.parent.type.name === 'codeBlock') return setState(null);
      const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼');
      const m = /(?:^|\s)\/([\p{L}\d]{0,20})$/u.exec(before);
      if (!m) return setState(null);
      const pos = selection.from;
      const c = editor.view.coordsAtPos(pos);
      setState({ query: m[1]!.toLowerCase(), from: pos - m[1]!.length - 1, to: pos, x: c.left, y: c.bottom });
    };
    const close = () => setTimeout(() => setState(null), 120);
    editor.on('transaction', check);
    editor.on('blur', close);
    return () => { editor.off('transaction', check); editor.off('blur', close); };
  }, [editor]);

  const items = React.useMemo(() => {
    if (!state) return [];
    const q = state.query;
    return q ? ITEMS.filter((i) => i.label.toLowerCase().includes(q) || i.keywords.includes(q)) : ITEMS;
  }, [state]);
  React.useEffect(() => setIndex(0), [state?.query]);
  // Keep the highlight inside the list even in the render right after the filter shrinks it
  const sel = items.length ? Math.min(index, items.length - 1) : 0;

  const apply = React.useCallback((item: Item) => {
    if (!editor || !state) return;
    // One command chain: remove the typed "/query" and change the block in a single step
    item.run(editor.chain().focus().deleteRange({ from: state.from, to: state.to })).run();
    setState(null);
  }, [editor, state]);

  React.useImperativeHandle(ref, () => ({
    onKey: (e) => {
      if (!state || items.length === 0) return false;
      if (e.key === 'ArrowDown') { setIndex((sel + 1) % items.length); return true; }
      if (e.key === 'ArrowUp') { setIndex((sel - 1 + items.length) % items.length); return true; }
      if (e.key === 'Enter' || e.key === 'Tab') { apply(items[sel]!); return true; }
      if (e.key === 'Escape') { setState(null); return true; }
      return false;
    },
  }), [state, items, sel, apply]);

  if (!state || items.length === 0) return null;
  const left = Math.min(state.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 260);
  return (
    <div className="p-popover slash-menu" style={{ left, top: state.y + 6 }} role="listbox" id={listId} aria-label="Insert block" aria-activedescendant={`${listId}-${items[sel]!.id}`}>
      <div className="slash-h">Blocks</div>
      {items.map((it, i) => {
        const I = it.icon;
        return (
          <div key={it.id} id={`${listId}-${it.id}`} role="option" aria-selected={i === sel} className={`slash-item${i === sel ? ' on' : ''}`}
            onMouseDown={(e) => { e.preventDefault(); apply(it); }} onMouseEnter={() => setIndex(i)}>
            <span className="ic"><I size={15} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className="grid"><b>{it.label}</b><small>{it.hint}</small></span>
          </div>
        );
      })}
    </div>
  );
});
