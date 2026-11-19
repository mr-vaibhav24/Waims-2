'use client';

import * as React from 'react';
import { AlertTriangle, BadgeCheck, CheckCircle2, ChevronDown, CreditCard, FileSignature, Loader2, Lock, PartyPopper, Sparkles } from 'lucide-react';
import { acceptAgreementAction, completePublishAction, loadPublishAction, simulatePaymentAction, startPaymentAction, type PublishView } from '../../app/studio/submissions/[id]/publish-actions';

/*
 * P2-T29b Publish step. One calm 3-step card after editorial approval:
 * 1 Choose a plan · 2 Accept the agreement · 3 Pay & publish. Locked until approval.
 * Every gate is re-checked on the server; this screen only guides the author.
 */
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function PublishStep({ submissionId, initial }: { submissionId: string; initial: PublishView | null }) {
  const [v, setV] = React.useState(initial);
  const [plan, setPlan] = React.useState<string | null>(initial?.plans.find((p) => p.badge)?.id ?? initial?.plans[0]?.id ?? null);
  const [read, setRead] = React.useState(false);
  const [agree, setAgree] = React.useState(false);
  const [full, setFull] = React.useState(false);
  const [order, setOrder] = React.useState<{ orderId: string; checkoutUrl: string; totalInr: number } | null>(null);
  const [busy, setBusy] = React.useState('');
  const [err, setErr] = React.useState('');
  const reload = async () => setV(await loadPublishAction(submissionId));

  if (!v) return null;
  if (!v.approved) return (
    <section className="p-card glass flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--p-surface-2)] text-ink-2"><Lock size={18} aria-hidden="true" /></span>
      <div><h2 className="text-[15px] font-semibold text-ink">Publishing unlocks after approval</h2><p className="text-[13px] text-ink-2">When an editor approves your work, you’ll choose a plan, accept the agreement and publish here. You never pay before approval.</p></div>
    </section>
  );

  // Published
  if (v.order && v.order.status === 'published') return (
    <section className="p-card glass grid justify-items-center gap-2 py-10 text-center">
      <span className="p-grad-ok grid h-14 w-14 place-items-center rounded-full"><PartyPopper size={24} aria-hidden="true" /></span>
      <h2 className="text-[19px] font-semibold text-ink">“{v.title}” is published</h2>
      <p className="text-[13.5px] text-ink-2">{v.order.planName} · paid {inr(v.order.totalAmountInr)} · ISBN {v.order.isbn ?? (v.order.isbnStatus === 'requested' ? 'requested' : v.order.isbnStatus)}</p>
      {v.bookUrl && <div className="mt-1 flex flex-wrap justify-center gap-2"><a href={v.bookUrl} className="p-btn primary">View your book</a><a href="/studio/certificates" className="p-btn">Certificate</a></div>}
    </section>
  );

  const step = !v.acceptance ? 2 : 3;
  const chosen = v.plans.find((p) => p.id === plan);
  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string }>) => { setBusy(key); setErr(''); const r = await fn(); setBusy(''); if (!r.ok) setErr(r.error ?? 'Something went wrong.'); return r.ok; };

  return (
    <section className="p-card glass grid gap-5" aria-label="Publish your book">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent"><Sparkles size={17} aria-hidden="true" /></span>
        <div><h2 className="text-[16px] font-semibold text-ink">Approved. Publish your book</h2><p className="text-[12.5px] text-ink-2">Three short steps. Copyright stays with you.</p></div>
        <ol className="ml-auto flex items-center gap-1.5 text-[12px]" aria-label="Steps">
          {['Plan', 'Agreement', 'Pay & publish'].map((l, i) => (
            <li key={l} className="flex items-center gap-1.5">
              <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold ${i + 1 < step ? 'p-grad-ok' : i + 1 === step ? 'bg-accent text-white' : 'bg-[var(--p-surface-2)] text-ink-2'}`}>{i + 1 < step ? <CheckCircle2 size={13} aria-hidden="true" /> : i + 1}</span>
              <span className={i + 1 === step ? 'font-semibold text-ink' : 'text-ink-2'}>{l}</span>
              {i < 2 && <span aria-hidden="true" className={`h-[2px] w-5 rounded ${i + 1 < step ? 'p-line-ok' : 'p-line-todo'}`} />}
            </li>
          ))}
        </ol>
      </div>

      {/* 1 · Plans */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Publishing plan">
        {v.plans.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={plan === p.id} onClick={() => setPlan(p.id)}
            className={`p-lift relative grid content-start gap-1.5 rounded-[14px] border p-4 text-left transition-all ${plan === p.id ? 'border-accent bg-accent-soft/40 ring-2 ring-accent/40' : 'border-[var(--p-border)] bg-[var(--p-surface)] hover:border-accent/50'}`}>
            {p.badge && <span className="absolute right-3 top-3 p-badge ok !h-5 !text-[10.5px]">{p.badge}</span>}
            <b className="text-[14.5px] text-ink">{p.name}</b>
            <span className="text-[22px] font-bold tabular-nums text-ink">{inr(p.priceInr)}<span className="ml-1 text-[12px] font-normal text-ink-2">+ {inr(p.gstInr)} GST</span></span>
            <span className="text-[12.5px] text-ink-2">{p.description}</span>
            <ul className="mt-1 grid gap-1 text-[12.5px] text-ink">{p.features.map((f) => <li key={f} className="flex gap-1.5"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />{f}</li>)}</ul>
          </button>
        ))}
      </div>

      {/* 2 · Agreement */}
      <div className={`grid gap-3 rounded-[14px] border p-4 ${v.acceptance ? 'border-[var(--p-border)] bg-[var(--p-surface-2)]' : 'border-accent/40 bg-[var(--p-surface)]'}`}>
        <div className="flex items-center gap-2"><FileSignature size={16} className="text-accent" aria-hidden="true" /><b className="text-[14px] text-ink">{v.agreement.title}</b><span className="text-[12px] text-ink-2">v{v.agreement.version}</span>
          {v.agreement.isNotForProduction && <span className="ml-auto p-badge warn !h-5 !text-[10.5px]"><AlertTriangle size={11} aria-hidden="true" />Draft, awaiting legal review</span>}</div>
        <ul className="grid gap-1.5 text-[13px] text-ink">{v.agreement.plainSummary.map((s) => <li key={s} className="flex gap-2"><BadgeCheck size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{s}</li>)}</ul>
        <button type="button" aria-expanded={full} onClick={() => { setFull(!full); setRead(true); }} className="flex w-fit items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">{full ? 'Hide' : 'Read'} the full agreement<ChevronDown size={14} className={`transition-transform ${full ? 'rotate-180' : ''}`} aria-hidden="true" /></button>
        {full && <div className="max-h-[320px] overflow-y-auto whitespace-pre-line rounded-[10px] bg-[#FFFDF8] p-4 font-read text-[13.5px] leading-relaxed text-[#1C1C1C]" tabIndex={0} onScroll={() => setRead(true)}>{v.agreement.bodyMarkdown.replace(/[*#>`]/g, '')}</div>}
        {v.acceptance ? (
          <p className="flex items-center gap-1.5 text-[12.5px] text-ok"><CheckCircle2 size={14} aria-hidden="true" />Accepted on {new Date(v.acceptance.acceptedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
        ) : (
          <>
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-ink">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--p-accent)]" checked={agree} disabled={!read} onChange={(e) => setAgree(e.target.checked)} />
              <span>I have read and accept the publishing agreement v{v.agreement.version}.{!read && <span className="block text-[12px] text-ink-2">Open the full agreement first.</span>}</span>
            </label>
            <button type="button" className="p-btn primary w-fit" disabled={!agree || !!busy} onClick={async () => { if (await run('accept', () => acceptAgreementAction(submissionId, v.agreement.version))) await reload(); }}>
              {busy === 'accept' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <FileSignature size={15} aria-hidden="true" />}Accept agreement
            </button>
          </>
        )}
      </div>

      {/* 3 · Pay & publish */}
      <div className={`grid gap-3 rounded-[14px] border p-4 ${v.acceptance ? 'border-accent/40' : 'border-[var(--p-border)] opacity-60'}`} aria-disabled={!v.acceptance}>
        <div className="flex flex-wrap items-center gap-2">
          <CreditCard size={16} className="text-accent" aria-hidden="true" /><b className="text-[14px] text-ink">Pay & publish</b>
          {chosen && <span className="ml-auto text-[13px] text-ink-2">{chosen.name} · <b className="text-ink">{inr(chosen.totalInr)}</b> incl. GST</span>}
        </div>
        {!order ? (
          <button type="button" className="p-btn primary w-fit" disabled={!v.acceptance || !chosen || !!busy}
            onClick={async () => { setBusy('pay'); setErr(''); const r = await startPaymentAction(submissionId, plan!); setBusy(''); if (r.ok) setOrder(r); else setErr(r.error); }}>
            {busy === 'pay' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CreditCard size={15} aria-hidden="true" />}Pay {chosen ? inr(chosen.totalInr) : ''}
          </button>
        ) : (
          <div className="grid gap-2">
            <p className="text-[13px] text-ink-2">Order <span className="font-mono text-[12px]">{order.orderId.slice(0, 18)}…</span> created. Complete payment, then publish. We publish only after the payment provider confirms.</p>
            <div className="flex flex-wrap gap-2">
              {v.devPayments && <button type="button" className="p-btn" disabled={!!busy} onClick={() => run('sim', () => simulatePaymentAction(order.orderId))}>{busy === 'sim' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}Simulate payment (dev only)</button>}
              <button type="button" className="p-btn primary" disabled={!!busy} onClick={async () => { if (await run('pub', () => completePublishAction(submissionId, plan!, order.orderId))) await reload(); }}>
                {busy === 'pub' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}I’ve paid. Publish now
              </button>
            </div>
            {v.devPayments && <p className="text-[11.5px] text-ink-2">Dev: no live payment provider is connected yet; “Simulate payment” sends a signed provider confirmation through the real verification path.</p>}
          </div>
        )}
        <p className="text-[11.5px] text-ink-2">Payment buys a publishing package only. It never affects editorial decisions or Qrate scores.</p>
      </div>
      {err && <p role="alert" className="flex items-center gap-1.5 text-[13px] text-[#B91C1C]"><AlertTriangle size={14} aria-hidden="true" />{err}</p>}
    </section>
  );
}
