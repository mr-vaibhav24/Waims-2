import Link from 'next/link';
import { defaultAuditStore } from '@waims/db';
import { ScrollText } from 'lucide-react';

/* Panel: audit log (P1-T04). Read-only, newest first, filter by action. Metadata shows keys only (no values). */
export const dynamic = 'force-dynamic';

const AREA: Record<string, string> = {
  role_change: 'Access', api_key_created: 'Access', api_key_revoked: 'Access', api_key_rotated: 'Access',
  payment_completed: 'Payments', payment_refunded: 'Payments',
  editorial_decision: 'Editorial', qrate_override: 'Editorial', chapter_admin_edit: 'Editorial',
};

function metaKeys(json: string | null): string {
  if (!json) return '';
  try { return Object.keys(JSON.parse(json) as object).join(', '); } catch { return ''; }
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  const { action, page } = await searchParams;
  const all = defaultAuditStore.query().slice().reverse();
  const actions = [...new Set(all.map((l) => String(l.action)))].sort();
  const active = action && actions.includes(action) ? action : undefined;
  const rows = active ? all.filter((l) => l.action === active) : all;
  const per = 50;
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const p = Math.min(pages, Math.max(1, Number(page) || 1));
  const view = rows.slice((p - 1) * per, p * per);
  const href = (o: { action?: string; page?: number }) => {
    const sp = new URLSearchParams();
    if (o.action) sp.set('action', o.action);
    if (o.page && o.page > 1) sp.set('page', String(o.page));
    const s = sp.toString();
    return s ? `/admin/audit?${s}` : '/admin/audit';
  };

  return (
    <>
      <div className="p-head"><div><h1>Audit log</h1><p className="sub">Every sensitive action: who, what and when. Records cannot be edited.</p></div></div>
      {actions.length > 0 && (
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter by action">
          <Link href="/admin/audit" className={`p-badge ${!active ? 'brand' : ''} hover:opacity-80`} aria-current={!active ? 'page' : undefined}>All · {all.length}</Link>
          {actions.map((a) => <Link key={a} href={href({ action: a })} aria-current={active === a ? 'page' : undefined} className={`p-badge ${active === a ? 'brand' : ''} capitalize hover:opacity-80`}>{a.replace(/_/g, ' ')}</Link>)}
        </nav>
      )}
      {view.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <ScrollText size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No audit events yet</p>
          <p className="text-[13px] text-ink-2">Role changes, payments, decisions and key changes are recorded here.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>When</th><th>Action</th><th>Area</th><th>Entity</th><th>Actor</th><th>Details</th></tr></thead>
            <tbody>{view.map((l) => {
              const keys = metaKeys(l.metadataJson);
              return (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-ink-2">{l.createdAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                  <td className="font-medium capitalize text-ink">{String(l.action).replace(/_/g, ' ')}</td>
                  <td><span className="p-badge">{AREA[l.action] ?? 'Other'}</span></td>
                  <td className="text-[12.5px]"><span className="text-ink-2">{l.entityType}</span> <span className="font-mono">{l.entityId.slice(0, 12)}</span></td>
                  <td className="font-mono text-[12.5px]">{l.actorId ? l.actorId.slice(0, 12) : 'system'}</td>
                  <td className="max-w-[220px] truncate text-[12px] text-ink-2" title={keys}>{keys || '—'}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-[12.5px]" aria-label="Pages">
          {p > 1 && <Link className="p-btn slim" href={href({ action: active, page: p - 1 })}>Previous</Link>}
          <span className="tabular-nums text-ink-2">Page {p} of {pages}</span>
          {p < pages && <Link className="p-btn slim" href={href({ action: active, page: p + 1 })}>Next</Link>}
        </nav>
      )}
    </>
  );
}
