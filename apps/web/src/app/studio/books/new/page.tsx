import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { ArrowRight, FileUp, PenLine } from 'lucide-react';
import { getStudioAccess } from '../../../../components/studio/guard';

/* Start a book: write from scratch (fresh draft id) or upload an unpublished manuscript (P2-T28b). */
export const dynamic = 'force-dynamic';

export default async function NewBook() {
  await getStudioAccess();
  const options = [
    { href: `/studio/books/${randomUUID()}`, icon: PenLine, title: 'Write in the editor', text: 'Start with a blank page. Chapters, pen input, spell-check and autosave included.', cta: 'Start writing' },
    { href: '/studio/upload', icon: FileUp, title: 'Upload a manuscript', text: 'Already written it? Upload a Word file or PDF and we’ll split it into chapters for you.', cta: 'Upload a file' },
  ];
  return (
    <div className="relative isolate mx-auto grid w-full max-w-[880px] gap-6 py-4">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-8 -top-6 -z-10 h-[300px] opacity-80 blur-2xl [background:radial-gradient(40%_60%_at_20%_30%,rgba(16,185,129,.14),transparent_70%),radial-gradient(45%_70%_at_80%_20%,rgba(59,91,219,.16),transparent_70%)]" />
      <div className="text-center">
        <h1 className="text-[24px] font-bold text-ink">How would you like to start?</h1>
        <p className="mt-1 text-[14px] text-ink-2">Either way, an editor reviews your work before anything is published.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {options.map(({ href, icon: I, title, text, cta }) => (
          <Link key={title} href={href} className="p-card glass p-lift group grid gap-3 !p-6 text-inherit no-underline">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent transition-transform duration-200 group-hover:scale-105"><I size={22} strokeWidth={1.75} aria-hidden="true" /></span>
            <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
            <p className="text-[13.5px] leading-relaxed text-ink-2">{text}</p>
            <span className="mt-1 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-accent">{cta}<ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
