import Link from 'next/link';
import { defaultAuthorEarningsStore } from '@waims/db';
import { IndianRupee, Wallet } from 'lucide-react';
import { getStudioAccess } from '../../../components/studio/guard';

/* Author earnings: sales, royalties and payouts for the signed-in author only. */
export const dynamic = 'force-dynamic';

const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const PAYOUT: Record<string, string> = { paid: 'ok', pending: 'warn', processing: 'info', failed: 'danger' };

export default async function EarningsPage() {
  const { user } = await getStudioAccess();
  const e = defaultAuthorEarningsStore.getEarningsForAuthor(user.id);
  const kpis: [string, string, string?][] = [
    ['Royalties earned', inr(e.totalRoyaltiesInr)], ['Paid out', inr(e.paidOutInr)],
    ['Pending payout', inr(e.pendingPayoutInr), e.pendingPayoutInr > 0 ? 'warn' : undefined], ['Copies sold', String(e.salesCount)],
  ];

  return (
    <>
      <div className="p-head"><div><h1>Earnings</h1><p className="sub">Royalties from your books and the payouts sent to you.</p></div></div>
      <div className="p-bento">
        {kpis.map(([k, v, tone]) => (
          <div key={k} className="p-card solid p-lift"><p className="text-[12.5px] text-ink-2">{k}</p><p className="mt-1 flex items-center gap-2 text-[24px] font-bold tabular-nums text-ink">{v}{tone && <span className={`p-badge ${tone}`}>Due</span>}</p></div>
        ))}
      </div>

      {e.sales.length === 0 ? (
        <div className="p-card glass flex flex-col items-center gap-2 py-12 text-center">
          <Wallet size={26} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No sales yet</p>
          <p className="max-w-sm text-[13px] text-ink-2">When readers buy your published books, each sale and your royalty appear here.</p>
          <Link href="/studio/books" className="p-btn primary mt-1">Go to my books</Link>
        </div>
      ) : (
        <section className="p-card solid !p-0 overflow-x-auto">
          <div className="p-card-title px-4 pt-4"><h3>Sales</h3><span className="text-[12px] text-ink-2">{inr(e.grossSalesInr)} gross</span></div>
          <table className="p-table">
            <thead><tr><th>Date</th><th>Book</th><th className="text-right">Sale</th><th className="text-right">Rate</th><th className="text-right">Your royalty</th></tr></thead>
            <tbody>{e.sales.map((s) => (
              <tr key={s.id}><td className="whitespace-nowrap text-ink-2">{day(s.createdAt)}</td><td className="font-semibold text-ink">{s.bookTitle}</td>
                <td className="text-right tabular-nums">{inr(s.grossAmountInr)}</td><td className="text-right tabular-nums">{s.royaltyRatePercent}%</td><td className="text-right font-semibold tabular-nums text-ink">{inr(s.royaltyAmountInr)}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}

      {e.payouts.length > 0 && (
        <section className="p-card solid !p-0 overflow-x-auto">
          <div className="p-card-title px-4 pt-4"><h3><IndianRupee size={15} aria-hidden="true" />Payouts</h3></div>
          <table className="p-table">
            <thead><tr><th>Period</th><th>Requested</th><th>Paid</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
            <tbody>{e.payouts.map((p) => (
              <tr key={p.id}><td className="font-medium text-ink">{p.periodLabel}</td><td className="text-ink-2">{day(p.createdAt)}</td><td className="text-ink-2">{p.paidAt ? day(p.paidAt) : '—'}</td>
                <td className="text-right tabular-nums">{inr(p.amountInr)}</td><td><span className={`p-badge ${PAYOUT[p.status] ?? ''} capitalize`}>{p.status}</span></td></tr>
            ))}</tbody>
          </table>
        </section>
      )}
    </>
  );
}
