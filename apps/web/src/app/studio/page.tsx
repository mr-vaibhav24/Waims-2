import Link from 'next/link';
import { defaultEditorialStore } from '@waims/db';
import { BookOpen, Check, FilePlus2, Inbox, PenLine, Sparkles, Wallet } from 'lucide-react';
import { getStudioAccess } from '../../components/studio/guard';
import { STATUS_BADGE } from '../admin/review/shared';

/*
 * Author dashboard. Funnel: write → submit → review → publish → share. One primary CTA
 * ("Start a new book"); every empty state points to the next step. Only the author's own data.
 */
export const dynamic = 'force-dynamic';

const STEPS = [
  { key: 'write', label: 'Write', icon: PenLine },
  { key: 'submit', label: 'Submit', icon: Inbox },
  { key: 'review', label: 'Review', icon: Sparkles },
  { key: 'publish', label: 'Publish', icon: BookOpen },
] as const;

export default async function StudioHome() {
  const { user } = await getStudioAccess();
  const subs = defaultEditorialStore.listSubmissions(user).filter((s) => s.authorId === user.id);
  const inReview = subs.filter((s) => s.status === 'submitted' || s.status === 'in_review').length;
  const revisions = subs.filter((s) => s.status === 'revisions_requested').length;
  const accepted = subs.filter((s) => s.status === 'accepted').length;
  // Furthest funnel step reached, for the progress tracker
  const stage = accepted ? 3 : subs.some((s) => s.status !== 'submitted') ? 2 : subs.length ? 1 : 0;
  const first = user.name.split(' ')[0];

  return (
    <>
      <div className="p-head">
        <div><h1>Welcome{first && first !== 'Dev' ? `, ${first}` : ''}</h1><p className="sub">Your books, reviews and earnings in one place.</p></div>
        <Link href="/studio/books/new" className="p-btn primary"><FilePlus2 size={16} strokeWidth={1.75} aria-hidden="true" />Start a new book</Link>
      </div>

      <section className="p-card glass" aria-label="Publishing progress">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => {
            const done = i < stage, now = i === stage;
            return (
              <li key={s.key} className="flex flex-col items-center gap-1.5 text-center">
                <span className={`grid h-9 w-9 place-items-center rounded-full border transition-colors ${done ? 'border-ok bg-ok text-white' : now ? 'border-accent bg-[var(--p-surface)] text-accent' : 'border-border text-ink-2'}`} aria-current={now ? 'step' : undefined}>
                  {done ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <s.icon size={16} strokeWidth={1.75} aria-hidden="true" />}
                </span>
                <span className={`text-[12.5px] ${now ? 'font-semibold text-ink' : 'text-ink-2'}`}>{s.label}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="p-bento">
        {[['In review', inReview, 'info'], ['Needs your changes', revisions, revisions ? 'warn' : ''], ['Accepted', accepted, 'ok']].map(([k, v, t]) => (
          <div key={k as string} className="p-card solid p-lift">
            <p className="text-[12.5px] text-ink-2">{k}</p>
            <p className="mt-1 flex items-center gap-2 text-[26px] font-bold tabular-nums text-ink">{v}{k === 'Needs your changes' && Number(v) > 0 && <span className="p-badge warn">Action needed</span>}</p>
          </div>
        ))}
        <Link href="/studio/earnings" className="p-card solid p-lift block">
          <p className="flex items-center gap-1.5 text-[12.5px] text-ink-2"><Wallet size={14} strokeWidth={1.75} aria-hidden="true" />Earnings</p>
          <p className="mt-1 text-[26px] font-bold text-ink">—</p>
        </Link>
      </div>

      <section className="p-card solid">
        <div className="p-card-title"><h3>Recent submissions</h3><Link href="/studio/submissions" className="text-[12.5px] text-accent hover:underline">View all</Link></div>
        {subs.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <PenLine size={24} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
            <p className="text-[14px] font-semibold text-ink">Your first book starts here</p>
            <p className="max-w-sm text-[13px] text-ink-2">Write in the editor, then submit it for editorial review. You will see every comment and decision here.</p>
            <Link href="/studio/books/new" className="p-btn primary mt-1">Start writing</Link>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--p-border)]">
            {subs.slice(0, 5).map((s) => {
              const [tone, label] = STATUS_BADGE[s.status];
              return (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{s.title}</span>
                  <span className="hidden text-[12px] capitalize text-ink-2 sm:inline">{s.publicationType}</span>
                  <span className={`p-badge ${tone}`}>{label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
