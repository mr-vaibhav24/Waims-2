'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { publishAgreementAction, type AgState } from './actions';

const init: AgState = { ok: false, message: '' };

export function AgreementForm({ current }: { current: { title: string; summary: string; body: string } }) {
  const [s, action, pending] = useActionState(publishAgreementAction, init);
  const router = useRouter();
  React.useEffect(() => { if (s.ok) router.refresh(); }, [s, router]);
  return (
    <form action={action} className="grid gap-3" onSubmit={(e) => { if (!window.confirm('Publish this version? New authors must accept it before paying.')) e.preventDefault(); }}>
      <div className="grid gap-3 sm:grid-cols-[160px_1fr] [&>*]:min-w-0">
        <label className="p-field"><span className="text-[12px] text-ink-2">Version</span><input name="version" required className="p-input" placeholder="1.0.0" maxLength={40} /></label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Title</span><input name="title" required className="p-input" defaultValue={current.title} maxLength={200} /></label>
      </div>
      <label className="p-field"><span className="text-[12px] text-ink-2">Plain-language summary (one point per line, shown to authors first)</span>
        <textarea name="summary" rows={4} required className="p-input !h-auto py-2" defaultValue={current.summary} /></label>
      <label className="p-field"><span className="text-[12px] text-ink-2">Full agreement text</span>
        <textarea name="body" rows={12} required minLength={50} className="p-input !h-auto py-2 font-read text-[13.5px]" defaultValue={current.body} /></label>
      <label className="p-check"><input type="checkbox" name="legal" /> <span>Lawyer approved: this removes the “Draft” label for authors</span></label>
      <div className="flex items-center gap-3">
        {s.message && <p role="status" className={`text-[12.5px] ${s.ok ? 'text-ok' : 'text-danger'}`}>{s.message}</p>}
        <button className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Publishing…' : 'Publish version'}</button>
      </div>
    </form>
  );
}
