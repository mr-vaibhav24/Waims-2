'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { ArrowRight } from 'lucide-react';
import { saveSettingsAction, type SettingsState } from './actions';

/** Announcement bar editor with a live preview (same look as the public bar). */
export function SettingsForm({ initial }: { initial: { enabled: boolean; text: string; href: string } }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettingsAction, { ok: false, message: '' });
  const [enabled, setEnabled] = React.useState(initial.enabled);
  const [text, setText] = React.useState(initial.text);
  const [href, setHref] = React.useState(initial.href);

  return (
    <form action={action} className="grid gap-4">
      <section className="p-card solid grid gap-3">
        <div className="p-card-title"><h3>Announcement bar</h3>
          <label className="p-check"><input type="checkbox" name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> <span>Show on the website</span></label>
        </div>
        <div className="p-field"><label htmlFor="s-text">Text</label>
          <input id="s-text" name="text" className="p-input" maxLength={240} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Call for chapters: 3 books open until 30 December" />
          <span className="text-[12px] tabular-nums text-ink-2">{text.length}/240</span>
        </div>
        <div className="p-field"><label htmlFor="s-href">Link <span className="text-ink-2">(optional: a page like /books or an https:// address)</span></label>
          <input id="s-href" name="href" className="p-input" maxLength={500} value={href} onChange={(e) => setHref(e.target.value)} placeholder="/books?status=accepting_chapters" />
        </div>
      </section>

      <section className="p-card solid grid gap-2" aria-label="Preview">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">Preview</p>
        {enabled && text ? (
          <div className="flex items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-[13px] text-white" style={{ background: 'var(--grad-announce)' }}>
            <span className="truncate">{text}</span>{href && <span className="inline-flex items-center gap-1 font-semibold underline-offset-2">Learn more<ArrowRight size={13} aria-hidden="true" /></span>}
          </div>
        ) : <p className="text-[13px] text-ink-2">The bar is hidden.</p>}
      </section>

      <div className="p-savebar sticky bottom-3 flex items-center gap-3">
        {state.message && <p role="status" className={`text-[12.5px] ${state.ok ? 'text-ok' : 'text-danger'}`}>{state.message}</p>}
        <button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}
