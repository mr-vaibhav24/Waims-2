import Link from 'next/link';
import { defaultAcceptanceCertificateStore } from '@waims/db';
import { Award, Download, ExternalLink, Image as ImageIcon, Stamp } from 'lucide-react';
import { getStudioAccess } from '../../../components/studio/guard';
import { CertificateCard } from '../../../components/certificate/certificate-card';
import { ShareRow } from './share-row';

/* Author's acceptance certificates (P2-T24b): certificate, PDF, share images, cover seal, public link. */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Certificates · WAIMS Studio', robots: { index: false } };

export default async function StudioCertificates() {
  const { user } = await getStudioAccess();
  const certs = defaultAcceptanceCertificateStore.listForAuthor({ id: user.id, role: 'author' });
  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-5">
      <div className="p-head"><div><h1>Certificates</h1><p className="sub">Issued automatically when an editor accepts your work. Share them anywhere; anyone can verify them.</p></div></div>
      {certs.length === 0 ? (
        <div className="p-card glass flex flex-col items-center gap-2 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent"><Award size={22} strokeWidth={1.75} aria-hidden="true" /></span>
          <p className="text-[15px] font-semibold text-ink">No certificates yet</p>
          <p className="max-w-sm text-[13px] text-ink-2">When an editor accepts your book or article, its certificate appears here with images ready for LinkedIn and Instagram.</p>
          <Link href="/studio/submissions" className="p-btn mt-1">View submissions</Link>
        </div>
      ) : certs.map((c) => {
        const base = `/studio/certificates/${c.registrationNumber}/file?kind=`;
        const verify = `/verify/acceptance/${c.registrationNumber}`;
        return (
          <section key={c.id} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <CertificateCard c={{ ...c, authorNames: c.authors.map((a) => a.name) }} />
            <aside className="p-card glass grid content-start gap-3">
              <div className="flex items-center gap-2"><span className={`p-badge ${c.status === 'active' ? 'ok' : 'danger'}`}>{c.status === 'active' ? 'Valid' : 'Revoked'}</span><span className="truncate font-mono text-[12px] text-ink-2">{c.registrationNumber}</span></div>
              {c.status === 'revoked' && c.revocationReason && <p className="text-[12.5px] text-ink-2">Reason: {c.revocationReason}</p>}
              <a href={`${base}pdf`} className="p-btn primary w-full justify-center"><Download size={15} aria-hidden="true" />Download PDF</a>
              <div className="grid grid-cols-2 gap-2">
                <a href={`${base}linkedin`} className="p-btn slim justify-center"><ImageIcon size={14} aria-hidden="true" />LinkedIn</a>
                <a href={`${base}instagram`} className="p-btn slim justify-center"><ImageIcon size={14} aria-hidden="true" />Instagram</a>
              </div>
              <a href={`${base}seal`} className="p-btn slim w-full justify-center"><Stamp size={14} aria-hidden="true" />Cover seal</a>
              <div className="p-card-sep" />
              <ShareRow verifyPath={verify} title={c.title} />
              <Link href={verify} className="inline-flex items-center gap-1.5 text-[12.5px] text-accent hover:underline"><ExternalLink size={13} aria-hidden="true" />Open public verification page</Link>
            </aside>
          </section>
        );
      })}
    </div>
  );
}
