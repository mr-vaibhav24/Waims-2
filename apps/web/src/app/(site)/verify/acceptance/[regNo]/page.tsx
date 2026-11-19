import type { Metadata } from 'next';
import Link from 'next/link';
import { defaultAcceptanceCertificateStore } from '@waims/db';
import { BadgeCheck, SearchX, ShieldAlert } from 'lucide-react';
import { CertificateCard } from '../../../../../components/certificate/certificate-card';

/*
 * Public certificate verification (P2-T24b). Zero personal data: the store's public projection only
 * (names, title, dates, status). Not indexed: each page is a lookup, not content.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Verify a certificate', robots: { index: false, follow: false } };

const valid = (r: string) => /^WAIMS-\d{4}-[A-Z]{2}-[0-9A-Z]{10}$/i.test(r);

export default async function VerifyPage({ params }: { params: Promise<{ regNo: string }> }) {
  const { regNo } = await params;
  const v = valid(regNo) ? defaultAcceptanceCertificateStore.verifyPublic(regNo) : null;
  const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <section className="pub-sec relative isolate mx-auto grid w-full max-w-[920px] gap-6 px-4 py-12 sm:py-16">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[360px] opacity-80 blur-2xl [background:radial-gradient(40%_60%_at_20%_30%,rgba(16,185,129,.14),transparent_70%),radial-gradient(45%_70%_at_80%_20%,rgba(59,91,219,.14),transparent_70%)]" />
      {!v ? (
        <section className="grid justify-items-center gap-3 rounded-[20px] bg-white/70 p-10 text-center shadow-sm ring-1 ring-black/5 backdrop-blur">
          <SearchX size={32} className="text-ink-2" aria-hidden="true" />
          <h1 className="text-[22px] font-semibold">No certificate found</h1>
          <p className="max-w-md text-[14px] text-ink-2">Check the registration number. It looks like <span className="font-mono">WAIMS-2026-BK-XXXXXXXXXX</span> and is printed under the title on the certificate.</p>
          <Link href="/" className="mt-2 text-[14px] font-semibold text-accent hover:underline">Go to WAIMS</Link>
        </section>
      ) : (
        <>
          <section className={`flex items-start gap-3 rounded-[16px] p-4 ring-1 backdrop-blur ${v.status === 'active' ? 'bg-[#ECFDF5]/80 ring-[#10B981]/30' : 'bg-[#FEF2F2]/80 ring-[#B91C1C]/25'}`} role="status">
            {v.status === 'active' ? <BadgeCheck className="mt-0.5 shrink-0 text-[#047857]" aria-hidden="true" /> : <ShieldAlert className="mt-0.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />}
            <div>
              <h1 className="text-[17px] font-semibold">{v.status === 'active' ? 'This certificate is valid' : 'This certificate has been revoked'}</h1>
              <p className="text-[13.5px] text-ink-2">
                {v.status === 'active'
                  ? `Issued by WAIMS. Accepted for publication on ${date(v.acceptedAt)}.`
                  : `Revoked on ${v.revokedAt ? date(v.revokedAt) : '—'}${v.revocationReason ? `: ${v.revocationReason}` : ''}. It is no longer valid.`}
              </p>
            </div>
          </section>
          <CertificateCard c={v} />
          <p className="text-center text-[12.5px] text-ink-2">Verification checks WAIMS records directly. {v.peerReviewed ? '' : 'Editorial acceptance; not a peer-review claim.'}</p>
        </>
      )}
    </section>
  );
}
