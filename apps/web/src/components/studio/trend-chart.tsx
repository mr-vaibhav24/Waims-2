'use client';

import * as React from 'react';

/*
 * One-series trend chart (dataviz rules: single series, one axis, 2px line, soft area, recessive grid,
 * crosshair + tooltip on hover/focus, table view as the accessible alternative). The metric switch
 * changes which series is shown; two measures are never drawn on two scales.
 */
type Day = { date: string; views: number; reads: number; completions: number; listenMinutes: number };
const METRICS = [
  { key: 'views', label: 'Views' },
  { key: 'reads', label: 'Reads started' },
  { key: 'listenMinutes', label: 'Listening (min)' },
] as const;
type MetricKey = (typeof METRICS)[number]['key'];

const W = 720, H = 220, PL = 40, PR = 12, PT = 12, PB = 28;

export function TrendChart({ series, days }: { series: Day[]; days: number }) {
  const [metric, setMetric] = React.useState<MetricKey>('views');
  const [hover, setHover] = React.useState<number | null>(null);
  const [table, setTable] = React.useState(false);
  const label = METRICS.find((m) => m.key === metric)!.label;
  const vals = series.map((d) => Number(d[metric]) || 0);
  const max = Math.max(1, ...vals);
  const niceMax = (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
  const x = (i: number) => PL + (series.length <= 1 ? 0 : (i / (series.length - 1)) * (W - PL - PR));
  const y = (v: number) => PT + (1 - v / niceMax) * (H - PT - PB);
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(vals.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const ticks = [...new Set([0, 0.5, 1].map((f) => Math.round(niceMax * f)))];
  const fmtDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const labelEvery = Math.ceil(series.length / 6);
  const total = vals.reduce((a, b) => a + b, 0);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PL) / (W - PL - PR)) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  };

  return (
    <section className="p-card solid" aria-labelledby="trend-title">
      <div className="p-card-title flex-wrap gap-2">
        <h3 id="trend-title">{label} per day</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg" role="radiogroup" aria-label="Metric">
            {METRICS.map((m) => <button key={m.key} type="button" role="radio" aria-checked={metric === m.key} onClick={() => setMetric(m.key)}>{m.label}</button>)}
          </div>
          <button type="button" className="p-btn" onClick={() => setTable((v) => !v)} aria-pressed={table}>{table ? 'Show chart' : 'Show as table'}</button>
        </div>
      </div>

      {total === 0 && <p className="mb-2 text-[12.5px] text-ink-2">No {label.toLowerCase()} in the last {days} days yet.</p>}

      {table ? (
        <div className="max-h-[320px] overflow-auto" role="region" aria-label={`${label} per day, table`} tabIndex={0}>
          <table className="p-table w-full text-[13px]">
            <thead><tr><th scope="col" className="text-left">Date</th><th scope="col" className="text-right">{label}</th></tr></thead>
            <tbody>{series.map((d, i) => <tr key={d.date}><td>{fmtDay(d.date)}</td><td className="text-right tabular-nums">{vals[i]!.toLocaleString('en-IN')}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="trend-svg block h-auto w-full" role="img" aria-label={`${label} per day over the last ${days} days, total ${total.toLocaleString('en-IN')}. Use Show as table for exact numbers.`}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'ArrowRight') setHover((h) => Math.min(series.length - 1, (h ?? -1) + 1)); if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? series.length) - 1)); if (e.key === 'Escape') setHover(null); }}
            onBlur={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} className="grid-line" />
                <text x={PL - 8} y={y(t)} dy="0.32em" textAnchor="end" className="axis-text">{t.toLocaleString('en-IN')}</text>
              </g>
            ))}
            {series.map((d, i) => (i % labelEvery === 0 || i === series.length - 1) && (
              <text key={d.date} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'} className="axis-text">{fmtDay(d.date)}</text>
            ))}
            <path d={area} className="series-area" />
            <path d={line} className="series-line" />
            {hover != null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={PT} y2={y(0)} className="crosshair" />
                <circle cx={x(hover)} cy={y(vals[hover]!)} r={4.5} className="series-dot" />
              </g>
            )}
          </svg>
          {hover != null && (
            <div className="trend-tip" role="status" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(vals[hover]!) / H) * 100}%` }}>
              <span className="text-ink-2">{fmtDay(series[hover]!.date)}</span>
              <b className="tabular-nums">{vals[hover]!.toLocaleString('en-IN')} {label.toLowerCase()}</b>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
