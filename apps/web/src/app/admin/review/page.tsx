import Link from 'next/link';
import { defaultEditorialStore } from '@waims/db';
import type { SubmissionStatus } from '@waims/types';
import { Inbox } from 'lucide-react';
import { getPanelAccess } from '../../../components/panel/guard';
import { STATUS_BADGE } from './shared';

/*
 * P2-T13 UI: editorial review queue. Server-rendered from the editorial store with the signed-in
 * user, so the store's deny-by-default rules decide what each reviewer sees.
 */
export const dynamic = 'force-dynamic';

const TABS: { key: '' | SubmissionStatus; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'submitted', label: 'New' },
  { key: 'in_review', label: 'In review' },
  { key: 'revisions_requested', label: 'Revisions' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
];

function checksBadge(c?: { status: string; similarityPercent: number }) {
  if (!c) return <span className="p-badge">Pending</span>;
  const tone = c.status === 'failed' ? 'danger' : c.status === 'warnings' ? 'warn' : c.status === 'passed' ? 'ok' : '';
  return <span className={`p-badge ${tone}`}>{c.similarityPercent}% similar</span>;
}

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const access = await getPanelAccess();
  const active = TABS.find((t) => t.key === status)?.key ?? '';
  const all = defaultEditorialStore.listSubmissions(access.user);
  const rows = active ? all.filter((s) => s.status === active) : all;
  const count = (k: '' | SubmissionStatus) => (k ? all.filter((s) => s.status === k).length : all.length);
  const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Submissions</h1>
          <p className="sub">Books, chapters and articles waiting for editorial review.</p>
        </div>
      </div>

      <nav className="p-tabs" aria-label="Filter by status">
        {TABS.map((t) => (
          <Link key={t.label} href={t.key ? `/admin/review?status=${t.key}` : '/admin/review'} className={`p-tab ${active === t.key ? 'on' : ''}`} aria-current={active === t.key ? 'page' : undefined}>
            {t.label}<span className="p-badge !h-5 !px-1.5 !text-[11px]">{count(t.key)}</span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Inbox size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">Nothing here</p>
          <p className="text-[13px] text-ink-2">New submissions appear here when authors submit them for review.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Title</th><th>Author</th><th>Type</th><th>Checks</th><th>Reviewer</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((s) => {
                const [tone, label] = STATUS_BADGE[s.status];
                return (
                  <tr key={s.id}>
                    <td className="max-w-[280px]"><Link href={`/admin/review/${s.id}`} className="block truncate font-semibold text-ink hover:text-accent">{s.title}</Link></td>
                    <td>{s.authorName}</td>
                    <td className="capitalize">{s.publicationType}</td>
                    <td>{checksBadge(s.automatedChecks)}</td>
                    <td className="text-ink-2">{s.assignedReviewerName ?? 'Unassigned'}</td>
                    <td className="text-ink-2">{fmt(s.dueDate)}</td>
                    <td><span className={`p-badge ${tone}`}>{label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
