import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultDownloadsPrintStore } from '@waims/db';
import { ArrowLeft, BookOpen, Lock } from 'lucide-react';
import { fetchBook } from '../../../../lib/catalog';
import { paginate } from '../../../../lib/paginate';
import { FlipBook } from '../../../../components/reader/flip-book';
import { DownloadMenu } from '../../../../components/reader/download-menu';

/*
 * Public reader (P2-T19 / P2-T11) for books published through the pipeline. Free books: whole book.
 * Paid books: first chapter as a preview + "Get this book". Text comes from the published record;
 * HTML is sanitised by the pagination layer. Not indexed (the book page is the canonical page).
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const res = await fetchBook((await params).slug);
  return res.state === 'ok'
    ? { title: `Read · ${res.data.item.title}`, robots: { index: false, follow: true }, alternates: { canonical: `/books/${res.data.item.slug}` } }
    : { title: 'Reader' };
}

export default async function ReadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await fetchBook(slug);
  if (res.state === 'missing') notFound();
  const back = <Link href={`/books/${encodeURIComponent(slug)}`} className="p-link mb-4 inline-flex"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />Back to the book</Link>;
  if (res.state !== 'ok') return <section className="pub-sec">{back}<p className="text-ink-2">The reader is not available right now. Please try again shortly.</p></section>;

  const { item, authors } = res.data;
  const book = defaultDownloadsPrintStore.getBook(item.id);
  if (item.status !== 'published' || !book || book.chapters.length === 0) {
    return (
      <section className="pub-sec">
        {back}
        <div className="p-card glass mx-auto grid max-w-lg justify-items-center gap-2 py-12 text-center">
          <BookOpen size={26} className="text-ink-2" aria-hidden="true" />
          <h1 className="text-[18px] font-semibold text-ink">Reading isn’t available yet</h1>
          <p className="text-[13.5px] text-ink-2">This book’s pages are still being prepared. Check back soon.</p>
        </div>
      </section>
    );
  }

  const chapters = [...book.chapters].sort((a, b) => a.order - b.order);
  const preview = book.isPaid;
  const shown = preview ? chapters.slice(0, 1) : chapters;
  const result = await paginate({ id: item.id, title: item.title, author: authors[0]?.name ?? book.authorName, chapters: shown.map((c) => ({ id: c.id, title: c.title, html: c.html })) });

  return (
    <section className="pub-sec !pt-6" aria-label={`Read ${item.title}`}>
      {back}
      {preview && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-surface)] px-4 py-3">
          <Lock size={16} className="text-accent" aria-hidden="true" />
          <p className="text-[13.5px] text-ink">You’re reading a free preview: chapter 1 of {chapters.length}.</p>
          <Link href={`/books/${encodeURIComponent(item.slug)}`} className="pub-btn prim ml-auto !py-1.5">Get this book</Link>
        </div>
      )}
      {result.ok
        ? <FlipBook title={item.title} cover={item.coverUrl && /^https:\/\//.test(item.coverUrl) ? item.coverUrl : null} pages={result.pages} toc={result.toc} actions={book.allowDownload ? <DownloadMenu bookId={item.id} watermarked={book.isPaid} /> : undefined} />
        : <p className="text-ink-2">The pages could not be laid out. Please try again later.</p>}
    </section>
  );
}
