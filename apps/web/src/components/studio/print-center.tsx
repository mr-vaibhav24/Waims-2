'use client';

import * as React from 'react';
import Link from 'next/link';
import type { PrintPreflightReport, PrintPreflightRequest, PrintWorkFormat } from '@waims/types';
import { AlertTriangle, ArrowLeft, CheckCircle2, CircleX, Download, Loader2, Printer, ShieldCheck } from 'lucide-react';
import { generatePrintAction, getDownloadStateAction, preflightAction, setAllowDownloadAction } from '../../app/studio/books/[id]/print/actions';

/*
 * P2-T26b Downloads & print. Two calm cards: (1) let readers download your book (on/off, with what
 * readers get), (2) print check → checklist with plain-language fixes → print-ready PDF.
 */
const TRIMS = [{ id: '6x9', label: '6 × 9 in', w: 152.4, h: 228.6 }, { id: '5.5x8.5', label: '5.5 × 8.5 in', w: 139.7, h: 215.9 }, { id: '5x8', label: '5 × 8 in', w: 127, h: 203.2 }, { id: 'a5', label: 'A5', w: 148, h: 210 }, { id: 'a4', label: 'A4 (articles)', w: 210, h: 297 }];
const FORMATS: { id: PrintWorkFormat; label: string }[] = [{ id: 'book_interior', label: 'Book pages (interior)' }, { id: 'book_cover_wrap', label: 'Book cover (full wrap)' }, { id: 'article_a4', label: 'Article (A4)' }, { id: 'article_letter', label: 'Article (US Letter)' }];

