import Link from 'next/link';
import { defaultQrateStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { Star } from 'lucide-react';
import { notFound } from 'next/navigation';
import { QRATE_STATUS } from '../shared';
import { getPanelAccess } from '../../../../components/panel/guard';

/* P2-T15 UI: Qrate queue. Assessors confirm or adjust the AI draft per dimension. */
export const dynamic = 'force-dynamic';


export default async function QrateQueuePage() {
  const access = await getPanelAccess();
  if (!can({ id: access.user.id, role: access.user.role as UserRole }, 'qrate.assess')) notFound();
  const rows = defaultQrateStore.listAssessments();

  return (
    <>
      <div className="p-head"><div><h1>Qrate assessments</h1><p className="sub">Check the AI draft against the checklist, adjust scores with notes, then confirm. Payment never affects a score.</p></div></div>
      {rows.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Star size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No assessments waiting</p>
          <p className="text-[13px] text-ink-2">AI drafts appear here after a manuscript passes editorial review.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Book</th><th>Score</th><th>Band</th><th>Assessor</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const [tone, label] = QRATE_STATUS[r.status] ?? ['', r.status];
                return (
                  <tr key={r.assessmentId}>
                    <td className="max-w-[300px]"><Link href={`/admin/review/qrate/${r.assessmentId}`} className="block truncate font-semibold text-ink hover:text-accent">{r.bookTitle}</Link></td>
                    <td className="tabular-nums">{r.overallScore.toFixed(1)}</td>
                    <td><span className="p-badge brand">{r.gradeBand}</span></td>
                    <td className="text-ink-2">{r.assessorName ?? '—'}</td>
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
