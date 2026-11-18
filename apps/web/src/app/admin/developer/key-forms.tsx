'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { Dropdown } from '@waims/ui';
import { createKeyAction, revokeKeyAction, type KeyState } from './actions';

const init: KeyState = { ok: false, message: '' };

export function CreateKeyForm({ scopes }: { scopes: string[] }) {
  const [state, action, pending] = useActionState(createKeyAction, init);
  const [copied, setCopied] = React.useState(false);
  const copy = async () => { if (!state.plaintext) return; try { await navigator.clipboard.writeText(state.plaintext); setCopied(true); } catch { /* clipboard blocked */ } };

  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <div className="p-field"><label htmlFor="k-name">Key name</label><input id="k-name" name="name" className="p-input" required minLength={3} maxLength={80} placeholder="e.g. Library catalogue sync" /></div>
        <div className="p-field"><label htmlFor="k-env">Environment</label><Dropdown id="k-env" name="environment" defaultValue="test" options={[{ value: 'test', label: 'Test' }, { value: 'live', label: 'Live' }]} /></div>
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-[13px] font-medium text-ink">Scopes (read-only)</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {scopes.map((s) => <label key={s} className="p-check"><input type="checkbox" name="scopes" value={s} defaultChecked={s === 'catalog:read'} /> <span className="font-mono text-[12.5px]">{s}</span></label>)}
        </div>
      </fieldset>
      {state.plaintext && (
        <div className="p-card glass grid gap-2 !border-[var(--p-accent)]" role="alert">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink"><KeyRound size={15} aria-hidden="true" />Copy your key now. It will not be shown again.</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-[8px] bg-[var(--p-surface-2)] px-3 py-2 font-mono text-[12.5px] text-ink">{state.plaintext}</code>
            <button type="button" onClick={copy} className="p-btn">{copied ? <><Check size={14} aria-hidden="true" />Copied</> : <><Copy size={14} aria-hidden="true" />Copy</>}</button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-3">
        {state.message && !state.plaintext && <p role="status" className={`text-[12.5px] ${state.ok ? 'text-ok' : 'text-danger'}`}>{state.message}</p>}
        <button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Creating…' : 'Create key'}</button>
      </div>
    </form>
  );
}

export function RevokeButton({ keyId, name }: { keyId: string; name: string }) {
  const [state, action, pending] = useActionState(revokeKeyAction, init);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(`Revoke “${name}”? Apps using it stop working immediately.`)) e.preventDefault(); }}>
      <input type="hidden" name="keyId" value={keyId} />
      <button type="submit" className="p-btn critical slim" disabled={pending}>{pending ? 'Revoking…' : 'Revoke'}</button>
      {state.message && !state.ok && <span role="status" className="ml-2 text-[12px] text-danger">{state.message}</span>}
    </form>
  );
}
