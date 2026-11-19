'use client';

import * as React from 'react';
import { Check, Copy, Quote } from 'lucide-react';

/* "Cite this" (P1-T09): APA · MLA · BibTeX, one-tap copy. Pure formatting; no network. */
export interface CiteData { title: string; authors: string[]; year: string | null; publisher: string; isbn: string | null; doi: string | null; url: string }

const lastFirst = (n: string) => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[p.length - 1]}, ${p.slice(0, -1).map((x) => `${x[0]}.`).join(' ')}` : n; };
function apa(d: CiteData) {
  const a = d.authors.length ? d.authors.map(lastFirst).join(d.authors.length > 2 ? ', ' : ' & ') : d.publisher;
  return `${a} (${d.year ?? 'n.d.'}). ${d.title}. ${d.publisher}.${d.doi ? ` https://doi.org/${d.doi}` : ` ${d.url}`}`;
}
function mla(d: CiteData) {
  const first = d.authors[0]; const p = first ? first.trim().split(/\s+/) : [];
  const a = first ? `${p.length > 1 ? `${p[p.length - 1]}, ${p.slice(0, -1).join(' ')}` : first}${d.authors.length > 1 ? ', et al' : ''}. ` : '';
  return `${a}${d.title}. ${d.publisher}, ${d.year ?? 'n.d.'}.`;
}
function bibtex(d: CiteData) {
  const key = `${(d.authors[0]?.split(/\s+/).pop() ?? 'waims').toLowerCase().replace(/[^a-z]/g, '')}${d.year ?? ''}`;
  const f = [`  title = {${d.title}}`, d.authors.length ? `  author = {${d.authors.join(' and ')}}` : null, `  publisher = {${d.publisher}}`, d.year ? `  year = {${d.year}}` : null, d.isbn ? `  isbn = {${d.isbn}}` : null, d.doi ? `  doi = {${d.doi}}` : null, `  url = {${d.url}}`].filter(Boolean);
  return `@book{${key},\n${f.join(',\n')}\n}`;
}

export function CiteThis({ data }: { data: CiteData }) {
  const [style, setStyle] = React.useState<'APA' | 'MLA' | 'BibTeX'>('APA');
  const [copied, setCopied] = React.useState(false);
  const text = style === 'APA' ? apa(data) : style === 'MLA' ? mla(data) : bibtex(data);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* blocked */ } };
  return (
    <section className="p-card solid grid gap-3" aria-label="Cite this">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Quote size={16} strokeWidth={1.75} aria-hidden="true" />Cite this</h2>
        <div className="ml-auto grid grid-cols-3 gap-0.5 rounded-[8px] bg-[var(--p-surface-2)] p-0.5 text-[12px]" role="radiogroup" aria-label="Citation style">
          {(['APA', 'MLA', 'BibTeX'] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={style === s} onClick={() => setStyle(s)} className={`rounded-[6px] px-2.5 py-0.5 transition-all ${style === s ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2'}`}>{s}</button>
          ))}
        </div>
      </div>
      <pre className="whitespace-pre-wrap break-words rounded-[10px] bg-[var(--p-surface-2)] p-3 font-mono text-[12.5px] leading-relaxed text-ink">{text}</pre>
      <button type="button" onClick={copy} className="p-btn slim w-fit" aria-live="polite">{copied ? <><Check size={14} aria-hidden="true" />Copied</> : <><Copy size={14} aria-hidden="true" />Copy citation</>}</button>
    </section>
  );
}
