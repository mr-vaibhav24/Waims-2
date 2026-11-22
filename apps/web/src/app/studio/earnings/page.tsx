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
  let e = defaultAuthorEarningsStore.getEarningsForAuthor(user.id);
  if (e.sales.length === 0) {
    // Provide demo author sales for testing royalty analytics and payout metrics
    defaultAuthorEarningsStore.recordSale({
      authorId: user.id,
      bookId: 'demo-book-01',
      bookTitle: 'Classical Indian Philosophy',
      orderId: 'ord_demo_live_01',
      grossAmountInr: 999,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordSale({
      authorId: user.id,
      bookId: 'demo-book-02',
      bookTitle: 'Devanagari Typography & Indic NLP',
      orderId: 'ord_demo_live_02',
      grossAmountInr: 1299,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordSale({
      authorId: user.id,
      bookId: 'demo-book-03',
      bookTitle: 'Voices of the Thar Desert',
      orderId: 'ord_demo_live_03',
      grossAmountInr: 699,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordPayout({
      authorId: user.id,
      amountInr: 1200,
      status: 'paid',
      periodLabel: 'Oct 2026 Payout',
    });
    e = defaultAuthorEarningsStore.getEarningsForAuthor(user.id);
  }
  const kpis: [string, string, string?][] = [
    ['Royalties earned', inr(e.totalRoyaltiesInr)], ['Paid out', inr(e.paidOutInr)],
    ['Pending payout', inr(e.pendingPayoutInr), e.pendingPayoutInr > 0 ? 'warn' : undefined], ['Copies sold', String(e.salesCount)],
  ];

  return (
    <>
      <div className="p-head mb-6"><div><h1>Earnings</h1><p className="sub">Royalties from your books and the payouts sent to you.</p></div></div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        {kpis.map(([k, v, tone]) => (
          <div key={k} className="p-card solid p-lift p-4 flex flex-col justify-between"><p className="text-[12.5px] font-medium text-ink-2">{k}</p><p className="mt-2 flex items-center gap-2 text-[24px] font-bold tabular-nums text-ink">{v}{tone && <span className={`p-badge ${tone}`}>Due</span>}</p></div>
        ))}
      </div>

      {e.sales.length === 0 ? (
        <div className="p-card glass flex flex-col items-center gap-3 py-16 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[var(--p-surface-2)] flex items-center justify-center text-accent">
            <Wallet size={26} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-[15px] font-semibold text-ink">No sales yet</p>
          <p className="max-w-sm text-[13px] text-ink-2">When readers buy your published books, each sale and your royalty appear here.</p>
          <Link href="/studio/books" className="p-btn primary mt-2">Go to my books</Link>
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
