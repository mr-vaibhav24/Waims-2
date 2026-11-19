'use client';

import * as React from 'react';
import { BookText, ChevronDown, Download, FileText, Columns2 } from 'lucide-react';

/*
 * Reader download menu (P2-T26b). Shown only when the author allows downloads. Each link goes to
 * /download/<book>/<format>, which re-checks sign-in and entitlement every time.
 */
const ITEMS = [
  { format: 'pdf_single', label: 'PDF · single pages', hint: 'Best for phones and printing', icon: FileText },
  { format: 'pdf_spread', label: 'PDF · two-page spread', hint: 'Like the open book', icon: Columns2 },
  { format: 'epub', label: 'EPUB', hint: 'For e-readers, text resizes', icon: BookText },
] as const;

export function DownloadMenu({ bookId, watermarked, className = '' }: { bookId: string; watermarked: boolean; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="p-btn"><Download size={15} aria-hidden="true" />Download<ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" /></button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-[280px] overflow-hidden rounded-[14px] border border-[var(--p-border)] bg-[var(--p-surface)]/95 p-1.5 shadow-[0_24px_48px_-20px_rgba(15,23,42,.45)] backdrop-blur">
          {ITEMS.map(({ format, label, hint, icon: I }) => (
            <a key={format} role="menuitem" href={`/download/${encodeURIComponent(bookId)}/${format}`} onClick={() => setOpen(false)}
              className="flex items-start gap-3 rounded-[10px] px-3 py-2.5 text-inherit no-underline transition-colors hover:bg-[var(--p-hover)]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-accent"><I size={15} aria-hidden="true" /></span>
              <span><b className="block text-[13.5px] font-semibold text-ink">{label}</b><span className="text-[12px] text-ink-2">{hint}</span></span>
            </a>
          ))}
          {watermarked && <p className="border-t border-[var(--p-border)] px-3 pb-1 pt-2 text-[11.5px] text-ink-2">Your copy carries your name. Please don’t share it.</p>}
        </div>
      )}
    </div>
  );
}
