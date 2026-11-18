import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultEditorProfileStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { ArrowLeft } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { ProfileForm } from '../forms';

/* Editor profile: availability for the editor themself; capacity/languages for managers; tier for Super Admin. */
export const dynamic = 'force-dynamic';

const TONE: Record<string, [string, string]> = { available: ['ok', 'Available'], busy: ['warn', 'Busy'], on_leave: ['', 'On leave'] };

export default async function EditorProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const id = decodeURIComponent(userId);
  const access = await getPanelAccess();
  const me = { id: access.user.id, role: access.user.role as UserRole };
  const canRoles = can(me, 'admin.roles.manage');
  const canProfiles = can(me, 'editorial.profile.manage') || canRoles;
  const e = /^[A-Za-z0-9_.:@-]{1,120}$/.test(id) ? defaultEditorProfileStore.getEditor(id) : null;
  if (!e || (!canProfiles && e.userId !== me.id)) notFound();
  const [tone, label] = TONE[e.status] ?? ['', e.status];
  const clients = defaultEditorProfileStore.listDedicatedClients(e.userId);
  const pct = Math.min(100, Math.round((e.currentLoadPoints / Math.max(e.weeklyCapacityPoints, 1)) * 100));
  const decided = e.approvalsCount + e.changesRequestedCount;

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/editors" className="p-back" aria-label="Back to editors"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{e.displayName}</h1>
        <span className={`p-badge ${e.tier === 'senior' ? 'brand' : 'info'}`}>{e.tier === 'senior' ? 'Senior editor' : 'Junior editor'}</span>
        <span className={`p-badge ${tone}`}>{label}</span>
      </div>
      <div className="p-layout">
        <div className="main"><ProfileForm e={e} canProfiles={canProfiles} canRoles={canRoles} /></div>
        <aside className="aside">
          <section className="p-card glass grid gap-2">
            <div className="p-card-title"><h3>This week</h3></div>
            <div className="p-bar" role="progressbar" aria-label="Load" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
            <p className="text-[13px] tabular-nums text-ink">{e.currentLoadPoints} of {e.weeklyCapacityPoints} points</p>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Performance</h3></div>
            <dl className="grid gap-2 text-[13px]">
              <div className="flex justify-between"><dt className="text-ink-2">Average turnaround</dt><dd className="tabular-nums text-ink">{e.avgTurnaroundHours ? `${Math.round(e.avgTurnaroundHours)} h` : '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Approved</dt><dd className="tabular-nums text-ink">{e.approvalsCount}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Changes requested</dt><dd className="tabular-nums text-ink">{e.changesRequestedCount}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Approval rate</dt><dd className="tabular-nums text-ink">{decided ? `${Math.round((e.approvalsCount / decided) * 100)}%` : '—'}</dd></div>
            </dl>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Dedicated clients</h3></div>
            {clients.length === 0 ? <p className="text-[13px] text-ink-2">None.</p> : <ul className="grid gap-1 text-[13px]">{clients.map((c) => <li key={c.clientId} className="flex justify-between gap-2"><span className="text-ink">{c.clientName}</span><span className="text-ink-2">{c.primaryEditorId === e.userId ? 'Primary' : 'Backup'}</span></li>)}</ul>}
          </section>
        </aside>
      </div>
    </>
  );
}
