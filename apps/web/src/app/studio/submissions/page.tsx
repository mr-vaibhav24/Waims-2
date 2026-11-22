import Link from 'next/link';
import { defaultEditorialStore, ensureFullDemoSeeded, seedDemoBooksForAuthor } from '@waims/db';
import { Inbox, FilePlus2 } from 'lucide-react';
import { getStudioAccess } from '../../../components/studio/guard';
import { STATUS_BADGE } from '../../admin/review/shared';
import { SubmissionRowActions } from './submission-row-actions';

export const dynamic = 'force-dynamic';

/** Author's own submissions with status, actions, flipbook reading, and audio. */
export default async function StudioSubmissions() {
  await ensureFullDemoSeeded();
  const { user } = await getStudioAccess();

  let subs = defaultEditorialStore.listSubmissions(user).filter((s) => s.authorId === user.id);
  if (subs.length === 0) {
    seedDemoBooksForAuthor(user.id, user.name);
    subs = defaultEditorialStore.listSubmissions(user).filter((s) => s.authorId === user.id);
  }

  const fmt = (d?: string) =>
    d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Submissions</h1>
          <p className="sub">Track each manuscript through editorial review, read in flipbook, or listen to audio.</p>
        </div>
        <div className="p-actions">
          <Link href="/studio/books/new" className="p-btn primary flex items-center gap-1.5">
            <FilePlus2 size={15} /> Start new submission
          </Link>
        </div>
      </div>

      {subs.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Inbox size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No submissions yet</p>
          <p className="text-[13px] text-ink-2">Finish a draft in the editor and submit it for review.</p>
          <Link href="/studio/books/new" className="p-btn primary mt-1">Start writing</Link>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto shadow-xs">
          <table className="p-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Submitted</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => {
                const [t, l] = STATUS_BADGE[s.status] || ['', s.status];
                return (
                  <tr key={s.id}>
                    <td className="font-semibold text-ink max-w-[260px]">
                      <Link href={`/studio/submissions/${s.id}`} className="text-ink hover:text-blue-600 truncate block">
                        {s.title}
                      </Link>
                    </td>
                    <td className="capitalize text-ink-2">{s.publicationType}</td>
                    <td className="text-ink-2">{fmt(s.submittedAt)}</td>
                    <td>
                      <span className={`p-badge ${t}`}>{l}</span>
                    </td>
                    <td className="text-right">
                      <SubmissionRowActions
                        submissionId={s.id}
                        publicationId={s.publicationId || s.id}
                        title={s.title}
                        status={s.status}
                      />
                    </td>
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
