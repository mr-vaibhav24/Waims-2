import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultPublicEventStore } from '@waims/db';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { CategoryForm, EventForm, StatusActions } from '../forms';

export const dynamic = 'force-dynamic';
const TONE: Record<string, [string, string]> = { draft: ['', 'Draft'], published: ['ok', 'Live'], closed: ['warn', 'Closed'] };

export default async function EditEvent({ params }: { params: Promise<{ slug: string }> }) {
  await getPanelAccess();
  const { slug } = await params;
  const ev = /^[a-z0-9-]{1,120}$/.test(slug) ? defaultPublicEventStore.getBySlug(slug, true) : null;
  if (!ev) notFound();
  const [tone, label] = TONE[ev.status] ?? ['', ev.status];
  const categories = ev.categories ?? []; // older records have none
  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/events" className="p-back" aria-label="Back to events"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{ev.title}</h1><span className={`p-badge ${tone}`}>{label}</span>
      </div>
      <div className="p-layout">
        <div className="main"><section className="p-card solid"><EventForm ev={ev} /></section></div>
        <aside className="aside">
          <section className="p-card glass">
            <div className="p-card-title"><h3>Status</h3></div>
            <StatusActions ev={ev} />
            {ev.status === 'published' && <Link href={`/events/${ev.slug}`} target="_blank" className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-accent hover:underline"><ExternalLink size={13} aria-hidden="true" />View public page</Link>}
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Award categories</h3><span className="text-[12px] text-ink-2">{categories.length}</span></div>
            {categories.length > 0 && (
              <ul className="mb-3 grid gap-1.5">
                {categories.map((c) => (
                  <li key={c.id} className="rounded-[10px] border border-[var(--p-border)] px-3 py-2 text-[13px]">
                    <b className="text-ink">{c.name}</b>
                    <span className="block text-[12px] text-ink-2">{[c.minQrateGrade && `Qrate ${c.minQrateGrade}+`, c.maxNominees && `up to ${c.maxNominees} nominees`].filter(Boolean).join(' · ') || 'Open to all'}</span>
                  </li>
                ))}
              </ul>
            )}
            <CategoryForm slug={ev.slug} />
          </section>
        </aside>
      </div>
    </>
  );
}
