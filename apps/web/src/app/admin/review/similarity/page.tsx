'use client';

import { useState } from 'react';
import { FileSearch, ShieldCheck } from 'lucide-react';
import type { SimilarityReport } from '@waims/types';

/* Similarity check (P2-T14): paste a manuscript, run the check, review score, matched passages and sources. */
const SEVERITY: Record<string, { badge: string; label: string; color: string }> = {
  clean: { badge: 'ok', label: 'Clean', color: 'var(--st-done)' },
  low: { badge: 'warn', label: 'Low', color: 'var(--st-progress)' },
  moderate: { badge: 'warn', label: 'Moderate', color: '#C2410C' },
  high: { badge: 'danger', label: 'High', color: '#B91C1C' },
};

export default function SimilarityReportPage() {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<SimilarityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/similarity/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: `doc_${crypto.randomUUID()}`, title: title.trim() || 'Untitled manuscript', text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.report) setReport(data.report);
      else setError(res.status >= 500 ? 'The checking service is offline right now. Try again later.' : 'The check could not be completed. Please try again.');
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  const sev = report ? SEVERITY[report.severity] ?? { badge: '', label: report.severity, color: 'var(--p-text)' } : null;

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Similarity check</h1>
          <p className="sub">Compare a manuscript against the WAIMS catalogue. Quotes and cited passages are excluded automatically.</p>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="p-card solid grid gap-4">
          <div className="p-field">
            <label htmlFor="sim-title">Title</label>
            <input id="sim-title" className="p-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} placeholder="Manuscript or chapter title" />
          </div>
          <div className="p-field">
            <label htmlFor="sim-text" className="flex justify-between"><span>Text</span><span className="font-normal text-ink-2">{words.toLocaleString('en-IN')} words</span></label>
            <textarea id="sim-text" className="p-textarea" rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the chapter or manuscript text here" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="p-btn primary" onClick={run} disabled={loading || !text.trim()}>
              <FileSearch size={15} aria-hidden="true" />{loading ? 'Checking…' : 'Run check'}
            </button>
            {error && <span role="alert" className="text-[13px] text-[#B91C1C]">{error}</span>}
          </div>

          {report && (
            <div className="grid gap-3 border-t border-[var(--p-border)] pt-4">
              <h3 className="text-[15px] font-semibold">Matched passages</h3>
              {report.matchedPassages.length === 0 ? (
                <p className="flex items-center gap-2 text-[13px] text-[var(--st-done)]"><ShieldCheck size={16} aria-hidden="true" />No copied or closely paraphrased passages found.</p>
              ) : (
                report.matchedPassages.map((p, i) => (
                  <article key={i} className="rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface-2)] p-3" style={{ borderLeft: `3px solid ${p.matchType === 'exact' ? '#B91C1C' : 'var(--st-progress)'}` }}>
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-ink-2">
                      <span className={`p-badge ${p.matchType === 'exact' ? 'danger' : 'warn'}`}>{p.matchType === 'exact' ? 'Exact match' : 'Paraphrase'}</span>
                      <span>Source: <b className="text-ink">{p.sourceTitle}</b></span>
                    </div>
                    <blockquote className="m-0 text-[13px] italic leading-relaxed">“{p.matchedText}”</blockquote>
                  </article>
                ))
              )}
            </div>
          )}
        </section>

        <aside className="p-card solid lg:sticky lg:top-20" aria-live="polite">
          {report && sev ? (
            <div className="grid gap-4">
              <div className="text-center">
                <div className="text-[12px] font-medium text-ink-2">Similarity</div>
                <div className="text-[44px] font-bold leading-none tracking-tight" style={{ color: sev.color }}>{report.overallSimilarityPct}%</div>
                <span className={`p-badge ${sev.badge} mt-2`}>{sev.label}</span>
              </div>
              <div className="p-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, report.overallSimilarityPct)}%`, background: sev.color }} /></div>
              <p className="m-0 text-[13px] leading-relaxed text-ink-2">{report.summary}</p>
              <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--p-border)] pt-3 text-[13px]">
                <dt className="text-ink-2">Words</dt><dd className="m-0 text-right font-semibold">{report.totalWords.toLocaleString('en-IN')}</dd>
                <dt className="text-ink-2">Matched words</dt><dd className="m-0 text-right font-semibold">{report.matchedWords.toLocaleString('en-IN')}</dd>
                <dt className="text-ink-2">Works compared</dt><dd className="m-0 text-right font-semibold">{report.engine.corpusSizeChecked.toLocaleString('en-IN')}</dd>
              </dl>
              {report.sources.length > 0 && (
                <div className="grid gap-2 border-t border-[var(--p-border)] pt-3">
                  <h4 className="text-[13px] font-semibold">Matched sources</h4>
                  {report.sources.map((s, i) => (
                    <div key={i} className="text-[13px]">
                      <div className="font-medium">{s.title}</div>
                      <div className="text-[12px] text-ink-2">{s.matchPercentage}% overlap · {s.passagesCount} {s.passagesCount === 1 ? 'passage' : 'passages'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid place-items-center gap-2 py-8 text-center text-[13px] text-ink-2">
              <FileSearch size={28} aria-hidden="true" className="opacity-60" />
              Paste the text and run the check to see the score, matched passages and sources.
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
