'use client';

import * as React from 'react';
import { getStroke } from 'perfect-freehand';
import { penStroke } from './sounds';

/*
 * Pen mode: write directly on the ruled paper with a pen tablet, stylus, finger or mouse.
 * - Pressure-sensitive ball-pen strokes (perfect-freehand, MIT); vectors, sharp at any zoom.
 * - Auto-arrange: when you pause on a line, that line settles onto its ruled line.
 * - Arrange by hand: "Move" drags a whole written line; it snaps to the nearest rule on release.
 * - Eraser removes strokes it touches. Palm guard: once a pen is used, touches are ignored.
 */
export interface InkStroke { id: string; pts: [number, number, number][]; color: string; w: number; pen: boolean }
export type InkTool = 'pen' | 'erase' | 'move';

export const LINE = 34;                 // must match the ruled paper (.font-hand line-height)
const RULE = (band: number) => 35 + band * LINE; // y of the rule under band k
const bandOf = (y: number) => Math.max(0, Math.floor((y - 1) / LINE));

function pathOf(s: InkStroke): string {
  const pts = getStroke(s.pts, { size: s.w, thinning: 0.55, smoothing: 0.6, streamline: 0.45, simulatePressure: !s.pen, last: true });
  if (!pts.length) return '';
  const d = pts.reduce<(string | number)[]>((acc, [x0, y0], i, arr) => {
    const [x1, y1] = arr[(i + 1) % arr.length]!;
    acc.push(x0!.toFixed(1), y0!.toFixed(1), ((x0! + x1!) / 2).toFixed(1), ((y0! + y1!) / 2).toFixed(1));
    return acc;
  }, ['M', ...pts[0]!.map((n) => n.toFixed(1)), 'Q']);
  return d.join(' ') + ' Z';
}

const midY = (s: InkStroke) => { const ys = s.pts.map((p) => p[1]).sort((a, b) => a - b); return ys[Math.floor(ys.length / 2)] ?? 0; };
const shift = (s: InkStroke, dx: number, dy: number): InkStroke => ({ ...s, pts: s.pts.map(([x, y, p]) => [x + dx, y + dy, p]) });

/** Settle the strokes of one band so their middle sits just above the rule. */
function settle(strokes: InkStroke[], band: number): InkStroke[] {
  const inBand = strokes.filter((s) => bandOf(midY(s)) === band);
  if (!inBand.length) return strokes;
  const mids = inBand.map(midY).sort((a, b) => a - b);
  const median = mids[Math.floor(mids.length / 2)]!;
  const dy = RULE(band) - 11 - median;
  if (Math.abs(dy) < 1) return strokes;
  const ids = new Set(inBand.map((s) => s.id));
  return strokes.map((s) => (ids.has(s.id) ? shift(s, 0, dy) : s));
}

export function InkPad({ strokes, onChange, tool, color, width, showRules }: { strokes: InkStroke[]; onChange: (s: InkStroke[]) => void; tool: InkTool; color: string; width: number; showRules: boolean }) {
  const svg = React.useRef<SVGSVGElement>(null);
  const [live, setLive] = React.useState<InkStroke | null>(null);
  const [drag, setDrag] = React.useState<{ ids: Set<string>; x: number; y: number; dx: number; dy: number } | null>(null);
  const sawPen = React.useRef(false);
  const settleTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = React.useRef(strokes); latest.current = strokes;

  const at = (e: React.PointerEvent | PointerEvent): [number, number, number] => {
    const r = svg.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 0.5 : (e.pressure || 0.5)];
  };
  const hit = (x: number, y: number, r = 9) => latest.current.filter((s) => s.pts.some(([px, py]) => Math.abs(px - x) < r && Math.abs(py - y) < r));

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'pen') sawPen.current = true;
    if (e.pointerType === 'touch' && sawPen.current) return; // palm guard
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    if (tool === 'pen') { clearTimeout(settleTimer.current); setLive({ id: crypto.randomUUID(), pts: [p], color, w: width, pen: e.pointerType === 'pen' }); }
    if (tool === 'erase') { const h = hit(p[0], p[1]); if (h.length) onChange(latest.current.filter((s) => !h.includes(s))); }
    if (tool === 'move') {
      const h = hit(p[0], p[1], 12)[0];
      if (h) { const band = bandOf(midY(h)); const ids = new Set(latest.current.filter((s) => bandOf(midY(s)) === band).map((s) => s.id)); setDrag({ ids, x: p[0], y: p[1], dx: 0, dy: 0 }); }
    }
  };

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && sawPen.current) return;
    if (tool === 'pen' && live) {
      const evs = (e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) as PointerEvent[];
      const pts = evs.map(at);
      const last = live.pts[live.pts.length - 1]!, nx = pts[pts.length - 1]!;
      const dist = Math.hypot(nx[0] - last[0], nx[1] - last[1]);
      if (dist > 1.5) penStroke(Math.min(3, dist / 6));
      setLive({ ...live, pts: [...live.pts, ...pts] });
    }
    if (tool === 'erase' && e.buttons) { const p = at(e); const h = hit(p[0], p[1]); if (h.length) onChange(latest.current.filter((s) => !h.includes(s))); }
    if (tool === 'move' && drag) { const p = at(e); setDrag({ ...drag, dx: p[0] - drag.x, dy: p[1] - drag.y }); }
  };

  const up = () => {
    if (tool === 'pen' && live) {
      const done = live.pts.length > 1 ? live : { ...live, pts: [...live.pts, [live.pts[0]![0] + 0.5, live.pts[0]![1] + 0.5, live.pts[0]![2]] as [number, number, number]] };
      const next = [...latest.current, done];
      onChange(next); setLive(null);
      const band = bandOf(midY(done));
      clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => onChange(settle(latest.current, band)), 900); // auto-arrange after a pause
    }
    if (tool === 'move' && drag) {
      const moved = latest.current.map((s) => (drag.ids.has(s.id) ? shift(s, drag.dx, drag.dy) : s));
      const any = moved.find((s) => drag.ids.has(s.id));
      setDrag(null);
      onChange(any ? settle(moved, bandOf(midY(any))) : moved);
    }
  };

  const maxY = Math.max(0, ...strokes.flatMap((s) => s.pts.map((p) => p[1])));
  const height = Math.max(LINE * 18, Math.ceil((maxY + LINE * 4) / LINE) * LINE);
  const rules = showRules ? Array.from({ length: Math.ceil(height / LINE) }, (_, k) => RULE(k)) : [];

  return (
    <svg ref={svg} role="img" aria-label="Handwritten page" width="100%" height={height}
      className={`absolute left-0 top-0 z-10 ${tool === 'pen' ? 'cursor-crosshair' : tool === 'erase' ? 'cursor-cell' : 'cursor-grab'}`}
      style={{ touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {rules.map((y) => <line key={y} x1="0" x2="100%" y1={y - 0.5} y2={y - 0.5} stroke="rgba(37,99,235,.16)" strokeWidth="1" />)}
      {strokes.map((s) => (
        <path key={s.id} d={pathOf(s)} fill={s.color} opacity={0.94}
          transform={drag?.ids.has(s.id) ? `translate(${drag.dx} ${drag.dy})` : undefined}
          className={drag?.ids.has(s.id) ? 'drop-shadow-[0_4px_6px_rgba(0,0,0,.15)]' : 'transition-[d] duration-300'} />
      ))}
      {live && <path d={pathOf(live)} fill={live.color} opacity={0.94} />}
    </svg>
  );
}
