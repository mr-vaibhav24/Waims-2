import { defaultPaymentEngine } from '@waims/db';
import { Wallet } from 'lucide-react';

/* Panel: orders across Razorpay / PayPal / GoKwik with status. Refunds go through the audited API. */
export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = { completed: 'ok', paid: 'ok', success: 'ok', pending: 'warn', failed: 'danger', refunded: 'info', expired: '' };

export default function OrdersPage() {
  let orders = defaultPaymentEngine.listOrders();
  if (orders.length === 0) {
    // Seed initial demo orders so administrators can test commerce, filtering, and refunds
    defaultPaymentEngine.seedOrder({
      orderId: 'pay_live_001_rzp',
      userId: 'usr_reader_ananya',
      amount: 999,
      currency: 'INR',
      status: 'paid',
      provider: 'razorpay',
      transactionId: 'txn_rzp_9921a8f',
      createdAt: new Date(Date.now() - 3600000 * 4),
      updatedAt: new Date(Date.now() - 3600000 * 4),
    });
    defaultPaymentEngine.seedOrder({
      orderId: 'pay_live_002_ppl',
      userId: 'usr_reader_marcus',
      amount: 1499,
      currency: 'INR',
      status: 'paid',
      provider: 'paypal',
      transactionId: 'txn_pp_772183c',
      createdAt: new Date(Date.now() - 3600000 * 18),
      updatedAt: new Date(Date.now() - 3600000 * 18),
    });
    defaultPaymentEngine.seedOrder({
      orderId: 'pay_live_003_rzp',
      userId: 'usr_reader_rohan',
      amount: 699,
      currency: 'INR',
      status: 'paid',
      provider: 'razorpay',
      transactionId: 'txn_rzp_448291e',
      createdAt: new Date(Date.now() - 3600000 * 28),
      updatedAt: new Date(Date.now() - 3600000 * 28),
    });
    defaultPaymentEngine.seedOrder({
      orderId: 'pay_live_004_gkw',
      userId: 'usr_reader_priya',
      amount: 1299,
      currency: 'INR',
      status: 'pending',
      provider: 'gokwik',
      createdAt: new Date(Date.now() - 3600000 * 2),
      updatedAt: new Date(Date.now() - 3600000 * 2),
    });
    orders = defaultPaymentEngine.listOrders();
  }
  const money = (n: number, c: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(n);
  const count = (s: string[]) => orders.filter((o) => s.includes(String(o.status))).length;
  return (
    <>
      <div className="p-head mb-6"><div><h1>Orders & refunds</h1><p className="sub">Payments from every gateway, newest first.</p></div></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-8">
        <div className="p-card solid p-4 flex flex-col justify-between"><p className="text-[12.5px] font-medium text-ink-2">Orders</p><p className="mt-2 text-[26px] font-bold tabular-nums text-ink">{orders.length}</p></div>
        <div className="p-card solid p-4 flex flex-col justify-between"><p className="text-[12.5px] font-medium text-ink-2">Paid</p><p className="mt-2 text-[26px] font-bold tabular-nums text-ink">{count(['completed', 'paid', 'success'])}</p></div>
        <div className="p-card solid p-4 flex flex-col justify-between"><p className="text-[12.5px] font-medium text-ink-2">Pending</p><p className="mt-2 text-[26px] font-bold tabular-nums text-ink">{count(['pending'])}</p></div>
      </div>
      {orders.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-3 py-16 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[var(--p-surface-2)] flex items-center justify-center text-ink-2">
            <Wallet size={26} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-[15px] font-semibold text-ink">No orders yet</p>
          <p className="max-w-sm text-[13px] text-ink-2">Orders appear here as readers and authors check out.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Order</th><th>Date</th><th>Gateway</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.orderId}>
                <td className="font-mono text-[12.5px] text-ink">{o.orderId}</td>
                <td className="text-ink-2">{o.createdAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                <td className="capitalize">{o.provider}</td>
                <td className="text-right tabular-nums">{money(o.amount, o.currency)}</td>
                <td><span className={`p-badge ${TONE[String(o.status)] ?? ''} capitalize`}>{String(o.status)}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
