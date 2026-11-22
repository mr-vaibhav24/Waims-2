import Link from 'next/link';
import { defaultInstitutionEngine, ensureFullDemoSeeded } from '@waims/db';
import { Building2, Search } from 'lucide-react';
import { Dropdown } from '@waims/ui';

/*
 * Institutions (P4-T01 data). Real records from the institution store; the previous page held
 * hard-coded sample people and has been replaced. Search, verification filter, paging.
 */
export const dynamic = 'force-dynamic';

const VERIFY_TONE: Record<string, [string, string]> = { verified: ['ok', 'Verified'], pending: ['warn', 'Pending'], rejected: ['danger', 'Rejected'] };
const quota = (used: number, limit: number) => (limit < 0 ? `${used} / unlimited` : `${used} / ${limit}`);

export default async function InstitutionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await ensureFullDemoSeeded();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 100);
  const status = ['verified', 'pending', 'rejected'].includes(sp.status ?? '') ? sp.status : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const res = defaultInstitutionEngine.listInstitutions({ page, pageSize: 25, status, search: q || undefined });
  const href = (p: number) => {
    const u = new URLSearchParams(); if (q) u.set('q', q); if (status) u.set('status', status); if (p > 1) u.set('page', String(p));
    const s = u.toString(); return s ? `/admin/institutions?${s}` : '/admin/institutions';
  };

  return (
    <>
      <div className="p-head"><div><h1>Institutions</h1><p className="sub">Universities, colleges and organisations on WAIMS, with verification and plan usage.</p></div></div>

      <form method="get" role="search" className="p-card glass flex flex-wrap items-end gap-3 !py-3">
        <div className="p-field min-w-[220px] flex-1"><label htmlFor="i-q">Search</label>
          <div className="p-affix"><Search size={15} className="wi" aria-hidden="true" /><input id="i-q" name="q" type="search" defaultValue={q} placeholder="Name or domain" maxLength={100} /></div>
        </div>
        <div className="p-field w-[190px]"><label htmlFor="i-s">Verification</label><Dropdown id="i-s" name="status" defaultValue={status ?? ''} options={[{ value: '', label: 'All' }, { value: 'verified', label: 'Verified' }, { value: 'pending', label: 'Pending' }, { value: 'rejected', label: 'Rejected' }]} /></div>
        <button type="submit" className="p-btn primary">Apply</button>
        {(q || status) && <Link href="/admin/institutions" className="p-btn plain">Clear</Link>}
      </form>

      {res.items.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Building2 size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">{q || status ? 'No institutions match these filters' : 'No institutions yet'}</p>
          <p className="text-[13px] text-ink-2">Institutions appear here when they sign up for an institution plan.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Institution</th><th>Domain</th><th>Faculty</th><th>Books</th><th>AI checks</th><th>Status</th></tr></thead>
            <tbody>{res.items.map((i) => {
              const [tone, label] = VERIFY_TONE[i.verificationStatus] ?? ['', i.verificationStatus];
              return (
                <tr key={i.id}>
                  <td className="max-w-[280px]"><Link href={`/admin/institutions/${i.id}`} className="block truncate font-semibold text-ink hover:text-accent">{i.name}</Link></td>
                  <td className="font-mono text-[12.5px] text-ink-2">{i.domain}</td>
                  <td className="tabular-nums">{quota(i.quotas.facultyMembersCount, i.quotas.facultyMembersLimit)}</td>
                  <td className="tabular-nums">{quota(i.quotas.booksCreated, i.quotas.totalBooksAllowed)}</td>
                  <td className="tabular-nums">{quota(i.quotas.aiChecksUsed, i.quotas.aiChecksLimit)}</td>
                  <td><span className={`p-badge ${tone}`}>{label}</span></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      {res.totalPages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-[12.5px]" aria-label="Pages">
          {page > 1 && <Link className="p-btn slim" href={href(page - 1)}>Previous</Link>}
          <span className="tabular-nums text-ink-2">Page {page} of {res.totalPages}</span>
          {page < res.totalPages && <Link className="p-btn slim" href={href(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
