'use client';

import * as React from 'react';
import { AlignLeft, BookOpen, ChevronLeft, ChevronRight, Headphones, Keyboard, ListTree, Maximize2, Minimize2, Pause, Type, X } from 'lucide-react';
import { Dropdown } from '@waims/ui';
import type { ReaderPage } from './actions';
import { pageTurn } from '../studio/sounds';
import { useReadAlong } from './read-along';

/*
 * P2-T11 flip-book reader. Two-page spread on wide screens, one page on narrow screens.
 * Page turn: a 3D leaf rotates around the spine (CSS, GPU transform); instant when the user
 * prefers reduced motion. Keyboard (←/→, Home/End), swipe, chapter jump, page slider, font size.
 * Page HTML is sanitised on the server before it reaches this component.
 */
type FbPage = ReaderPage & { cover?: string };
export function FlipBook({ title, pages: inputPages, toc, actions, cover }: { title: string; pages: ReaderPage[]; toc: { title: string; page: number }[]; actions?: React.ReactNode; cover?: string | null }) {
  // The front cover (when the author has one) is page one, drawn edge to edge
  const pages: FbPage[] = React.useMemo(() => (cover ? [{ n: 0, label: 'Cover', header: '', html: '', chapterStart: false, chapterTitle: null, cover }, ...inputPages] : inputPages), [cover, inputPages]);
  const shift = cover ? 1 : 0;
  const [wide, setWide] = React.useState(true);
  const [idx, setIdx] = React.useState(0); // index of the left (or only) page
  const [turning, setTurning] = React.useState<null | 'next' | 'prev'>(null);
  const [scale, setScale] = React.useState(1);
  const [full, setFull] = React.useState(false);
  const [panel, setPanel] = React.useState(false); // contents + thumbnails drawer
  const [textView, setTextView] = React.useState(false); // accessible single-column view (WCAG 1.4.10 reflow)
  const [keysHelp, setKeysHelp] = React.useState(false);
  const panelBtn = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const touch = React.useRef<number | null>(null);
  const reduce = React.useRef(false);

  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)');
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => { setWide(mq.matches); reduce.current = rm.matches; };
    on(); mq.addEventListener('change', on);
    try { const s = Number(localStorage.getItem('waims_reader_scale')); if (s) setScale(s); } catch { /* ignore */ }
    return () => mq.removeEventListener('change', on);
  }, []);
  React.useEffect(() => { if (wide) setIdx((i) => i - (i % 2)); }, [wide]);

  const step = wide ? 2 : 1;
  const last = Math.max(0, pages.length - 1);
  const go = React.useCallback((to: number, dir?: 'next' | 'prev') => {
    const t = Math.min(Math.max(0, wide ? to - (to % 2) : to), wide ? last - (last % 2) : last);
    if (t === idx) return;
    if (reduce.current || !dir || !wide) { if (dir) pageTurn(); setIdx(t); return; }
    setTurning(dir); pageTurn();
    setTimeout(() => { setIdx(t); setTurning(null); }, 620);
  }, [idx, last, wide]);
  // Deep links (P2-T11): #p=<page number> opens that page; the address bar follows the reader (no history spam)
  const opened = React.useRef(false);
  React.useEffect(() => {
    if (opened.current || !pages.length) return;
    opened.current = true;
    const m = /(?:^|[#&])p=(\d{1,5})/.exec(window.location.hash);
    if (m) { const i = pages.findIndex((x) => x.n === Number(m[1])); if (i > 0) setIdx(wide ? i - (i % 2) : i); }
  }, [pages, wide]);
  React.useEffect(() => {
    const n = pages[idx]?.n;
    if (!opened.current || n == null) return;
    const url = `${window.location.pathname}${window.location.search}#p=${n}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, '', url);
  }, [idx, pages]);
  const next = () => go(idx + step, 'next');
  const prev = () => go(idx - step, 'prev');

  React.useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('input,textarea,[role=listbox]')) return;
      if (e.key === 'Escape') { if (panel) { setPanel(false); panelBtn.current?.focus(); } setKeysHelp(false); return; }
      if (panel || textView) return;
      if (e.key === 'c' || e.key === 'C') { setPanel(true); return; }
      if (e.key === '?') { setKeysHelp((v) => !v); return; }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
      if (e.key === 'Home') go(0); if (e.key === 'End') go(last);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const setFont = (s: number) => { setScale(s); try { localStorage.setItem('waims_reader_scale', String(s)); } catch { /* ignore */ } };
  const toggleFull = async () => {
    try { if (!document.fullscreenElement) { await root.current?.requestFullscreen(); setFull(true); } else { await document.exitFullscreen(); setFull(false); } } catch { /* unsupported */ }
  };

  const Page = ({ p, side }: { p?: FbPage; side: 'l' | 'r' | 'one' }) => p?.cover ? (
    <div data-page-index={pages.indexOf(p)} className={`relative h-full overflow-hidden bg-[#1C1C1C] ${side === 'l' ? 'rounded-l-[6px]' : side === 'r' ? 'rounded-r-[6px]' : 'rounded-[6px]'}`}>
      <img src={p.cover} alt={`Cover of ${title}`} className="h-full w-full object-cover" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 to-transparent" />
    </div>
  ) : (
    <div data-page-index={p ? pages.indexOf(p) : undefined} className={`relative flex h-full flex-col overflow-hidden bg-[#FFFDF8] px-8 pb-6 pt-5 ${side === 'l' ? 'rounded-l-[6px] shadow-[inset_-18px_0_24px_-20px_rgba(0,0,0,.25)]' : side === 'r' ? 'rounded-r-[6px] shadow-[inset_18px_0_24px_-20px_rgba(0,0,0,.25)]' : 'rounded-[6px]'}`}>
      {p ? <>
        <div className="mb-3 truncate text-center text-[10.5px] uppercase tracking-[.14em] text-[#5A5A5A]">{p.chapterStart ? ' ' : p.header}</div>
        <div className="waims-prose waims-page min-h-0 flex-1 overflow-y-auto" style={{ fontSize: `${15 * scale}px` }} dangerouslySetInnerHTML={{ __html: p.html }} />
        <div className="mt-3 text-center text-[11px] tabular-nums text-[#5A5A5A]">{p.label}</div>
      </> : <div className="flex-1" />}
    </div>
  );

  // Fit text to the page: shrink the font step by step (to 78% of the chosen size) if a page overflows
  React.useLayoutEffect(() => {
    root.current?.querySelectorAll<HTMLElement>('.waims-page').forEach((el) => {
      let size = 15 * scale; el.style.fontSize = `${size}px`;
      while (el.scrollHeight > el.clientHeight + 1 && size > 15 * scale * 0.78) { size -= 0.5; el.style.fontSize = `${size}px`; }
    });
  });

  const read = useReadAlong({ root, pageCount: pages.length, firstVisible: idx, perSpread: wide ? 2 : 1, goTo: (i) => go(i, i > idx ? 'next' : 'prev') });

  const left = pages[idx], right = wide ? pages[idx + 1] : undefined;
  const pct = pages.length ? Math.round(((idx + (wide ? 2 : 1)) / pages.length) * 100) : 0;
  const curChapter = [...toc].reverse().find((c) => c.page <= (left?.n ?? 1));

  return (
    <div ref={root} className={`grid gap-3 ${full ? 'h-screen content-center bg-[#1B1B1C] p-6' : ''}`}>
      <div className="p-glass relative z-30 flex flex-wrap items-center gap-2 rounded-[12px] px-3 py-2">
        <b className="mr-2 truncate text-[13.5px] text-ink">{title || 'Untitled'}</b>
        {toc.length > 1 && <div className="w-56"><Dropdown aria-label="Jump to chapter" value={String(curChapter?.page ?? 1)} onChange={(v) => go(Number(v) - 1 + shift)} options={toc.map((c) => ({ value: String(c.page), label: c.title }))} /></div>}
        {read.supported && (
          <span className="flex items-center gap-1.5">
            <button type="button" onClick={read.toggle} aria-pressed={read.playing} className={`p-btn slim ${read.playing ? 'primary' : ''}`}>
              {read.playing ? <><Pause size={14} aria-hidden="true" />Pause</> : <><Headphones size={14} aria-hidden="true" />Listen</>}
            </button>
            <div className="w-[84px] shrink-0"><Dropdown aria-label="Reading speed" value={String(read.rate)} onChange={(v) => read.setRate(Number(v))} className="!min-w-0 w-full" options={[0.75, 1, 1.25, 1.5].map((r) => ({ value: String(r), label: `${r}×` }))} /></div>
            {read.voices.length > 1 && <div className="hidden w-[170px] md:block"><Dropdown aria-label="Voice" value={read.voice} onChange={read.setVoice} options={read.voices.map((v) => ({ value: v.name, label: `${v.name.replace(/^Microsoft |^Google /, '').replace(/ Online.*$/, '').slice(0, 22)} · ${v.lang}` }))} /></div>}
          </span>
        )}
        {actions}
        <button ref={panelBtn} type="button" className="p-btn slim" onClick={() => setPanel(true)} aria-expanded={panel} aria-controls="reader-contents"><ListTree size={14} aria-hidden="true" />Contents</button>
        <button type="button" className={`p-btn slim ${textView ? 'primary' : ''}`} onClick={() => setTextView((v) => !v)} aria-pressed={textView}>
          {textView ? <><BookOpen size={14} aria-hidden="true" />Book view</> : <><AlignLeft size={14} aria-hidden="true" />Text view</>}
        </button>
        <span className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setKeysHelp((v) => !v)} aria-pressed={keysHelp} aria-label="Keyboard shortcuts" className="grid h-7 w-7 place-items-center rounded-[6px] text-ink-2 hover:bg-[var(--p-surface-2)]"><Keyboard size={15} aria-hidden="true" /></button>
          <Type size={14} className="text-ink-2" aria-hidden="true" />
          {[0.9, 1, 1.15, 1.3].map((s) => <button key={s} type="button" onClick={() => setFont(s)} aria-pressed={scale === s} aria-label={`Text size ${Math.round(s * 100)}%`} className={`h-7 min-w-7 rounded-[6px] px-1.5 text-[12px] ${scale === s ? 'bg-ink text-white' : 'text-ink-2 hover:bg-[var(--p-surface-2)]'}`} style={{ fontSize: `${10 + s * 3}px` }}>A</button>)}
          <button type="button" onClick={toggleFull} className="ml-1 grid h-7 w-7 place-items-center rounded-[6px] text-ink-2 hover:bg-[var(--p-surface-2)]" aria-label={full ? 'Exit full screen' : 'Full screen'}>{full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
        </span>
      </div>

      {keysHelp && (
        <div className="p-glass mx-auto w-full max-w-[1040px] rounded-[12px] px-4 py-3 text-[12.5px]" role="note" aria-label="Keyboard shortcuts">
          <b className="mr-2">Keyboard:</b>
          <kbd>←</kbd>/<kbd>→</kbd> turn page · <kbd>Home</kbd>/<kbd>End</kbd> first/last · <kbd>C</kbd> contents · <kbd>?</kbd> this help · <kbd>Esc</kbd> close
        </div>
      )}

      {textView ? (
        <article className="mx-auto w-full max-w-[72ch] rounded-[12px] bg-[#FFFDF8] px-5 py-8 text-[#1A1A1A] shadow-[0_0_0_1px_rgba(0,0,0,.06)] sm:px-10" aria-label={`${title}, text view`} lang={undefined}>
          <h2 className="mb-6 text-[24px] font-semibold">{title}</h2>
          {inputPages.map((p) => (
            <section key={p.n} aria-label={`Page ${p.label}`} className="mb-6">
              <div className="waims-prose" style={{ fontSize: `${17 * scale}px` }} dangerouslySetInnerHTML={{ __html: p.html }} />
              <div className="mt-2 text-right text-[11px] text-[#5A5A5A]" aria-hidden="true">{p.label}</div>
            </section>
          ))}
        </article>
      ) : (<>
      <div className="relative mx-auto w-full" style={{ maxWidth: wide ? 1040 : 520, perspective: '2200px' }}
        onTouchStart={(e) => { touch.current = e.touches[0]!.clientX; }}
        onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s == null) return; const d = e.changedTouches[0]!.clientX - s; if (d < -40) next(); if (d > 40) prev(); }}>
        <div className={`relative grid ${wide ? 'grid-cols-2' : 'grid-cols-1'} aspect-[1.333] rounded-[8px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.45),0_0_0_1px_rgba(0,0,0,.06)] ${wide ? '' : '!aspect-[0.667]'}`} aria-label={`Page ${left?.label ?? ''}${right ? ` and ${right.label}` : ''} of ${pages.length}`}>
          <span role="status" className="sr-only">{`Page ${left?.label ?? ''}${right ? ` and ${right.label}` : ''} of ${pages.length}`}</span>
          <Page p={turning === 'prev' ? pages[idx - 2] : left} side={wide ? 'l' : 'one'} />
          {wide && <Page p={turning === 'next' ? pages[idx + 3] : right} side="r" />}
          {turning && wide && <span className={`pointer-events-none absolute inset-y-0 w-1/2 ${turning === 'next' ? 'left-1/2' : 'left-0 [transform:scaleX(-1)]'}`}><span className="waims-under-shade" /></span>}
          {wide && <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/10" aria-hidden="true" />}

          {turning && wide && (
            <div className="absolute inset-y-0 w-1/2 [transform-style:preserve-3d]" style={{
              left: '50%', transformOrigin: 'left center',
              animation: `${turning === 'next' ? 'waims-turn-next' : 'waims-turn-prev'} 620ms cubic-bezier(.36,.07,.19,.97) forwards`,
            }} aria-hidden="true">
              <div className="absolute inset-0 [backface-visibility:hidden]"><Page p={turning === 'next' ? right : pages[idx - 1]} side="r" /><span className="waims-leaf-shade" /></div>
              <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]"><Page p={turning === 'next' ? pages[idx + 2] : left} side="l" /><span className="waims-leaf-shade [transform:scaleX(-1)]" /></div>
            </div>
          )}
        </div>

        <button type="button" onClick={prev} disabled={idx === 0} aria-hidden={idx === 0 || undefined} tabIndex={idx === 0 ? -1 : undefined} aria-label="Previous page" className="p-glass absolute left-0 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-ink transition hover:scale-105 disabled:opacity-0"><ChevronLeft size={18} /></button>
        <button type="button" onClick={next} disabled={idx + step > last} aria-hidden={idx + step > last || undefined} tabIndex={idx + step > last ? -1 : undefined} aria-label="Next page" className="p-glass absolute right-0 top-1/2 grid h-10 w-10 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full text-ink transition hover:scale-105 disabled:opacity-0"><ChevronRight size={18} /></button>
      </div>

      <div className="mx-auto flex w-full max-w-[1040px] items-center gap-3 text-[12px] text-ink-2">
        <span className="tabular-nums">{left?.label ?? 0}{right ? `–${right.label}` : ''} / {pages.length}</span>
        <input type="range" min={0} max={last} value={idx} onChange={(e) => go(Number(e.target.value))} aria-label="Go to page" aria-valuetext={`Page ${idx + 1} of ${last + 1}`} className="flex-1 accent-[var(--p-accent)]" />
        <span className="tabular-nums">{Math.min(pct, 100)}%</span>
      </div>
      </>)}

      {panel && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35" onClick={(e) => { if (e.target === e.currentTarget) { setPanel(false); panelBtn.current?.focus(); } }}>
          <div ref={panelRef} id="reader-contents" role="dialog" aria-modal="true" aria-label="Contents" className="reader-panel p-glass flex h-full w-full max-w-[400px] flex-col rounded-none sm:rounded-l-[16px]"
            onKeyDown={(e) => {
              if (e.key !== 'Tab') return;
              const f = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button') ?? []);
              if (!f.length) return;
              if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1]!.focus(); }
              else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0]!.focus(); }
            }}>
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <b className="text-[15px]">Contents</b>
              <button type="button" autoFocus onClick={() => { setPanel(false); panelBtn.current?.focus(); }} aria-label="Close contents" className="grid h-9 w-9 place-items-center rounded-[8px] hover:bg-[var(--p-surface-2)]"><X size={17} aria-hidden="true" /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
              {toc.length > 0 && (
                <nav aria-label="Chapters" className="mb-4">
                  <h3 className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-2">Chapters</h3>
                  <ol className="m-0 grid list-none gap-0.5 p-0">
                    {toc.map((c) => {
                      const on = curChapter?.page === c.page;
                      return (
                        <li key={`${c.page}-${c.title}`}>
                          <button type="button" aria-current={on ? 'true' : undefined} onClick={() => { go(c.page - 1 + shift); setPanel(false); }}
                            className={`flex w-full items-baseline gap-3 rounded-[8px] px-2 py-2 text-left text-[13.5px] transition hover:bg-[var(--p-surface-2)] ${on ? 'bg-[var(--p-surface-2)] font-semibold' : ''}`}>
                            <span className="min-w-0 flex-1 truncate">{c.title}</span><span className="tabular-nums text-[12px] text-ink-2">{c.page}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </nav>
              )}
              <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-2">Pages</h3>
              <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
                {pages.map((p, i) => {
                  const here = i === idx || (wide && i === idx + 1);
                  const snippet = p.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
                  return (
                    <li key={`${p.n}-${i}`}>
                      <button type="button" onClick={() => { go(i); setPanel(false); }} aria-current={here ? 'page' : undefined} aria-label={p.cover ? 'Cover' : `Page ${p.label}`}
                        className={`reader-thumb ${here ? 'on' : ''}`}>
                        {p.cover ? <img src={p.cover} alt="" className="h-full w-full object-cover" /> : <span className="snip" aria-hidden="true">{snippet}</span>}
                        <span className="lbl">{p.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
