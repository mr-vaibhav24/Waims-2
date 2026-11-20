'use client';
import { Dropdown } from '@waims/ui';

import * as React from 'react';
import Link from 'next/link';
import type { ManuscriptUploadRecord } from '@waims/types';
import { ORIGINAL_WORK_DECLARATION_TEXT } from '@waims/types';
import { AlertTriangle, CheckCircle2, ChevronDown, FileText, FileUp, Loader2, PenLine, ScanText, Send, X } from 'lucide-react';
import { openInEditorAction, sendForReviewAction, uploadManuscriptAction } from '../../app/studio/upload/actions';

/*
 * P2-T28b write-or-upload. Three calm steps: 1 drop a file → 2 check the chapters we found →
 * 3 open in the editor, or declare it is original + unpublished and send for review.
 */
const ACCEPT = '.docx,.pdf,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function ManuscriptUpload() {
  const [file, setFile] = React.useState<File | null>(null);
  const [title, setTitle] = React.useState('');
  const [lang, setLang] = React.useState<'en' | 'hi' | 'mixed'>('en');
  const [drag, setDrag] = React.useState(false);
  const [busy, setBusy] = React.useState<'' | 'upload' | 'open' | 'send'>('');
  const [err, setErr] = React.useState('');
  const [m, setM] = React.useState<ManuscriptUploadRecord | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [declared, setDeclared] = React.useState(false);
  const [workType, setWorkType] = React.useState<'book' | 'article'>('book');
  const [sent, setSent] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined | null) => {
    setErr('');
    if (!f) return;
    if (!/\.(docx|pdf|txt)$/i.test(f.name)) { setErr('Upload a Word (.docx), PDF or plain-text file.'); return; }
    if (f.size > 25 * 1024 * 1024) { setErr('The file must be smaller than 25 MB.'); return; }
    setFile(f); if (!title) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
  };
  const upload = async () => {
    if (!file) return;
    setBusy('upload'); setErr('');
    const fd = new FormData(); fd.set('file', file); fd.set('title', title); fd.set('language', lang);
    const r = await uploadManuscriptAction(fd).catch(() => ({ ok: false as const, error: 'Upload failed. Please try again.' }));
    setBusy('');
    if (r.ok) { setM(r.manuscript); setOpen(r.manuscript.chapters[0]?.id ?? null); } else setErr(r.error);
  };

  const step = sent ? 3 : m ? 2 : 1;
  const words = m?.chapters.reduce((n, c) => n + c.wordCount, 0) ?? 0;

  return (
    <div className="grid gap-5">
      <ol className="flex items-center gap-2 text-[12.5px]" aria-label="Steps">
        {['Upload', 'Check chapters', 'Send for review'].map((l, i) => (
          <li key={l} className="flex items-center gap-2">
            <span className={`grid h-6 w-6 place-items-center rounded-full text-[11.5px] font-semibold ${i + 1 < step ? 'p-grad-ok' : i + 1 === step ? 'bg-accent text-white' : 'bg-[var(--p-surface-2)] text-ink-2'}`}>{i + 1 < step ? <CheckCircle2 size={13} aria-hidden="true" /> : i + 1}</span>
            <span className={i + 1 === step ? 'font-semibold text-ink' : 'text-ink-2'}>{l}</span>
            {i < 2 && <span aria-hidden="true" className={`mx-1 h-[2px] w-8 rounded ${i + 1 < step ? 'p-line-ok' : 'p-line-todo'}`} />}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="p-card glass grid gap-4">
          <div
            role="button" tabIndex={0} aria-label="Choose a manuscript file"
            onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            className={`grid cursor-pointer place-items-center gap-2 rounded-[16px] border-2 border-dashed px-6 py-12 text-center transition-all duration-200 ${drag ? 'scale-[1.01] border-accent bg-accent-soft/50' : 'border-[var(--p-border)] hover:border-accent/60 hover:bg-[var(--p-hover)]'}`}>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent"><FileUp size={22} strokeWidth={1.75} aria-hidden="true" /></span>
            <p className="text-[15px] font-semibold text-ink">{file ? file.name : 'Drop your manuscript here, or click to choose'}</p>
            <p className="text-[12.5px] text-ink-2">{file ? `${kb(file.size)} · ready to upload` : 'Word (.docx), PDF or .txt · up to 25 MB · scanned PDFs are read with text recognition'}</p>
            <input ref={input} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <label className="grid gap-1 text-[12.5px] text-ink-2">Title<input className="p-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} placeholder="Your book or article title" /></label>
            <label className="grid gap-1 text-[12.5px] text-ink-2">Language
              <Dropdown aria-label="Language" value={lang} onChange={(v) => setLang(v as typeof lang)} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }, { value: 'mixed', label: 'Hindi + English' }]} /></label>
          </div>
          {err && <p role="alert" className="flex items-center gap-1.5 text-[13px] text-[#B91C1C]"><AlertTriangle size={14} aria-hidden="true" />{err}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-ink-2">WAIMS publishes only original, unpublished work. Your file stays private.</p>
            <button type="button" className="p-btn primary" disabled={!file || busy === 'upload'} onClick={upload}>
              {busy === 'upload' ? <><Loader2 size={15} className="animate-spin" aria-hidden="true" />Reading your file…</> : <><FileUp size={15} aria-hidden="true" />Upload and find chapters</>}
            </button>
          </div>
        </section>
      )}

      {step === 2 && m && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="p-card solid grid content-start gap-3">
            <div className="p-card-title"><h3><FileText size={16} strokeWidth={1.75} aria-hidden="true" />{m.title}</h3><button type="button" className="p-btn slim" onClick={() => { setM(null); setFile(null); }}><X size={13} aria-hidden="true" />Choose another file</button></div>
            <div className="flex flex-wrap gap-2 text-[12px]">
              <span className="p-badge">{m.chapters.length} chapter{m.chapters.length === 1 ? '' : 's'}</span>
              <span className="p-badge">{words.toLocaleString('en-IN')} words</span>
              <span className="p-badge">{m.originalFilename} · {kb(m.sizeBytes)}</span>
              {m.ocrApplied && <span className="p-badge info"><ScanText size={12} aria-hidden="true" />Read with text recognition</span>}
            </div>
            {m.status === 'needs_ocr' || m.chapters.length === 0 ? (
              <p className="rounded-[12px] bg-[#FFF7E6] p-4 text-[13px] text-[#8A5A00]">We couldn’t find readable text. If this is a scanned PDF, text recognition may be offline: try again later or upload the .docx.</p>
            ) : (
              <ul className="grid gap-2">
                {m.chapters.map((c) => (
                  <li key={c.id} className="overflow-hidden rounded-[12px] border border-[var(--p-border)] transition-shadow hover:shadow-[0_8px_20px_-14px_rgba(26,26,26,.35)]">
                    <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--p-hover)]">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-[12px] font-semibold text-accent">{c.order}</span>
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{c.title}</span>
                      <span className="text-[12px] text-ink-2">{c.wordCount.toLocaleString('en-IN')} words</span>
                      <ChevronDown size={15} className={`text-ink-2 transition-transform ${open === c.id ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {open === c.id && <div className="max-h-[300px] overflow-y-auto border-t border-[var(--p-border)] bg-[#FFFDF8] px-5 py-4 font-read text-[14.5px] leading-[1.75] text-[#1C1C1C] whitespace-pre-line">{c.plainText.slice(0, 4000)}{c.plainText.length > 4000 && '…'}</div>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="grid content-start gap-4">
            {m.hasAlreadyPublishedFlag && (
              <section className="p-card solid border-l-4 !border-l-[#D97706]">
                <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink"><AlertTriangle size={15} className="text-[#D97706]" aria-hidden="true" />An ISBN was found</p>
                <p className="mt-1 text-[12.5px] text-ink-2">{m.detectedIsbns.map((i) => i.normalized).join(', ')}. WAIMS publishes only unpublished work. If this book was published before, it can’t be submitted. If the number is a reference to another book, you can continue.</p>
              </section>
            )}
            <section className="p-card glass grid gap-3">
              <h3 className="text-[14px] font-semibold text-ink">What next?</h3>
              <button type="button" className="p-btn w-full justify-center" disabled={!!busy || m.chapters.length === 0} onClick={async () => { setBusy('open'); const r = await openInEditorAction(m.id); if (r && !r.ok) { setErr(r.error); setBusy(''); } }}>
                {busy === 'open' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <PenLine size={15} aria-hidden="true" />}Open in the editor to polish
              </button>
              <div className="flex items-center gap-2 text-[11.5px] uppercase tracking-wide text-ink-2"><span className="h-px flex-1 bg-[var(--p-border)]" />or<span className="h-px flex-1 bg-[var(--p-border)]" /></div>
              <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-[var(--p-surface-2)] p-1 text-[12.5px]" role="radiogroup" aria-label="Type of work">
                {(['book', 'article'] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={workType === t} onClick={() => setWorkType(t)} className={`rounded-[8px] py-1.5 capitalize transition-all ${workType === t ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2'}`}>{t}</button>)}
              </div>
              <label className="flex cursor-pointer gap-2.5 rounded-[10px] border border-[var(--p-border)] p-3 text-[12.5px] leading-relaxed text-ink transition-colors hover:bg-[var(--p-hover)]">
                <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--p-accent)]" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
                <span>{ORIGINAL_WORK_DECLARATION_TEXT}</span>
              </label>
              <button type="button" className="p-btn primary w-full justify-center" disabled={!declared || !!busy || m.chapters.length === 0}
                onClick={async () => { setBusy('send'); setErr(''); const r = await sendForReviewAction(m.id, declared, workType); setBusy(''); if (r.ok && r.submissionId) setSent(r.submissionId); else setErr(r.error ?? 'Could not send.'); }}>
                {busy === 'send' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}Send for editorial review
              </button>
              <p className="text-[11.5px] text-ink-2">You pay for a publishing plan only after an editor approves your work.</p>
              {err && <p role="alert" className="text-[12.5px] text-[#B91C1C]">{err}</p>}
            </section>
          </aside>
        </div>
      )}

      {step === 3 && sent && (
        <section className="p-card glass grid place-items-center gap-3 py-12 text-center">
          <span className="p-grad-ok grid h-14 w-14 place-items-center rounded-full"><CheckCircle2 size={26} aria-hidden="true" /></span>
          <h2 className="text-[18px] font-semibold text-ink">Sent for review</h2>
          <p className="max-w-md text-[13.5px] text-ink-2">An editor will be assigned automatically. You’ll see their suggestions and decision on the submission page, and you only choose a plan after approval.</p>
          <div className="flex gap-2"><Link href={`/studio/submissions/${sent}`} className="p-btn primary">View submission</Link><Link href="/studio" className="p-btn">Back to home</Link></div>
        </section>
      )}
    </div>
  );
}
