import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, CheckCircle2, CircleDashed, CircleDot, Clock, Lock, PlayCircle, ShieldCheck } from 'lucide-react';
import { can } from '@waims/types';
import { getPanelAccess } from '../../../../components/panel/guard';
import { loadRoadmap, type RmTicket } from '../../../../lib/roadmap';

/*
 * P0-T12 roadmap inside the admin panel (Super Admin only). Local mode: reads roadmap/data + progress records.
 * Read-only for now; sub-tasks are ticked with `node roadmap/tick.mjs` until GitHub sync (P0-T11) lands.
 */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Roadmap · WAIMS Admin' };

const LANE: Record<string, string> = { A: 'Lane A · Platform', B: 'Lane B · UI', C: 'Lane C · AI', R: 'Lane R · Review' };
const PRIORITY: Record<string, string> = { P0: 'danger', P1: 'warn', P2: 'brand' };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function StatusBadge({ t }: { t: RmTicket }) {
  if (t.status === 'done') return <span className="p-badge ok"><CheckCircle2 size={12} aria-hidden="true" />Done{t.qc ? ' · QC' : ''}</span>;
  if (t.status === 'progress') return <span className="p-badge info"><CircleDot size={12} aria-hidden="true" />In progress</span>;
  return t.ready ? <span className="p-badge"><PlayCircle size={12} aria-hidden="true" />Ready</span> : <span className="p-badge danger"><Lock size={12} aria-hidden="true" />Blocked</span>;
}

function TicketRow({ t, tab }: { t: RmTicket; tab: string }) {
  return (
    <li>
      <Link href={`/admin/dev/roadmap?tab=${tab}&t=${encodeURIComponent(t.id)}`} className="rm-row">
        <span className="font-mono text-[12px] text-ink-2">{t.id}</span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{t.title}</span>
        <span className={`p-badge ${PRIORITY[t.priority]}`}>{t.priority}</span>
        <StatusBadge t={t} />
        <span className="hidden w-24 sm:block" aria-hidden="true"><span className="p-bar sm"><i style={{ width: `${t.pct}%` }} /></span></span>
        <span className="w-10 text-right text-[12px] tabular-nums text-ink-2">{t.done}/{t.total}</span>
      </Link>
    </li>
  );
}