export function PrintCenter({ bookId, title }: { bookId: string; title: string }) {
  const [dl, setDl] = React.useState<{ registered: boolean; allowDownload: boolean; isPaid: boolean } | null>(null);
  const [savingDl, setSavingDl] = React.useState(false);
  const [req, setReq] = React.useState<PrintPreflightRequest>({ workFormat: 'book_interior', standard: 'PDF/X-4', iccProfile: 'FOGRA39', trimWidthMm: 152.4, trimHeightMm: 228.6, bleedMm: 3, pageCount: 200, fontsEmbedded: true, hasRgbElements: false, maxInkCoveragePct: 280 });
  const [report, setReport] = React.useState<PrintPreflightReport | null>(null);
  const [busy, setBusy] = React.useState<'' | 'check' | 'pdf'>('');
  const [override, setOverride] = React.useState('');
  const [msg, setMsg] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  React.useEffect(() => { void getDownloadStateAction(bookId).then(setDl); }, [bookId]);
  const check = React.useCallback(async (r = req) => { setBusy('check'); setReport(await preflightAction(r)); setBusy(''); }, [req]);
  React.useEffect(() => { void check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<PrintPreflightRequest>) => { const n = { ...req, ...patch }; setReq(n); setReport(null); void check(n); };
  const toggle = async () => {
    if (!dl) return; setSavingDl(true);
    const ok = await setAllowDownloadAction(bookId, !dl.allowDownload);
    setSavingDl(false);
    if (ok) setDl({ ...dl, allowDownload: !dl.allowDownload }); else setMsg({ tone: 'danger', text: 'Could not change the download setting.' });
  };
  const generate = async () => {
    setBusy('pdf'); setMsg(null);
    const r = await generatePrintAction(bookId, { ...req, title, overridePreflight: !!override.trim() && !report?.passed, overrideReason: override.trim() || undefined });
    setBusy('');
    if (!r.ok) { setMsg({ tone: 'danger', text: r.error }); return; }
    const a = document.createElement('a'); a.href = `data:application/pdf;base64,${r.pdfBase64}`; a.download = `${title.replace(/[^\w-]+/g, '-') || 'book'}-print-ready.pdf`; a.click();
    setMsg({ tone: 'ok', text: 'Print-ready PDF created.' });
  };
  const trim = TRIMS.find((x) => Math.abs(x.w - (req.trimWidthMm ?? 0)) < 0.5)?.id ?? '6x9';

  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-5">
      <div className="p-page-title !m-0 !max-w-none">
        <Link href={`/studio/books/${bookId}`} className="p-back" aria-label="Back to the editor"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">Downloads & print</h1>
      </div>
      {msg && <p role="status" className={`p-badge ${msg.tone} !h-auto w-fit !py-1`}>{msg.text}</p>}

      {/* Reader downloads */}
      <section className="p-card glass grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Download size={16} aria-hidden="true" />Let readers download this book</h2>
          <p className="mt-1 max-w-[62ch] text-[13px] text-ink-2">
            {dl?.isPaid
              ? 'Buyers and members get a PDF (single page or spread) and an EPUB, each marked with their name so copies can be traced.'
              : 'Signed-in readers get a PDF (single page or spread) and an EPUB. Reading online always stays available.'}
          </p>
        </div>
        {!dl ? <Loader2 size={18} className="animate-spin text-ink-2" aria-hidden="true" /> : !dl.registered ? <p className="text-[12.5px] text-ink-2">Save your book in the editor first.</p> : (
          <button type="button" role="switch" aria-checked={dl.allowDownload} aria-label="Allow downloads" disabled={savingDl} onClick={toggle}
            className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${dl.allowDownload ? 'bg-[var(--p-ok,#10B981)]' : 'bg-[var(--p-border)]'}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all duration-200 ${dl.allowDownload ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        )}
      </section>

      {/* Print check */}
      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="p-card solid grid content-start gap-3">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Printer size={16} aria-hidden="true" />Print settings</h2>
          <label className="p-field"><span className="text-[12px] text-ink-2">What are you printing?</span>
            <select className="p-input" value={req.workFormat} onChange={(e) => set({ workFormat: e.target.value as PrintWorkFormat })}>{FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
          <label className="p-field"><span className="text-[12px] text-ink-2">Size</span>
            <select className="p-input" value={trim} onChange={(e) => { const t = TRIMS.find((x) => x.id === e.target.value)!; set({ trimWidthMm: t.w, trimHeightMm: t.h }); }}>{TRIMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <label className="p-field"><span className="text-[12px] text-ink-2">Pages</span><input type="number" min={1} max={2000} className="p-input" defaultValue={req.pageCount} onBlur={(e) => set({ pageCount: Math.max(1, Math.min(2000, Number(e.target.value) || 1)) })} /></label>
            <label className="p-field"><span className="text-[12px] text-ink-2">Bleed (mm)</span><input type="number" min={0} max={10} step={0.5} className="p-input" defaultValue={req.bleedMm} onBlur={(e) => set({ bleedMm: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} /></label>
          </div>
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <label className="p-field"><span className="text-[12px] text-ink-2">Standard</span><select className="p-input" value={req.standard} onChange={(e) => set({ standard: e.target.value as 'PDF/X-4' })}><option>PDF/X-4</option><option>PDF/X-1a</option></select></label>
            <label className="p-field"><span className="text-[12px] text-ink-2">Colour profile</span><select className="p-input" value={req.iccProfile} onChange={(e) => set({ iccProfile: e.target.value as 'FOGRA39' })}><option value="FOGRA39">FOGRA39 (India, EU)</option><option value="GRACoL">GRACoL (US)</option><option value="ISOcoated_v2">ISO Coated v2</option></select></label>
          </div>
          <label className="p-check"><input type="checkbox" checked={!!req.hasRgbElements} onChange={(e) => set({ hasRgbElements: e.target.checked })} /> <span>Has colour photos from a phone or the web (RGB)</span></label>
          <label className="p-check"><input type="checkbox" checked={req.fontsEmbedded !== false} onChange={(e) => set({ fontsEmbedded: e.target.checked })} /> <span>Fonts are embedded</span></label>
          <p className="text-[11.5px] text-ink-2">Not sure? Keep the defaults: they match most Indian printers.</p>
        </section>

        <section className="p-card solid grid content-start gap-3">
          <div className="flex items-center gap-2">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><ShieldCheck size={16} aria-hidden="true" />Print check</h2>
            {busy === 'check' ? <Loader2 size={15} className="ml-auto animate-spin text-ink-2" aria-hidden="true" /> : report && (
              <span className={`ml-auto p-badge ${report.passed ? 'ok' : 'danger'}`}>{report.passed ? 'Ready to print' : `${report.errorsCount} to fix`}{report.warningsCount > 0 && ` · ${report.warningsCount} warning${report.warningsCount === 1 ? '' : 's'}`}</span>
            )}
          </div>
          {report && (
            <ul className="grid gap-1.5">
              {report.checks.map((c) => (
                <li key={c.id} className={`flex gap-2.5 rounded-[10px] px-3 py-2 text-[13px] ${c.passed ? '' : c.severity === 'error' ? 'bg-[#FEF2F2]' : 'bg-[#FFFBEB]'}`}>
                  {c.passed ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" /> : c.severity === 'error' ? <CircleX size={16} className="mt-0.5 shrink-0 text-[#B91C1C]" aria-hidden="true" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#B45309]" aria-hidden="true" />}
                  <span><b className="font-semibold text-ink">{c.label}</b><span className="block text-[12.5px] text-ink-2">{c.detail}</span></span>
                </li>
              ))}
            </ul>
          )}
          {report && !report.passed && (
            <label className="p-field"><span className="text-[12px] text-ink-2">Print anyway? Say why (saved in the audit log)</span><input className="p-input" value={override} maxLength={300} onChange={(e) => setOverride(e.target.value)} placeholder="e.g. Proof copy for the editor only" /></label>
          )}
          <div className="flex items-center justify-end gap-2">
            <button type="button" className="p-btn primary" disabled={!report || busy !== '' || (!report.passed && override.trim().length < 3)} onClick={generate}>
              {busy === 'pdf' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Printer size={15} aria-hidden="true" />}Create print-ready PDF
            </button>
          </div>
          <p className="text-[11.5px] text-ink-2">Includes crop marks, registration marks, colour bars and bleed. Only you and WAIMS staff can create print files.</p>
        </section>
      </div>
    </div>
  );
}
