import Link from 'next/link';
import { defaultEditorialStore } from '@waims/db';
import { BadgeCheck, BookOpen, Check, Clock3, FilePlus2, Inbox, PenLine, Sparkles, Wallet } from 'lucide-react';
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

const NEXT = [
  'Next step: write your first chapter. Your draft saves automatically.',
  'Submitted. An editor will pick it up soon; you will be notified here.',
  'In review. Check Submissions for your editor’s suggestions.',
  'Accepted. Choose a plan and publish your book.',
];
type Counts = { inReview: number; revisions: number; accepted: number };
const STATS = [
  { label: 'In review', value: (c: Counts) => c.inReview, icon: Clock3, href: '/studio/submissions', tone: '' },
  { label: 'Needs your changes', value: (c: Counts) => c.revisions, icon: PenLine, href: '/studio/submissions', tone: 'warn' },
  { label: 'Accepted', value: (c: Counts) => c.accepted, icon: BadgeCheck, href: '/studio/submissions', tone: '' },
  { label: 'Earnings', value: () => '—', icon: Wallet, href: '/studio/earnings', tone: '' },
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

      <div className="relative isolate grid gap-5">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-6 -top-10 -z-10 h-[340px] rounded-[32px] opacity-80 [background:radial-gradient(40%_60%_at_15%_20%,rgba(16,185,129,.16),transparent_70%),radial-gradient(45%_70%_at_85%_10%,rgba(59,91,219,.16),transparent_70%)] blur-2xl" />
      <section className="p-card glass !py-5" aria-label="Publishing progress">
        <ol className="relative grid grid-cols-4">
          {STEPS.map((s, i) => {
            const done = i < stage, now = i === stage;
            return (
              <li key={s.key} className="relative flex flex-col items-center gap-2 text-center">
                {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[18px] h-[2px] w-full -translate-y-1/2 ${i <= stage ? 'p-line-ok' : 'p-line-todo'}`} style={{ marginRight: 22, width: 'calc(100% - 44px)' }} />}
                <span className={`relative z-[1] grid h-9 w-9 place-items-center rounded-full border transition-all duration-200 ${done ? 'p-grad-ok' : now ? 'border-accent bg-[var(--p-surface)] text-accent shadow-[0_0_0_4px_var(--p-accent-soft)]' : 'border-[var(--p-border)] bg-[var(--p-surface)] text-ink-2'}`} aria-current={now ? 'step' : undefined}>
                  {done ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <s.icon size={16} strokeWidth={1.75} aria-hidden="true" />}
                </span>
                <span className={`text-[13px] ${now ? 'font-semibold text-ink' : 'text-ink-2'}`}>{s.label}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 border-t border-[var(--p-border)] pt-3 text-center text-[13px] text-ink-2">{NEXT[stage]}</p>
      </section>

      <div className="grid grid-cols-2 items-stretch gap-5 lg:grid-cols-4">
        {STATS.map(({ label, value, icon: I, href, tone }) => {
          const v = value({ inReview, revisions, accepted });
          return (
            <Link key={label} href={href} className="p-card glass p-stat p-lift !min-h-[104px] h-full text-inherit no-underline">
              <div className="min-w-0">
                <p className="k whitespace-nowrap">{label}</p>
                <p className="v text-ink">{v}</p>
                {tone === 'warn' && Number(v) > 0 && <span className="p-badge warn mt-1.5">Action needed</span>}
              </div>
              <span className="ico" aria-hidden="true"><I size={17} strokeWidth={1.75} /></span>
            </Link>
          );
        })}
      </div>

      <section className="p-card glass">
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
                <li key={s.id}><Link href={`/studio/submissions/${s.id}`} className="-mx-2 flex items-center gap-3 rounded-[8px] px-2 py-2.5 text-inherit no-underline transition-colors hover:bg-[var(--p-hover)]">
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{s.title}</span>
                  <span className="hidden text-[12px] capitalize text-ink-2 sm:inline">{s.publicationType}</span>
                  <span className={`p-badge ${tone}`}>{label}</span>
                </Link></li>
              );
            })}
          </ul>
        )}
      </section>
      </div>
    </>
  );
}
