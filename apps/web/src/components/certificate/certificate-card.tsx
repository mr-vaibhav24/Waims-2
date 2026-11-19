import { BadgeCheck, ShieldX } from 'lucide-react';

/*
 * Acceptance certificate, drawn in HTML (crisp at any size, prints well). Used by the studio and the
 * public verify page. States the editorial acceptance only; never claims peer review unless it was.
 */
export interface CertificateView {
  registrationNumber: string;
  title: string;
  workType: string;
  authorNames: string[];
  approvingRole: string;
  peerReviewed: boolean;
  isbn: string | null;
  acceptedAt: string;
  status: 'active' | 'revoked';
}
const TYPE: Record<string, string> = { book: 'Book', team_book: 'Team book', institutional_book: 'Institutional book', article: 'Article', research_paper: 'Research paper', white_paper: 'White paper', chapter: 'Chapter' };

export function CertificateCard({ c, compact = false }: { c: CertificateView; compact?: boolean }) {
  const date = new Date(c.acceptedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const revoked = c.status === 'revoked';
  return (
    <figure aria-label={`Acceptance certificate ${c.registrationNumber}`}
      className={`relative overflow-hidden rounded-[20px] bg-[#FFFDF8] text-[#1C1C1C] shadow-[0_24px_60px_-28px_rgba(15,23,42,.45)] ring-1 ring-black/5 ${compact ? 'p-6' : 'p-8 sm:p-12'}`}>
      {/* layered border + soft brand wash */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[14px] border border-[#C9A24B]/50" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-[18px] rounded-[10px] border border-[#C9A24B]/25" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full [background:radial-gradient(circle,rgba(16,185,129,.14),transparent_70%)]" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full [background:radial-gradient(circle,rgba(59,91,219,.12),transparent_70%)]" />

      <div className="relative grid justify-items-center gap-3 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[.32em] text-[#8A6A1F]">WAIMS · Certificate of acceptance</p>
        <p className={`font-read ${compact ? 'text-[13px]' : 'text-[15px]'} text-[#4B5563]`}>This is to certify that the {TYPE[c.workType]?.toLowerCase() ?? 'work'}</p>
        <h2 className={`font-read font-semibold leading-tight ${compact ? 'text-[20px]' : 'text-[28px] sm:text-[34px]'}`}>“{c.title}”</h2>
        <p className={`font-read ${compact ? 'text-[13px]' : 'text-[15px]'} text-[#4B5563]`}>by</p>
        <p className={`font-semibold ${compact ? 'text-[16px]' : 'text-[20px]'}`}>{c.authorNames.join(', ')}</p>
        <p className={`max-w-[46ch] font-read ${compact ? 'text-[13px]' : 'text-[15px]'} text-[#4B5563]`}>
          has been {c.peerReviewed ? 'peer-reviewed and ' : 'editorially reviewed and '}accepted for publication by WAIMS on {date}.
        </p>

        <div className={`mt-2 grid w-full grid-cols-3 items-end gap-3 ${compact ? 'text-[11px]' : 'text-[12.5px]'}`}>
          <div className="text-left"><p className="text-[#6B7280]">Registration no.</p><p className="font-mono font-semibold tracking-wide">{c.registrationNumber}</p></div>
          <div className="grid justify-items-center">
            <span className={`grid place-items-center rounded-full ${revoked ? 'bg-[#FDECEC] text-[#B91C1C]' : 'p-grad-ok'} ${compact ? 'h-12 w-12' : 'h-16 w-16'} shadow-lg`}>
              {revoked ? <ShieldX size={compact ? 22 : 28} aria-hidden="true" /> : <BadgeCheck size={compact ? 22 : 28} aria-hidden="true" />}
            </span>
          </div>
          <div className="text-right"><p className="text-[#6B7280]">Approved by</p><p className="font-semibold">{c.approvingRole}</p>{c.isbn && <p className="text-[#6B7280]">ISBN {c.isbn}</p>}</div>
        </div>
      </div>

      {revoked && <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-12 text-center text-[42px] font-black uppercase tracking-[.2em] text-[#B91C1C]/20" aria-hidden="true">Revoked</p>}
    </figure>
  );
}
