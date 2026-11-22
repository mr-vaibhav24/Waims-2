import Link from 'next/link';
import { defaultBlankBookStore, ensureFullDemoSeeded } from '@waims/db';
import { Book } from 'lucide-react';

/* Panel: all blank books with fill level, acceptance and status (P1-T12 data). */
export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = { open: 'ok', filling: 'info', full: 'warn', closed: '', launched: 'brand', draft: '' };

export default async function BooksPage() {
  await ensureFullDemoSeeded();
  const books = defaultBlankBookStore.listBooks();
  return (
    <>
      <div className="p-head"><div><h1>Books</h1><p className="sub">Thematic blank books open for chapters, with capacity and acceptance.</p></div></div>
      {books.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Book size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No books yet</p>
          <p className="text-[13px] text-ink-2">Blank books created by admins appear here.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Title</th><th>Stream</th><th>Capacity</th><th>Submissions</th><th>Min Qrate</th><th>Status</th></tr></thead>
            <tbody>{books.map((b) => (
              <tr key={b.id}>
                <td className="max-w-[300px]"><Link href={`/admin/books/${b.id}`} className="block truncate font-semibold text-ink hover:text-accent">{b.title}</Link><span className="block truncate text-[12px] text-ink-2">{b.theme}</span></td>
                <td className="capitalize">{String(b.stream).replace(/_/g, ' ')}</td>
                <td className="min-w-[150px]">
                  <div className="p-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.percentFull)} aria-label={`${b.title} capacity used`}><span style={{ width: `${b.percentFull}%` }} /></div>
                  <span className="text-[12px] tabular-nums text-ink-2">{b.usedPages}/{b.capacityPages} pages</span>
                </td>
                <td className="tabular-nums">{b.totalSubmissionsAccepted}/{b.totalSubmissionsReceived} <span className="text-ink-2">accepted</span></td>
                <td className="tabular-nums">{b.minQrateScore}</td>
                <td><span className={`p-badge ${TONE[b.status] ?? ''} capitalize`}>{b.status}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
