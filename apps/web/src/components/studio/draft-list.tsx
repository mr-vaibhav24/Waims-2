'use client';

import * as React from 'react';
import Link from 'next/link';
import { BookOpen, PenLine } from 'lucide-react';
import { type Draft } from './book-editor';
import { listAllDrafts } from './draft-sync';

export function DraftList() {
  const [drafts, setDrafts] = React.useState<Draft[] | null>(null);
  React.useEffect(() => { listAllDrafts().then(setDrafts, () => setDrafts([])); }, []);
  if (!drafts) return <div className="p-card solid h-32 animate-pulse" aria-busy="true" />;
  if (drafts.length === 0) return (
    <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
      <PenLine size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
      <p className="text-[14px] font-semibold text-ink">No drafts yet</p>
      <p className="text-[13px] text-ink-2">Start a book: chapters, formatting and autosave are ready.</p>
      <Link href="/studio/books/new" className="p-btn primary mt-1">Start writing</Link>
    </div>
  );
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {drafts.map((d) => (
        <li key={d.id}>
          <Link href={`/studio/books/${d.id}`} className="p-card solid p-lift flex h-full gap-3">
            <span className="grid h-16 w-12 flex-none place-items-center rounded-[6px] bg-gradient-to-br from-[#0B1A45] to-[#2563EB] text-white"><BookOpen size={18} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-ink">{d.title || 'Untitled book'}</span>
              <span className="block text-[12.5px] text-ink-2">{d.chapters.length} chapter{d.chapters.length === 1 ? '' : 's'}</span>
              <span className="block text-[12px] text-ink-2">Edited {new Date(d.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
