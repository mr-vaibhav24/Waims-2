import Link from 'next/link';
import { defaultAuthEngine, defaultEditorProfileStore, defaultInstitutionEngine } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { Building2, UsersRound } from 'lucide-react';
import { getPanelAccess } from '../../../components/panel/guard';
import { AddEditorForm, ClientForm, RemoveClient } from './forms';

/*
 * Editor team (P2-T22b): junior / senior editors with capacity, live load and availability, plus
 * dedicated editors for institutions and enterprise clients. Real data from the editor profile store.
 */
export const dynamic = 'force-dynamic';

const STATUS_TONE: Record<string, [string, string]> = { available: ['ok', 'Available'], busy: ['warn', 'Busy'], on_leave: ['', 'On leave'] };

export default async function EditorsPage() {
  const access = await getPanelAccess();
  const me = { id: access.user.id, role: access.user.role as UserRole };
  const canRoles = can(me, 'admin.roles.manage');
  const canProfiles = can(me, 'editorial.profile.manage') || canRoles;
  const editors = defaultEditorProfileStore.listEditors();
  const clients = defaultEditorProfileStore.listDedicatedClients();
  const nameOf = (id: string | null) => editors.find((e) => e.userId === id)?.displayName ?? '—';
  const people = defaultAuthEngine.listUsers({ page: 1, pageSize: 1000 }).items
    .filter((u) => !editors.some((e) => e.userId === u.id)).map((u) => ({ value: u.id, label: `${u.name} · ${u.email}` }));
  const institutions = defaultInstitutionEngine.listInstitutions({ page: 1, pageSize: 500 }).items.map((i) => ({ value: i.id, label: i.name }));
  const seniors = editors.filter((e) => e.tier === 'senior').length;

  return (
    <>
      <div className="p-head">
        <div><h1>Editors</h1><p className="sub">{editors.length} editors · {seniors} senior · work is assigned automatically by tier, language and load.</p></div>
        {canRoles && <AddEditorForm people={people} />}
      </div>

      {editors.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <UsersRound size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No editors yet</p>
          <p className="text-[13px] text-ink-2">Add junior and senior editors so review requests can be assigned automatically.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Editor</th><th>Tier</th><th>Languages</th><th>Load this week</th><th>Avg turnaround</th><th>Status</th></tr></thead>
            <tbody>{editors.map((e) => {
              const pct = Math.min(100, Math.round((e.currentLoadPoints / Math.max(e.weeklyCapacityPoints, 1)) * 100));
              const [tone, label] = STATUS_TONE[e.status] ?? ['', e.status];
              return (
                <tr key={e.userId}>
                  <td><Link href={`/admin/editors/${encodeURIComponent(e.userId)}`} className="font-semibold text-ink hover:text-accent">{e.displayName}</Link><span className="block text-[12px] text-ink-2">{e.email}</span></td>
                  <td><span className={`p-badge ${e.tier === 'senior' ? 'brand' : 'info'}`}>{e.tier === 'senior' ? 'Senior' : 'Junior'}</span></td>
                  <td className="text-[12.5px] uppercase text-ink-2">{e.languages.join(' · ')}</td>
                  <td className="min-w-[160px]">
                    <div className={`p-bar ${pct >= 90 ? '[&>span]:!bg-[var(--p-warn,#B45309)]' : ''}`} role="progressbar" aria-label={`${e.displayName} load`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
                    <span className="text-[12px] tabular-nums text-ink-2">{e.currentLoadPoints} / {e.weeklyCapacityPoints} points</span>
                  </td>
                  <td className="tabular-nums text-ink-2">{e.avgTurnaroundHours ? `${Math.round(e.avgTurnaroundHours)} h` : '—'}</td>
                  <td><span className={`p-badge ${tone}`}>{label}</span>{e.status === 'on_leave' && e.leaveUntil && <span className="block text-[11.5px] text-ink-2">until {new Date(e.leaveUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      <section className="p-card solid grid gap-4" aria-labelledby="clients-h">
        <div className="p-card-title"><h3 id="clients-h"><Building2 size={16} aria-hidden="true" />Dedicated editors (point of contact)</h3><span className="text-[12px] text-ink-2">{clients.length}</span></div>
        <p className="-mt-2 text-[13px] text-ink-2">Work from these clients always goes to their primary editor first, then the backup, then the team.</p>
        {clients.length > 0 && (
          <ul className="grid gap-2">
            {clients.map((c) => (
              <li key={c.clientId} className="flex flex-wrap items-center gap-3 rounded-[10px] border border-[var(--p-border)] px-3 py-2">
                <b className="text-[13.5px] text-ink">{c.clientName}</b><span className="p-badge capitalize">{c.clientType}</span>
                <span className="text-[13px] text-ink-2">Primary: <b className="text-ink">{nameOf(c.primaryEditorId)}</b>{c.backupEditorId && <> · Backup: <b className="text-ink">{nameOf(c.backupEditorId)}</b></>}</span>
                {canProfiles && <span className="ml-auto"><RemoveClient clientId={c.clientId} name={c.clientName} /></span>}
              </li>
            ))}
          </ul>
        )}
        {canProfiles && editors.length > 0 && <><div className="p-card-sep" /><ClientForm editors={editors.map((e) => ({ value: e.userId, label: `${e.displayName} (${e.tier})` }))} institutions={institutions} /></>}
      </section>
    </>
  );
}
