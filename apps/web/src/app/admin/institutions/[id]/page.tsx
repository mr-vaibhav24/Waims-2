import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultInstitutionEngine } from '@waims/db';
import { ArrowLeft } from 'lucide-react';

/* Institution detail: verification, plan usage and faculty (real records only). */
export const dynamic = 'force-dynamic';

const VERIFY: Record<string, [string, string]> = { verified: ['ok', 'Verified'], pending: ['warn', 'Pending'], rejected: ['danger', 'Rejected'] };
const MEMBER: Record<string, string> = { active: 'ok', invited: 'warn', suspended: 'danger' };

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit < 0 ? 0 : Math.min(100, Math.round((used / Math.max(limit, 1)) * 100));
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-[12.5px]"><span className="text-ink-2">{label}</span><span className="tabular-nums text-ink">{used} / {limit < 0 ? 'unlimited' : limit}</span></div>
      <div className="p-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default async function InstitutionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const detail = defaultInstitutionEngine.getInstitutionDetail(id);
  if (!detail) notFound();
  const { institution: i, members } = detail;
  const [tone, label] = VERIFY[i.verificationStatus] ?? ['', i.verificationStatus];

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/institutions" className="p-back" aria-label="Back to institutions"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{i.name}</h1>
        <span className={`p-badge ${tone}`}>{label}</span>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/admin/institutions/${id}/builder`} className="p-btn secondary slim">
            SDUI Profile Builder
          </Link>
          <Link href={`/admin/institutions/${id}/research`} className="p-btn secondary slim">
            Research & NAAC/NIRF
          </Link>
          <Link href={`/admin/institutions/${id}/reviews`} className="p-btn primary slim">
            Manuscript Review Desk
          </Link>
        </div>
      </div>
      <div className="p-layout">
        <div className="main">
          <section className="p-card solid !p-0 overflow-x-auto">
            <div className="p-card-title px-4 pt-4"><h3>Faculty</h3><span className="text-[12px] text-ink-2">{members.length}</span></div>
            {members.length === 0 ? <p className="px-4 pb-5 text-[13px] text-ink-2">No faculty members yet.</p> : (
              <table className="p-table">
                <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Role</th><th>Status</th></tr></thead>
                <tbody>{members.map((m) => (
                  <tr key={m.id}>
                    <td className="font-semibold text-ink">{m.userName}</td>
                    <td className="text-ink-2">{m.userEmail}</td>
                    <td>{m.department}</td>
                    <td className="capitalize">{String(m.role).replace(/_/g, ' ')}</td>
                    <td><span className={`p-badge ${MEMBER[m.status] ?? ''} capitalize`}>{m.status}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="aside">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Details</h3></div>
            <dl className="grid gap-2 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Domain</dt><dd className="font-mono text-ink">{i.domain}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Contact</dt><dd className="truncate text-ink">{i.contactEmail}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Plan</dt><dd className="capitalize text-ink">{i.planId.replace(/_/g, ' ')}</dd></div>
              {i.gstin && <div className="flex justify-between gap-3"><dt className="text-ink-2">GSTIN</dt><dd className="font-mono text-ink">{i.gstin}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Joined</dt><dd className="text-ink">{new Date(i.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
            </dl>
          </section>
          <section className="p-card glass grid gap-3">
            <div className="p-card-title"><h3>Plan usage</h3></div>
            <Meter label="Faculty" used={i.quotas.facultyMembersCount} limit={i.quotas.facultyMembersLimit} />
            <Meter label="Books" used={i.quotas.booksCreated} limit={i.quotas.totalBooksAllowed} />
            <Meter label="AI checks" used={i.quotas.aiChecksUsed} limit={i.quotas.aiChecksLimit} />
          </section>
        </aside>
      </div>
    </>
  );
}
