'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { draftStore } from '../studio/book-editor';
import { FlipBook } from './flip-book';
import { paginateDraftAction, type ReaderResult } from './actions';

/** Author preview: paginates the local draft on the server and opens it in the flip-book. */
export function DraftReader({ draftId }: { draftId: string }) {
  const [title, setTitle] = React.useState('');
  const [res, setRes] = React.useState<ReaderResult | null | 'missing'>(null);
  React.useEffect(() => {
    const d = draftStore.load(draftId);
    if (!d) { setRes('missing'); return; }
    setTitle(d.title);
    paginateDraftAction({ id: d.id, title: d.title, chapters: d.chapters }).then(setRes, () => setRes({ ok: false, pages: [], toc: [] }));
  }, [draftId]);

  return (
    <>
      <div className="p-page-title">
        <Link href={`/studio/books/${draftId}`} className="p-back" aria-label="Back to the editor"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1>Reader preview</h1>
      </div>
      {res === null && <div className="mx-auto aspect-[1.333] w-full max-w-[1040px] animate-pulse rounded-[8px] bg-[var(--p-surface-2)]" aria-busy="true" aria-label="Laying out pages" />}
      {res === 'missing' && <div className="p-card solid py-10 text-center text-[13.5px] text-ink-2">This draft is not on this device.</div>}
      {res && res !== 'missing' && !res.ok && <div className="p-card solid py-10 text-center text-[13.5px] text-ink-2">The pages could not be laid out. Add some text and try again.</div>}
      {res && res !== 'missing' && res.ok && <FlipBook title={title} pages={res.pages} toc={res.toc} />}
    </>
  );
}
