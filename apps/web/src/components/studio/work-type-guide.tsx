'use client';

import { BookOpen, FileText, Layers, Lightbulb } from 'lucide-react';

/*
 * P2-T01-S4 guidance per work type: typical length (common publishing norms, shown as guidance only, never
 * enforced), recommended structure, and what reviewers check. The meter uses the author's live word count.
 */
export type WorkType = 'book' | 'chapter' | 'article';

const GUIDE: Record<WorkType, { label: string; icon: typeof BookOpen; min: number; max: number; unit: string; structure: string[]; review: string[] }> = {
  book: {
    label: 'Book', icon: BookOpen, min: 40_000, max: 100_000, unit: 'words',
    structure: ['Title page, preface and table of contents', 'At least 6 chapters, each about 3,000–8,000 words', 'Consistent headings inside chapters', 'References or bibliography, and an index for academic books'],
    review: ['A clear argument or story across chapters', 'Accurate citations in one style', 'Original work, with quotes marked and credited'],
  },
  chapter: {
    label: 'Chapter', icon: Layers, min: 5_000, max: 8_000, unit: 'words',
    structure: ['Abstract of 150–250 words', 'Introduction that links to the book’s theme', 'Sections with headings', 'Conclusion and references in the book’s citation style'],
    review: ['Fit with the book’s theme', 'Depth on one focused topic', 'Original work, with quotes marked and credited'],
  },
  article: {
    label: 'Article', icon: FileText, min: 3_000, max: 8_000, unit: 'words',
    structure: ['Abstract of 150–250 words and 4–6 keywords', 'Introduction, methods, results, discussion (for research articles)', 'Figures and tables numbered with captions', 'References in one consistent style'],
    review: ['A clear research question or claim', 'Methods someone else could repeat', 'Conclusions supported by the evidence'],
  },
};

export function WorkTypeGuide({ type, words }: { type: WorkType; words: number }) {
  const g = GUIDE[type];
  const Icon = g.icon;
  const state = words === 0 ? 'empty' : words < g.min ? 'under' : words > g.max ? 'over' : 'ok';
  const pct = Math.min(100, Math.round((words / g.max) * 100));
  const minPct = Math.round((g.min / g.max) * 100);
  const msg = {
    empty: 'Start writing to see how your length compares.',
    under: `${(g.min - words).toLocaleString('en-IN')} words below the usual range. Shorter can be fine; reviewers look at depth, not only length.`,
    ok: 'Within the usual range for this type.',
    over: `${(words - g.max).toLocaleString('en-IN')} words above the usual range. Consider splitting it or tightening.`,
  }[state];

  return (
    <section className="rounded-[12px] border border-[var(--p-border)] bg-[var(--p-surface-2)] p-4" aria-labelledby="wtg-title">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--p-surface)] text-ink"><Icon size={16} aria-hidden="true" /></span>
        <div>
          <h3 id="wtg-title" className="text-[14px] font-semibold text-ink">Guidance for a {g.label.toLowerCase()}</h3>
          <p className="text-[12px] text-ink-2">Typical length {g.min.toLocaleString('en-IN')}–{g.max.toLocaleString('en-IN')} {g.unit}. A guide, not a rule.</p>
        </div>
      </div>

      <div className="mb-1 flex justify-between text-[12px]"><span className="text-ink-2">Your draft</span><b className="tabular-nums text-ink">{words.toLocaleString('en-IN')} words</b></div>
      <div className="relative" role="meter" aria-valuemin={0} aria-valuemax={g.max} aria-valuenow={Math.min(words, g.max)} aria-valuetext={`${words} words. ${msg}`} aria-label="Length compared with the usual range">
        <div className="p-bar"><i style={{ width: `${pct}%`, background: state === 'ok' ? 'var(--st-done)' : state === 'over' ? '#B91C1C' : 'var(--st-progress)' }} /></div>
        <span aria-hidden="true" className="absolute -top-0.5 h-3 w-px bg-ink/40" style={{ left: `${minPct}%` }} />
      </div>
      <p className="mt-1.5 text-[12px] text-ink-2" aria-hidden="true">{msg}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-2">Recommended structure</h4>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px]">{g.structure.map((s) => <li key={s} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-ink/50" />{s}</li>)}</ul>
        </div>
        <div>
          <h4 className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold uppercase tracking-wide text-ink-2"><Lightbulb size={12} aria-hidden="true" />What reviewers check</h4>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px]">{g.review.map((s) => <li key={s} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-ink/50" />{s}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
