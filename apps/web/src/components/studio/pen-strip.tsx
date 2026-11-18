'use client';

import * as React from 'react';
import { getStroke } from 'perfect-freehand';
import { Check, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { recognize, warmUp, type Pt } from './handwriting';
import { penDown, penMove, penUp } from './sounds';

/*
 * Pen writing strip (like a phone/iPad handwriting keyboard). Write a word or a line on the
 * ruled strip; after a short pause it is recognised on the device and inserted at the text
 * cursor, in the page's handwriting font and ink. One text layer, so Enter and wrapping
 * behave normally. "Insert now" skips the wait; "Undo" removes the last insert.
 */
const PAUSE_MS = 1100;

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

export function PenStrip({ ink, onText, onUndo }: { ink: string; onText: (t: string) => void; onUndo: () => void }) {
  const svg = React.useRef<SVGSVGElement>(null);
  const [strokes, setStrokes] = React.useState<{ pts: Pt[]; pen: boolean }[]>([]);
  const [live, setLive] = React.useState<{ pts: Pt[]; pen: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [model, setModel] = React.useState<'idle' | 'loading' | 'ready'>('idle');
  const [last, setLast] = React.useState('');
  const [error, setError] = React.useState('');
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const sawPen = React.useRef(false);
  const latest = React.useRef(strokes); latest.current = strokes;

  React.useEffect(() => { warmUp((s) => setModel(s)); return () => clearTimeout(timer.current); }, []);

  const at = (e: PointerEvent | React.PointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 0.5 : e.pressure || 0.5];
  };

  const commit = React.useCallback(async () => {
    const all = latest.current;
    if (!all.length) return;
    const outlines = all.map((s) => outline(s.pts, s.pen));
    const xs = all.flatMap((s) => s.pts.map((p) => p[0])), ys = all.flatMap((s) => s.pts.map((p) => p[1]));
    const bbox = { x: Math.min(...xs) - 4, y: Math.min(...ys) - 4, w: Math.max(...xs) - Math.min(...xs) + 8, h: Math.max(...ys) - Math.min(...ys) + 8 };
    setBusy(true); setError('');
    try {
      const text = await recognize(all.map((s) => s.pts), outlines.map((o) => new Path2D(svgPath(o))), bbox, setModel);
      if (text) { onText(text); setLast(text); } else setError('Could not read that. Try writing a little larger.');
      setStrokes([]);
    } catch {
      setError('Handwriting recognition could not start. Check your connection for the one-time model download.');
    } finally { setBusy(false); }
  }, [onText]);

  const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(() => void commit(), PAUSE_MS); };

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'pen') sawPen.current = true;
    if (e.pointerType === 'touch' && sawPen.current) return; // palm guard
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
    penMove(Math.hypot(b[0] - a[0], b[1] - a[1]), b[2]);
    setLive({ ...live, pts: [...live.pts, ...pts] });
  };
  const up = () => {
    penUp();
    if (!live) return;
    const s = live.pts.length > 1 ? live : { ...live, pts: [...live.pts, [live.pts[0]![0] + 0.6, live.pts[0]![1] + 0.6, live.pts[0]![2]] as Pt] };
    setStrokes((x) => [...x, s]); setLive(null); schedule();
  };

  return (
    <div className="sticky bottom-3 z-20 mt-4 grid gap-1.5">
      <div className="p-glass overflow-hidden rounded-[14px] border border-[var(--p-border)] shadow-[0_18px_40px_-24px_rgba(0,0,0,.45)]">
        <svg ref={svg} role="img" aria-label="Writing area: write a word or line here with a pen, finger or mouse" width="100%" height={128}
          className="block cursor-crosshair bg-[#FFFDF8]" style={{ touchAction: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <line x1="0" x2="100%" y1="88" y2="88" stroke="rgba(37,99,235,.28)" strokeWidth="1" />
          <line x1="0" x2="100%" y1="40" y2="40" stroke="rgba(37,99,235,.10)" strokeDasharray="4 6" strokeWidth="1" />
          {strokes.map((s, i) => <path key={i} d={svgPath(outline(s.pts, s.pen))} fill={ink} opacity={busy ? 0.45 : 0.95} className="transition-opacity" />)}
          {live && <path d={svgPath(outline(live.pts, live.pen))} fill={ink} opacity={0.95} />}
          {!strokes.length && !live && <text x="50%" y="74" textAnchor="middle" fill="#A1A1AA" fontSize="15" style={{ fontFamily: 'var(--font-hand), cursive' }}>Write here… it becomes text when you pause</text>}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1 text-[12px] text-ink-2">
        <span role="status" aria-live="polite" className="flex items-center gap-1.5">
          {busy ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />{model === 'loading' ? 'Getting handwriting ready (one-time download)…' : 'Reading your handwriting…'}</>
            : error ? <span className="text-danger">{error}</span>
            : last ? <>Added “<b className="text-ink">{last}</b>”</>
            : model === 'loading' ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Preparing handwriting recognition…</>
            : 'Tap the page to choose where text goes.'}
        </span>
        <span className="ml-auto flex gap-1.5">
          {last && !busy && <button type="button" className="p-btn plain slim" onClick={() => { onUndo(); setLast(''); }}><RotateCcw size={13} aria-hidden="true" />Undo</button>}
          {strokes.length > 0 && !busy && <button type="button" className="p-btn plain slim" onClick={() => { clearTimeout(timer.current); setStrokes([]); }}><Trash2 size={13} aria-hidden="true" />Clear</button>}
          {strokes.length > 0 && !busy && <button type="button" className="p-btn slim" onClick={() => { clearTimeout(timer.current); void commit(); }}><Check size={13} aria-hidden="true" />Insert now</button>}
        </span>
      </div>
    </div>
  );
}