export default async function RoadmapPage({ searchParams }: { searchParams: Promise<{ tab?: string; t?: string; phase?: string }> }) {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  if (!can({ id: access.user.id, role: access.user.role }, 'admin.roles.manage')) notFound();

  const rm = await loadRoadmap();
  const sp = await searchParams;
  const tab = ['phases', 'lanes', 'order'].includes(sp.tab ?? '') ? sp.tab! : 'phases';
  if (!rm) {
    return (<><div className="p-head"><div><h1>Roadmap</h1></div></div><section className="p-card solid py-10 text-center text-[13px] text-ink-2">Roadmap data files were not found on this server.</section></>);
  }

  const all = rm.tickets;
  const done = all.reduce((s, t) => s + t.done, 0), total = all.reduce((s, t) => s + t.total, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const hours = all.reduce((s, t) => s + t.estimateHours, 0), hoursDone = Math.round(all.reduce((s, t) => s + (t.estimateHours * t.done) / t.total, 0));
  const stats = [
    { k: 'Tickets', v: all.length },
    { k: 'Pending', v: all.filter((t) => t.status === 'pending').length },
    { k: 'In progress', v: all.filter((t) => t.status === 'progress').length },
    { k: 'Done', v: all.filter((t) => t.status === 'done').length },
    { k: 'QC verified', v: all.filter((t) => t.qc).length },
    { k: 'Ready', v: all.filter((t) => t.ready).length },
    { k: 'Blocked', v: all.filter((t) => t.status !== 'done' && !t.ready).length },
    { k: 'Hours', v: `${hoursDone}/${hours}` },
  ];
  const detail = sp.t ? all.find((t) => t.id === sp.t) : undefined;
  const byId = new Map(all.map((t) => [t.id, t]));

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Roadmap</h1>
          <p className="sub">Live from the roadmap files and the team’s progress records{rm.progressAt ? ` · last update ${fmtDate(rm.progressAt)}` : ''}{rm.meta.version ? ` · v${rm.meta.version}` : ''}.</p>
        </div>
      </div>

      <section className="p-card solid mb-4 grid gap-2" aria-label="Overall progress">
        <div className="flex items-baseline justify-between"><b className="text-[14px]">Overall</b><span className="text-[13px] tabular-nums text-ink-2">{done} of {total} sub-tasks · <b className="text-ink">{pct}%</b></span></div>
        <div className="p-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Overall progress"><i style={{ width: `${pct}%` }} /></div>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8" aria-label="Summary">
        {stats.map((s) => (
          <div key={s.k} className="p-card solid grid gap-0.5"><span className="text-[12px] text-ink-2">{s.k}</span><b className="text-[20px] tabular-nums">{s.v}</b></div>
        ))}
      </section>

      {detail ? (
        <article className="p-card solid grid gap-4" aria-labelledby="rm-detail-title">
          <Link href={`/admin/dev/roadmap?tab=${tab}`} className="p-link inline-flex w-fit items-center gap-1 text-[13px]"><ArrowLeft size={14} aria-hidden="true" />Back to {tab}</Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-ink-2">{detail.id}</span>
            <span className={`p-badge ${PRIORITY[detail.priority]}`}>{detail.priority}</span>
            <StatusBadge t={detail} />
            <span className="p-badge">{LANE[detail.lane] ?? detail.lane}</span>
            <span className="p-badge"><Clock size={12} aria-hidden="true" />~{detail.estimateHours} h</span>
            {detail.assignee && <span className="p-badge">Planned: {detail.assignee}</span>}
          </div>
          <h2 id="rm-detail-title" className="text-[20px] font-semibold">{detail.title}</h2>
          {detail.goal && <p className="m-0 text-[14px] leading-relaxed text-ink-2">{detail.goal}</p>}
          <div className="grid gap-2"><div className="flex justify-between text-[13px]"><b>Progress</b><span className="tabular-nums text-ink-2">{detail.done}/{detail.total} · {detail.pct}%</span></div><div className="p-bar"><i style={{ width: `${detail.pct}%` }} /></div></div>

          <section aria-labelledby="rm-subs"><h3 id="rm-subs" className="mb-2 text-[14px] font-semibold">Sub-tasks</h3>
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {detail.subs.map((s) => (
                <li key={s.id} className="flex items-start gap-2 text-[13.5px]">
                  {s.done ? <CheckCircle2 size={16} className="mt-0.5 flex-none text-[var(--st-done)]" aria-label="Done" /> : <CircleDashed size={16} className="mt-0.5 flex-none text-ink-2" aria-label="Not done" />}
                  <span className="flex-1">{s.title}</span>
                  {s.done && <span className="text-[12px] text-ink-2">{s.done.by} · {fmtDate(s.done.at)}</span>}
                </li>
              ))}
            </ul>
            {detail.qc && <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[var(--st-done)]"><ShieldCheck size={14} aria-hidden="true" />QC verified by {detail.qc.by} on {fmtDate(detail.qc.at)}</p>}
          </section>

          {detail.dependsOn.length > 0 && (
            <section aria-labelledby="rm-deps"><h3 id="rm-deps" className="mb-2 text-[14px] font-semibold">Depends on</h3>
              <div className="flex flex-wrap gap-2">{detail.dependsOn.map((d) => { const dt = byId.get(d); return <Link key={d} href={`/admin/dev/roadmap?tab=${tab}&t=${encodeURIComponent(d)}`} className={`p-badge ${dt?.status === 'done' ? 'ok' : 'danger'}`}>{d}{dt ? ` · ${dt.status === 'done' ? 'done' : 'not done'}` : ''}</Link>; })}</div>
            </section>
          )}

          {([['Scope', detail.scope], ['Steps', detail.steps], ['Acceptance', detail.acceptance], ['Testing', detail.testing], ['Security', detail.security]] as const).map(([h, list]) => list.length > 0 && (
            <section key={h}><h3 className="mb-1.5 text-[14px] font-semibold">{h}</h3><ul className="m-0 grid gap-1 pl-5 text-[13.5px] leading-relaxed">{list.map((x) => <li key={x}>{x}</li>)}</ul></section>
          ))}
          {detail.branch && <p className="m-0 text-[12.5px] text-ink-2">Branch: <code>{detail.branch}</code></p>}
        </article>
      ) : (
        <>
          <nav className="p-tabs mb-3" aria-label="Roadmap views">
            {[['phases', 'Phases'], ['lanes', 'Lanes'], ['order', 'Single-agent order']].map(([k, l]) => (
              <Link key={k} href={`/admin/dev/roadmap?tab=${k}`} className={`p-tab${tab === k ? ' on' : ''}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>
            ))}
          </nav>

          {tab === 'phases' && (
            <div className="grid gap-3">
              {rm.phases.map((p) => (
                <details key={p.id} className="p-card solid rm-phase" open={sp.phase === p.id}>
                  <summary className="grid cursor-pointer gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-[14.5px]">{p.name}</b><span className="text-[12.5px] tabular-nums text-ink-2">{p.tickets.filter((t) => t.status === 'done').length}/{p.tickets.length} tickets · {p.pct}% · {p.hoursDone}/{p.hours} h</span></div>
                    <div className="p-bar sm" aria-hidden="true"><i style={{ width: `${p.pct}%` }} /></div>
                  </summary>
                  {p.goal && <p className="mb-2 mt-3 text-[13px] text-ink-2">{p.goal}</p>}
                  <ul className="m-0 grid list-none gap-0.5 p-0">{p.tickets.map((t) => <TicketRow key={t.id} t={t} tab="phases" />)}</ul>
                </details>
              ))}
            </div>
          )}

          {tab === 'lanes' && (
            <div className="grid gap-4 lg:grid-cols-2">
              {['A', 'B', 'C', 'R'].map((lane) => {
                const lt = all.filter((t) => t.lane === lane && t.status !== 'done');
                const ready = lt.filter((t) => t.ready), blocked = lt.filter((t) => !t.ready);
                const ldone = all.filter((t) => t.lane === lane && t.status === 'done').length, ltotal = all.filter((t) => t.lane === lane).length;
                return (
                  <section key={lane} className="p-card solid" aria-labelledby={`lane-${lane}`}>
                    <div className="p-card-title"><h3 id={`lane-${lane}`}>{LANE[lane]}</h3><span className="text-[12px] tabular-nums text-ink-2">{ldone}/{ltotal} done</span></div>
                    <h4 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-2">Ready · {ready.length}</h4>
                    <ul className="m-0 grid list-none gap-0.5 p-0">{ready.map((t) => <TicketRow key={t.id} t={t} tab="lanes" />)}</ul>
                    <h4 className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-2">Blocked · {blocked.length}</h4>
                    <ul className="m-0 grid list-none gap-0.5 p-0">{blocked.map((t) => (
                      <li key={t.id}><Link href={`/admin/dev/roadmap?tab=lanes&t=${encodeURIComponent(t.id)}`} className="rm-row"><span className="font-mono text-[12px] text-ink-2">{t.id}</span><span className="min-w-0 flex-1 truncate text-[13.5px]">{t.title}</span><span className="truncate text-[12px] text-ink-2">waits on {t.blockedBy.join(', ')}</span></Link></li>
                    ))}</ul>
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'order' && (
            <section className="p-card solid">
              <p className="mb-3 text-[13px] text-ink-2">One agent doing everything: open tickets in phase order, dependencies first. Ready ones can start now.</p>
              <ol className="m-0 grid list-none gap-0.5 p-0">{all.filter((t) => t.status !== 'done').map((t) => <TicketRow key={t.id} t={t} tab="order" />)}</ol>
            </section>
          )}
        </>
      )}
    </>
  );
}
