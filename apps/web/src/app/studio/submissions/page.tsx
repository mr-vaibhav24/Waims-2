import Link from 'next/link';
import { defaultEditorialStore } from '@waims/db';
import { Inbox } from 'lucide-react';
import { getStudioAccess } from '../../../components/studio/guard';
import { STATUS_BADGE } from '../../admin/review/shared';

export const dynamic = 'force-dynamic';

/** Author's own submissions with status, reviewer due date and the last decision. */
export default async function StudioSubmissions() {
  const { user } = await getStudioAccess();
  const subs = defaultEditorialStore.listSubmissions(user).filter((s) => s.authorId === user.id);
  const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  return (
    <>
      <div className="p-head"><div><h1>Submissions</h1><p className="sub">Track each manuscript through editorial review.</p></div></div>
      {subs.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Inbox size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No submissions yet</p>
          <p className="text-[13px] text-ink-2">Finish a draft in the editor and submit it for review.</p>
          <Link href="/studio/books/new" className="p-btn primary mt-1">Start writing</Link>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Title</th><th>Type</th><th>Submitted</th><th>Status</th></tr></thead>
            <tbody>{subs.map((s) => { const [t, l] = STATUS_BADGE[s.status]; return (
              <tr key={s.id}><td className="font-semibold text-ink"><Link href={`/studio/submissions/${s.id}`} className="text-ink hover:text-accent">{s.title}</Link></td><td className="capitalize">{s.publicationType}</td><td className="text-ink-2">{fmt(s.submittedAt)}</td><td><span className={`p-badge ${t}`}>{l}</span></td></tr>
            ); })}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
