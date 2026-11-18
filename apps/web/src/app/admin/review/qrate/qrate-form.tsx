'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { confirmQrateAction, type QrateState } from './actions';

export interface DimRow { key: string; name: string; description: string; score: number; isNa: boolean; isLens: boolean; notes?: string; strengths: string[]; weaknesses: string[]; evidence: string[] }

/* Checklist: one row per dimension. Score slider + N/A for lenses + notes (required for > 5 point change). */
export function QrateChecklist({ assessmentId, dims, locked }: { assessmentId: string; dims: DimRow[]; locked: boolean }) {
  const [state, action, pending] = useActionState<QrateState, FormData>(confirmQrateAction, { ok: false, message: '' });
  const [scores, setScores] = React.useState<Record<string, number>>(() => Object.fromEntries(dims.map((d) => [d.key, d.score])));
  const [done, setDone] = React.useState<Record<string, boolean>>({});
  const checked = Object.values(done).filter(Boolean).length;

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <div className="p-card solid flex items-center gap-3 !py-3">
        <span className="text-[13px] font-semibold text-ink">Checklist</span>
        <div className="p-bar flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={dims.length} aria-valuenow={checked} aria-label="Dimensions checked"><span style={{ width: `${(checked / Math.max(dims.length, 1)) * 100}%` }} /></div>
        <span className="text-[12.5px] tabular-nums text-ink-2">{checked}/{dims.length}</span>
      </div>

      {dims.map((d) => {
        const changed = Math.abs((scores[d.key] ?? d.score) - d.score) > 5;
        return (
          <fieldset key={d.key} className="p-card solid p-lift grid gap-3" disabled={locked}>
            <legend className="sr-only">{d.name}</legend>
            <div className="flex flex-wrap items-start gap-3">
              <label className="p-check mt-0.5"><input type="checkbox" checked={!!done[d.key]} onChange={(e) => setDone((s) => ({ ...s, [d.key]: e.target.checked }))} aria-label={`Mark ${d.name} as checked`} /></label>
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-semibold text-ink">{d.name}</h3>
                <p className="text-[12.5px] text-ink-2">{d.description}</p>
              </div>
              <span className="p-badge brand tabular-nums">AI {d.score}</span>
            </div>

            {(d.strengths.length > 0 || d.weaknesses.length > 0 || d.evidence.length > 0) && (
              <details className="rounded-[10px] bg-[var(--p-surface-2)] px-3 py-2 text-[12.5px]">
                <summary className="cursor-pointer font-medium text-ink">AI evidence</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {d.strengths.length > 0 && <ul className="list-disc pl-4 text-ink">{d.strengths.map((s) => <li key={s}>{s}</li>)}</ul>}
                  {d.weaknesses.length > 0 && <ul className="list-disc pl-4 text-ink-2">{d.weaknesses.map((s) => <li key={s}>{s}</li>)}</ul>}
                </div>
                {d.evidence.map((q) => <blockquote key={q} className="mt-2 border-l-2 border-accent pl-2 italic text-ink-2">“{q}”</blockquote>)}
              </details>
            )}

            <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_auto]">
              <input type="range" min={0} max={100} step={1} name={`score:${d.key}`} value={scores[d.key]} onChange={(e) => setScores((s) => ({ ...s, [d.key]: Number(e.target.value) }))} aria-label={`${d.name} score`} className="w-full accent-[var(--p-accent)]" />
              <output className="w-12 text-right text-[15px] font-semibold tabular-nums text-ink">{scores[d.key]}</output>
              {d.isLens ? <label className="p-check"><input type="checkbox" name={`na:${d.key}`} defaultChecked={d.isNa} /> <span>N/A</span></label> : <span />}
            </div>

            <div className="p-field">
              <label htmlFor={`n-${d.key}`}>Assessor note{changed && <span className="text-danger"> · required (score changed by more than 5)</span>}</label>
              <textarea id={`n-${d.key}`} name={`notes:${d.key}`} defaultValue={d.notes} rows={2} className="p-textarea" required={changed} minLength={changed ? 10 : undefined} maxLength={2000} />
            </div>
          </fieldset>
        );
      })}

      {!locked && (
        <div className="p-savebar sticky bottom-3 flex items-center gap-3">
          {state.message && <p role="status" className={`text-[12.5px] ${state.ok ? 'text-ok' : 'text-danger'}`}>{state.message}</p>}
          <button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Confirming…' : 'Confirm assessment'}</button>
        </div>
      )}
    </form>
  );
}
