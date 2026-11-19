'use client';

import * as React from 'react';
import { getStroke } from 'perfect-freehand';
import { Check, Loader2, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { canReadHindiOnDevice, recognize, warmUp, type Pt } from './handwriting';
import { penDown, penMove, penUp } from './sounds';
import { recognizeWordsAction, type WordGuess } from '../../app/studio/handwriting-actions';

/*
 * Pen strip v2 (P2-T27). Write a word or a line; after a short pause the ink is split into words
 * and read (server engine: Hindi + English with top-3 suggestions; on-device fallback when it is
 * offline). Words appear as chips in a suggestion bar like a phone keyboard: tap a chip to pick
 * another reading or the Devanagari spelling. Insert with the button, Enter, or by writing the
 * next word. Undo removes the last insert.
 */
const PAUSE_MS = 1000;
type Hint = 'auto' | 'hi' | 'en';
type Stroke = { pts: Pt[]; pen: boolean };
type Box = { x: number; y: number; w: number; h: number };
interface Word { id: string; strokes: Stroke[]; box: Box; options: string[]; chosen: string; script: 'hi' | 'en'; low: boolean }

function svgPath(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d = stroke.reduce<(string | number)[]>((acc, [x0, y0], i, arr) => {
    const [x1, y1] = arr[(i + 1) % arr.length]!;
    acc.push(x0!.toFixed(1), y0!.toFixed(1), ((x0! + x1!) / 2).toFixed(1), ((y0! + y1!) / 2).toFixed(1));
    return acc;
  }, ['M', ...stroke[0]!.map((n) => n.toFixed(1)), 'Q']);
  return d.join(' ') + ' Z';
}
const outline = (pts: Pt[], pen: boolean) => getStroke(pts, { size: 3.4, thinning: 0.55, smoothing: 0.6, streamline: 0.45, simulatePressure: !pen, last: true });
const boxOf = (ss: Stroke[]): Box => {
  const xs = ss.flatMap((s) => s.pts.map((p) => p[0])), ys = ss.flatMap((s) => s.pts.map((p) => p[1]));
  return { x: Math.min(...xs) - 4, y: Math.min(...ys) - 4, w: Math.max(...xs) - Math.min(...xs) + 8, h: Math.max(...ys) - Math.min(...ys) + 8 };
};

/** Split strokes into words by horizontal gaps (a gap wider than ~⅓ of the writing height starts a new word). */
function segment(strokes: Stroke[]): Stroke[][] {
  const items = strokes.map((s) => ({ s, b: boxOf([s]) })).sort((a, b) => a.b.x - b.b.x);
  const hs = items.map((i) => i.b.h).sort((a, b) => a - b);
  const gap = Math.max(14, (hs[Math.floor(hs.length / 2)] ?? 40) * 0.38);
  const groups: { ss: Stroke[]; right: number }[] = [];
  for (const { s, b } of items) {
    const g = groups[groups.length - 1];
    if (g && b.x <= g.right + gap) { g.ss.push(s); g.right = Math.max(g.right, b.x + b.w); } else groups.push({ ss: [s], right: b.x + b.w });
  }
  return groups.map((g) => g.ss);
}

/** Word crop as a PNG (black ink on white, 64 px high) for the recognition engine. */
function cropPng(ss: Stroke[]): string {
  const b = boxOf(ss); const H = 64; const k = H / Math.max(24, b.h); const W = Math.max(16, Math.round(b.w * k));
  const c = document.createElement('canvas'); c.width = W + 16; c.height = H + 16;
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.translate(8, 8); x.scale(k, k); x.translate(-b.x, -b.y); x.fillStyle = '#000';
  for (const s of ss) x.fill(new Path2D(svgPath(outline(s.pts, s.pen))));
  return c.toDataURL('image/png');
}

/** The writer's own ink as a transparent PNG (2× for sharp text), trimmed to the line. */
function inkPng(ss: Stroke[], color: string): string {
  const b = boxOf(ss); const k = 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(b.w * k); c.height = Math.ceil(b.h * k);
  const x = c.getContext('2d')!; x.scale(k, k); x.translate(-b.x, -b.y); x.fillStyle = color;
  for (const s of ss) x.fill(new Path2D(svgPath(outline(s.pts, s.pen))));
  return c.toDataURL('image/png');
}

export function PenStrip({ ink, onText, onInk, onUndo }: { ink: string; onText: (t: string) => void; onInk?: (png: string) => void; onUndo: () => void }) {
  const svg = React.useRef<SVGSVGElement>(null);
  const [strokes, setStrokes] = React.useState<Stroke[]>([]);
  const [live, setLive] = React.useState<Stroke | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [model, setModel] = React.useState<'idle' | 'loading' | 'ready'>('idle');
  const [words, setWords] = React.useState<Word[] | null>(null);
  const [openWord, setOpenWord] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [engine, setEngine] = React.useState<'server' | 'device' | null>(null);
  const [hint, setHint] = React.useState<Hint>('auto');
  const [keepInk, setKeepInk] = React.useState(false); // place the handwriting itself on the page
  const [last, setLast] = React.useState('');
  const [error, setError] = React.useState('');
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const sawPen = React.useRef(false);
  const latest = React.useRef(strokes); latest.current = strokes;
  const wordsRef = React.useRef(words); wordsRef.current = words;

  React.useEffect(() => { warmUp((s) => setModel(s)); return () => clearTimeout(timer.current); }, []);

  const insert = React.useCallback(() => {
    const w = wordsRef.current;
    if (!w?.length) return;
    const text = w.map((x) => x.chosen).filter(Boolean).join(' ');
    if (text) { onText(text); setLast(text); }
    setWords(null); setOpenWord(null); setEditing(null);
  }, [onText]);

  // Enter inserts the suggestion bar; Escape dismisses it.
  React.useEffect(() => {
    if (!words) return;
    const k = (e: KeyboardEvent) => { if (editing) return; if (e.key === 'Enter') { e.preventDefault(); insert(); } else if (e.key === 'Escape') { setWords(null); setOpenWord(null); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [words, editing, insert]);

  const at = (e: PointerEvent | React.PointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 0.5 : e.pressure || 0.5];
  };

  const read = React.useCallback(async () => {
    const all = latest.current;
    if (!all.length) return;
    if (keepInk && onInk) { onInk(inkPng(all, ink)); setLast('handwriting'); setStrokes([]); return; }
    const groups = segment(all);
    setBusy(true); setError('');
    try {
      const ids = groups.map((_, i) => `w${i + 1}`);
      const server = await recognizeWordsAction(groups.map((g, i) => ({ id: ids[i]!, png: cropPng(g) })), hint).catch(() => null);
      let out: Word[];
      if (server && server.length) {
        setEngine('server');
        out = groups.map((g, i) => {
          const s: WordGuess | undefined = server.find((w) => w.wordId === ids[i]);
          const wantHindi = hint === 'hi' && s?.script === 'en' && s.devanagari[0];
          const options = [...new Set([...(wantHindi ? [s!.devanagari[0]!] : []), s?.best ?? '', ...(s?.candidates.map((c) => c.text) ?? []), ...(s?.devanagari ?? [])].filter(Boolean))].slice(0, 6);
          return { id: ids[i]!, strokes: g, box: boxOf(g), options, chosen: options[0] ?? '', script: wantHindi ? 'hi' : s?.script ?? 'en', low: (s?.confidence ?? 0) < 0.55 };
        });
      } else {
        setEngine('device');
        const lang = hint === 'hi' ? 'hi' : 'en';
        if (lang === 'hi' && !(await canReadHindiOnDevice())) {
          // Hindi needs the WAIMS handwriting service; never insert an English guess for Hindi ink
          setError('hindi-offline');
          return;
        }
        // One pass for the whole line (much faster than word by word), then one chip per word
        const raw = await recognize(all.map((s) => s.pts), all.map((s) => new Path2D(svgPath(outline(s.pts, s.pen)))), boxOf(all), setModel, lang);
        const tokens = raw.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)); // drop symbol-only guesses like "#" or quotes
        out = tokens.map((t, i) => ({ id: `w${i + 1}`, strokes: [], box: boxOf(all), options: [t], chosen: t, script: /[ऀ-ॿ]/.test(t) ? 'hi' as const : 'en' as const, low: false }));
      }
      if (out.every((w) => !w.chosen)) {
        setError(hint === 'en' ? 'Could not read that. Try writing a little larger.' : 'Could not read that. If you wrote in Hindi, the handwriting service is offline right now; English works on this device.');
        setWords(null); return;
      }
      setWords(out.filter((w) => w.chosen));
      setStrokes([]);
    } catch {
      setError('Handwriting recognition could not start. Check your connection for the one-time model download.');
    } finally { setBusy(false); }
  }, [hint, keepInk, onInk, ink]);

  const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(() => void read(), PAUSE_MS); };

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'pen') sawPen.current = true;
    if (e.pointerType === 'touch' && sawPen.current) return; // palm guard
    if (wordsRef.current) insert(); // writing the next word accepts the current suggestions
    e.currentTarget.setPointerCapture(e.pointerId);
    clearTimeout(timer.current);
    setLive({ pts: [at(e)], pen: e.pointerType === 'pen' });
    penDown();
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!live) return;
    const evs = (e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) as PointerEvent[];
    const pts = evs.map(at);
    const a = live.pts[live.pts.length - 1]!, b = pts[pts.length - 1]!;
    penMove(b[0] - a[0], b[1] - a[1], b[2]);
    setLive({ ...live, pts: [...live.pts, ...pts] });
  };
  const up = () => {
    penUp();
    if (!live) return;
    const s = live.pts.length > 1 ? live : { ...live, pts: [...live.pts, [live.pts[0]![0] + 0.6, live.pts[0]![1] + 0.6, live.pts[0]![2]] as Pt] };
    setStrokes((x) => [...x, s]); setLive(null); schedule();
  };
  const choose = (id: string, text: string) => { setWords((ws) => ws?.map((w) => (w.id === id ? { ...w, chosen: text, low: false } : w)) ?? null); setOpenWord(null); };
  const removeWord = (id: string) => setWords((ws) => { const n = ws?.filter((w) => w.id !== id) ?? []; return n.length ? n : null; });

  return (
    <div className="sticky bottom-3 z-20 mt-4 grid gap-1.5">
      {/* Suggestion bar */}
      {words && (
        <div className="p-glass flex flex-wrap items-center gap-1.5 rounded-[14px] border border-[var(--p-border)] px-2 py-1.5 shadow-[0_12px_30px_-20px_rgba(0,0,0,.45)]" role="toolbar" aria-label="Recognised words">
          {words.map((w) => (
            <span key={w.id} className="relative">
              {editing === w.id ? (
                <input autoFocus defaultValue={w.chosen} aria-label="Correct this word" className="p-input !h-8 w-[140px]"
                  onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { choose(w.id, (e.target as HTMLInputElement).value.trim()); setEditing(null); } if (e.key === 'Escape') setEditing(null); }}
                  onBlur={(e) => { choose(w.id, e.target.value.trim()); setEditing(null); }} />
              ) : (
                <button type="button" aria-haspopup="menu" aria-expanded={openWord === w.id} onClick={() => setOpenWord(openWord === w.id ? null : w.id)}
                  className={`h-8 rounded-[9px] px-2.5 text-[15px] transition-all hover:-translate-y-px ${w.low ? 'bg-[#FFFBEB] ring-1 ring-[#F59E0B]/50' : 'bg-accent-soft'} ${openWord === w.id ? 'ring-2 ring-accent' : ''}`}
                  style={{ color: ink, fontFamily: w.script === 'hi' ? "'Noto Sans Devanagari', 'Mangal', sans-serif" : undefined }}>
                  {w.chosen || '?'}
                </button>
              )}
              {openWord === w.id && (
                <div role="menu" className="absolute bottom-10 left-0 z-30 grid min-w-[180px] gap-0.5 p-popover p-1">
                  {w.options.filter((o) => o !== w.chosen).map((o) => (
                    <button key={o} type="button" role="menuitem" onClick={() => choose(w.id, o)} className="rounded-[8px] px-2.5 py-1.5 text-left text-[14px] text-ink hover:bg-[var(--p-hover)]">{o}<span className="ml-2 text-[11px] text-ink-2">{/[ऀ-ॿ]/.test(o) ? 'हिन्दी' : 'English'}</span></button>
                  ))}
                  <button type="button" role="menuitem" onClick={() => { setEditing(w.id); setOpenWord(null); }} className="flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-left text-[12.5px] text-ink-2 hover:bg-[var(--p-hover)]"><Pencil size={12} aria-hidden="true" />Type it instead</button>
                  <button type="button" role="menuitem" onClick={() => { removeWord(w.id); setOpenWord(null); }} className="flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-left text-[12.5px] text-ink-2 hover:bg-[var(--p-hover)]"><X size={12} aria-hidden="true" />Remove word</button>
                </div>
              )}
            </span>
          ))}
          <span className="ml-auto flex items-center gap-1.5">
            <span className="hidden text-[11px] text-ink-2 sm:inline">{engine === 'server' ? 'Tap a word for other readings' : 'Read on this device'}</span>
            <button type="button" className="p-btn primary slim" onClick={insert}><Check size={13} aria-hidden="true" />Insert</button>
          </span>
        </div>
      )}

      <div className="p-glass overflow-hidden rounded-[14px] border border-[var(--p-border)] shadow-[0_18px_40px_-24px_rgba(0,0,0,.45)]">
        <svg ref={svg} role="img" aria-label="Writing area: write a word or line here with a pen, finger or mouse" width="100%" height={128}
          className="block cursor-crosshair bg-[#FFFDF8]" style={{ touchAction: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <line x1="0" x2="100%" y1="88" y2="88" stroke="rgba(37,99,235,.28)" strokeWidth="1" />
          <line x1="0" x2="100%" y1="40" y2="40" stroke="rgba(37,99,235,.10)" strokeDasharray="4 6" strokeWidth="1" />
          {busy && segment(strokes).map((g, i) => { const b = boxOf(g); return <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill="rgba(59,91,219,.06)" stroke="rgba(59,91,219,.35)" strokeDasharray="3 4" />; })}
          {strokes.map((s, i) => <path key={i} d={svgPath(outline(s.pts, s.pen))} fill={ink} opacity={busy ? 0.45 : 0.95} className="transition-opacity" />)}
          {live && <path d={svgPath(outline(live.pts, live.pen))} fill={ink} opacity={0.95} />}
          {!strokes.length && !live && <text x="50%" y="74" textAnchor="middle" fill="#A1A1AA" fontSize="15" style={{ fontFamily: 'var(--font-hand), cursive' }}>{hint === 'hi' ? 'यहाँ लिखें… रुकने पर शब्द बन जाएँगे' : 'Write here… words appear when you pause'}</text>}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-1 text-[12px] text-ink-2">
        {!keepInk && <div className="grid grid-cols-3 gap-0.5 rounded-[8px] bg-[var(--p-surface-2)] p-0.5" role="radiogroup" aria-label="Handwriting language">
          {([['auto', 'Auto'], ['hi', 'हिन्दी'], ['en', 'English']] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={hint === k} onClick={() => { setHint(k); if (k === 'hi' && onInk) setKeepInk(true); }} className={`rounded-[6px] px-2 py-0.5 text-[12px] transition-all ${hint === k ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2'}`}>{l}</button>
          ))}
        </div>}
        {onInk && (
          <div className="grid grid-cols-2 gap-0.5 rounded-[8px] bg-[var(--p-surface-2)] p-0.5" role="radiogroup" aria-label="What to place on the page">
            {([[false, 'Text'], [true, 'Handwriting']] as const).map(([v, l]) => (
              <button key={l} type="button" role="radio" aria-checked={keepInk === v} onClick={() => setKeepInk(v)} className={`rounded-[6px] px-2 py-0.5 text-[12px] transition-all ${keepInk === v ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2'}`}>{l}</button>
            ))}
          </div>
        )}
        <span role="status" aria-live="polite" className="flex items-center gap-1.5">
          {busy ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />{model === 'loading' ? 'Getting handwriting ready (one-time download)…' : 'Reading your handwriting…'}</>
            : error === 'hindi-offline' ? <span className="text-ink">Reading Hindi needs the handwriting service (offline now). <button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => { setKeepInk(true); setError(''); if (onInk && latest.current.length) { onInk(inkPng(latest.current, ink)); setLast('handwriting'); setStrokes([]); } }}>Keep it as handwriting</button></span>
            : error ? <span className="text-danger">{error}</span>
            : words ? <>Check the words, then press <b className="text-ink">Enter</b> or keep writing</>
            : keepInk && hint === 'hi' && !last ? <>Hindi is kept in your own handwriting. Typed Hindi from handwriting is coming soon.</>
            : last === 'handwriting' ? <>Added your handwriting to the page</>
            : last ? <>Added “<b className="text-ink">{last}</b>”</>
            : model === 'loading' ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Preparing handwriting recognition…</>
            : 'Tap the page to choose where text goes.'}
        </span>
        <span className="ml-auto flex gap-1.5">
          {last && !busy && !words && <button type="button" className="p-btn plain slim" onClick={() => { onUndo(); setLast(''); }}><RotateCcw size={13} aria-hidden="true" />Undo</button>}
          {strokes.length > 0 && !busy && <button type="button" className="p-btn plain slim" onClick={() => { clearTimeout(timer.current); setStrokes([]); }}><Trash2 size={13} aria-hidden="true" />Clear</button>}
          {strokes.length > 0 && !busy && <button type="button" className="p-btn slim" onClick={() => { clearTimeout(timer.current); void read(); }}><Check size={13} aria-hidden="true" />Read now</button>}
        </span>
      </div>
    </div>
  );
}
