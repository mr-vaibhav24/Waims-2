'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Check, CheckCheck, Link2, Lock, X } from 'lucide-react';
import type { EditionLinking, TranslationJob, TranslationSegment, TranslationSegmentStatus } from '@waims/types';

/*
 * Translation review (P6-T04): compare source and AI translation paragraph by paragraph, edit, accept or
 * reject, then approve the job and link it as a language edition. Shows only the real job: no sample
 * paragraphs, no made-up ISBN, and a failed save or link is reported as failed.
 */
const LANG: Record<string, string> = { en: 'English', hi: 'Hindi' };
const STATUS: Record<TranslationSegmentStatus, { badge: string; label: string }> = {
  pending: { badge: 'warn', label: 'To review' },
  accepted: { badge: 'ok', label: 'Accepted' },
  edited: { badge: 'info', label: 'Edited' },
  rejected: { badge: 'danger', label: 'Rejected' },
};

export default function TranslationReviewPage() {
  const params = useParams();
  const jobId = typeof params?.id === 'string' ? params.id : '';

  const [job, setJob] = useState<TranslationJob | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [segments, setSegments] = useState<TranslationSegment[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [isbn, setIsbn] = useState('');
  const [linked, setLinked] = useState<EditionLinking | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/translation/jobs/${encodeURIComponent(jobId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (res.ok && data.data) { setJob(data.data); setSegments(data.data.segments ?? []); setState('ready'); }
        else setState('missing');
      })
      .catch(() => alive && setState('missing'));
    return () => { alive = false; };
  }, [jobId]);

  const say = (tone: 'ok' | 'err', text: string) => { setNotice({ tone, text }); if (tone === 'ok') setTimeout(() => setNotice(null), 3000); };
  const reviewed = segments.filter((s) => s.status !== 'pending').length;
  const pct = segments.length ? Math.round((reviewed / segments.length) * 100) : 0;
  const pair = job ? `${LANG[job.sourceLanguage] ?? job.sourceLanguage} → ${LANG[job.targetLanguage] ?? job.targetLanguage}` : '';

  async function save(seg: TranslationSegment, status: TranslationSegmentStatus) {
    const before = segments;
    setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, status } : s)));
    try {
      const res = await fetch(`/api/translation/jobs/${encodeURIComponent(jobId)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segmentId: seg.id, status, ...(seg.editedText !== undefined ? { editedText: seg.editedText } : {}) }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setSegments(before);
      say('err', `Couldn’t save paragraph ${seg.index + 1}. Please try again.`);
    }
  }

  async function acceptRest() {
    for (const s of segments.filter((x) => x.status === 'pending')) await save(s, 'accepted');
  }

  async function approve() {
    setBusy(true);
    try {
      const res = await fetch(`/api/translation/jobs/${encodeURIComponent(jobId)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      if (!res.ok) throw new Error();
      say('ok', 'Translation approved. You can now link it as a language edition.');
      setLinkOpen(true);
    } catch {
      say('err', 'The translation could not be approved. Please try again.');
    } finally { setBusy(false); }
  }

  async function link() {
    if (!job) return;
    setBusy(true);
    try {
      const res = await fetch('/api/translation/link-edition', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentBookId: job.parentBookId, childEditionId: job.targetEditionId ?? `${job.parentBookId}-${job.targetLanguage}`,
          sourceLanguage: job.sourceLanguage, targetLanguage: job.targetLanguage,
          title: `${job.title} (${LANG[job.targetLanguage] ?? job.targetLanguage} edition)`,
          ...(isbn.trim() ? { isbn: isbn.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.data) throw new Error();
      setLinked(data.data);
      setLinkOpen(false);
      say('ok', 'Language edition linked.');
    } catch {
      say('err', 'The edition could not be linked. Nothing was published.');
    } finally { setBusy(false); }
  }

  if (state !== 'ready' || !job) {
    return (
      <>
        <div className="p-head"><div><h1>Translation review</h1></div></div>
        <section className="p-card solid grid place-items-center gap-2 py-12 text-center text-[13px] text-ink-2">
          {state === 'loading' ? 'Loading translation…' : <>No translation job with this ID.<Link className="p-link" href="/admin">Back to the admin home</Link></>}
        </section>
      </>
    );
  }

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Translation review</h1>
          <p className="sub">{job.title} · <span className="p-badge">{pair}</span></p>
        </div>
        <div className="p-actions">
          <button type="button" className="p-btn" onClick={acceptRest} disabled={reviewed === segments.length}><CheckCheck size={15} aria-hidden="true" />Accept the rest</button>
          <button type="button" className="p-btn primary" onClick={approve} disabled={busy || reviewed < segments.length} title={reviewed < segments.length ? 'Review every paragraph first' : undefined}>
            <Check size={15} aria-hidden="true" />{busy ? 'Approving…' : 'Approve translation'}
          </button>
        </div>
      </div>

      <section className="p-card solid mb-4 grid gap-2">
        <div className="flex justify-between text-[13px]"><b>Review progress</b><span className="text-ink-2">{reviewed} of {segments.length} paragraphs · {pct}%</span></div>
        <div className="p-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Review progress"><i style={{ width: `${pct}%` }} /></div>
      </section>

      {notice && <div role={notice.tone === 'err' ? 'alert' : 'status'} className={`mb-4 rounded-[10px] px-3 py-2 text-[13px] ${notice.tone === 'err' ? 'bg-[#FEE4E2] text-[#A3221A]' : 'bg-[#DCF5E8] text-[#0B6B4C]'}`}>{notice.text}</div>}

      {linked && (
        <section className="p-card solid mb-4 flex flex-wrap items-center gap-3 text-[13px]">
          <Link2 size={16} aria-hidden="true" />
          <span><b>{linked.title}</b> is linked to the original book.</span>
          <span className="p-badge">{linked.isbn ? `ISBN ${linked.isbn}` : 'ISBN to be assigned'}</span>
          <span className="p-badge ok">{linked.status}</span>
        </section>
      )}

      <section className="grid gap-3" aria-label="Paragraphs">
        <div className="hidden grid-cols-2 gap-4 px-1 text-[12px] font-medium text-ink-2 md:grid">
          <span>Original ({LANG[job.sourceLanguage] ?? job.sourceLanguage})</span><span>Translation ({LANG[job.targetLanguage] ?? job.targetLanguage})</span>
        </div>
        {segments.map((seg) => {
          const st = STATUS[seg.status];
          return (
            <article key={seg.id} className="p-card solid grid gap-4 md:grid-cols-2">
              <div className="grid content-start gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="p-badge">¶ {seg.index + 1}</span>
                  {seg.protectedBlocks.length > 0 && <span className="p-badge" title="Formulas and citations are kept exactly as written"><Lock size={11} aria-hidden="true" />{seg.protectedBlocks.length} protected</span>}
                </div>
                <p className="m-0 rounded-[10px] bg-[var(--p-surface-2)] p-3 text-[13.5px] leading-relaxed">{seg.originalText}</p>
              </div>
              <div className="grid content-start gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`p-badge ${st.badge}`}>{st.label}</span>
                  <div className="flex gap-1.5">
                    <button type="button" className="p-btn" onClick={() => save(seg, seg.editedText !== undefined ? 'edited' : 'accepted')} aria-label={`Accept paragraph ${seg.index + 1}`}><Check size={14} aria-hidden="true" />Accept</button>
                    <button type="button" className="p-btn" onClick={() => save(seg, 'rejected')} aria-label={`Reject paragraph ${seg.index + 1}`}><X size={14} aria-hidden="true" />Reject</button>
                  </div>
                </div>
                <textarea className="p-textarea" rows={4} lang={job.targetLanguage} aria-label={`Translation of paragraph ${seg.index + 1}`}
                  value={seg.editedText ?? seg.translatedText}
                  onChange={(e) => setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, editedText: e.target.value, status: 'pending' } : s)))} />
                {seg.editedText !== undefined && seg.status === 'pending' && <span className="text-[12px] text-ink-2">Edited. Click Accept to save your change.</span>}
              </div>
            </article>
          );
        })}
      </section>

      {linkOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="link-title" onKeyDown={(e) => e.key === 'Escape' && setLinkOpen(false)}>
          <div className="p-card solid w-full max-w-md">
            <h2 id="link-title" className="mb-1 text-[16px] font-semibold">Link as a language edition</h2>
            <p className="mb-4 text-[13px] text-ink-2">Adds “{job.title} ({LANG[job.targetLanguage] ?? job.targetLanguage} edition)” to the catalogue, linked to the original book.</p>
            <div className="p-field mb-4">
              <label htmlFor="link-isbn">ISBN <span className="font-normal text-ink-2">(optional, add later if not assigned yet)</span></label>
              <input id="link-isbn" className="p-input font-mono" value={isbn} onChange={(e) => setIsbn(e.target.value)} maxLength={17} autoFocus />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="p-btn" onClick={() => setLinkOpen(false)}>Not now</button>
              <button type="button" className="p-btn primary" onClick={link} disabled={busy}><Link2 size={14} aria-hidden="true" />{busy ? 'Linking…' : 'Link edition'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
