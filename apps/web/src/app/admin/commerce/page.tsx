import { defaultPaymentEngine } from '@waims/db';
import { Wallet } from 'lucide-react';

/* Panel: orders across Razorpay / PayPal / GoKwik with status. Refunds go through the audited API. */
export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = { completed: 'ok', paid: 'ok', success: 'ok', pending: 'warn', failed: 'danger', refunded: 'info', expired: '' };

export default function OrdersPage() {
  const orders = defaultPaymentEngine.listOrders();
  const money = (n: number, c: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(n);
  const count = (s: string[]) => orders.filter((o) => s.includes(String(o.status))).length;
  return (
    <>
      <div className="p-head"><div><h1>Orders & refunds</h1><p className="sub">Payments from every gateway, newest first.</p></div></div>
      <div className="p-bento">
        <div className="p-card solid"><p className="text-[12.5px] text-ink-2">Orders</p><p className="text-[24px] font-bold tabular-nums text-ink">{orders.length}</p></div>
        <div className="p-card solid"><p className="text-[12.5px] text-ink-2">Paid</p><p className="text-[24px] font-bold tabular-nums text-ink">{count(['completed', 'paid', 'success'])}</p></div>
        <div className="p-card solid"><p className="text-[12.5px] text-ink-2">Pending</p><p className="text-[24px] font-bold tabular-nums text-ink">{count(['pending'])}</p></div>
      </div>
      {orders.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Wallet size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No orders yet</p>
          <p className="text-[13px] text-ink-2">Orders appear here as readers and authors check out.</p>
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
