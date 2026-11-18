'use client';

import { useActionState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Dropdown } from '@waims/ui';
import { sendContactAction, type ContactState } from './actions';

export const TOPICS = [
  { value: 'general', label: 'General question' }, { value: 'raw-to-fine', label: 'Raw to Fine finishing' },
  { value: 'consultation', label: 'Publishing consultation' }, { value: 'website', label: 'Website development' },
  { value: 'institution', label: 'Institution partnership' }, { value: 'press', label: 'Press and media' },
];

export function ContactForm({ topic }: { topic: string }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactAction, { ok: false, message: '' });
  if (state.ok) return (
    <div className="p-card glass flex flex-col items-center gap-2 py-10 text-center" role="status">
      <CheckCircle2 size={28} className="text-ok" aria-hidden="true" />
      <p className="text-[15px] font-semibold text-ink">{state.message}</p>
    </div>
  );
  return (
    <form action={action} className="p-card solid grid gap-3" noValidate={false}>
      <div className="p-field"><label htmlFor="c-topic">Topic</label><Dropdown id="c-topic" name="topic" defaultValue={TOPICS.some((t) => t.value === topic) ? topic : 'general'} options={TOPICS} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="p-field"><label htmlFor="c-name">Name</label><input id="c-name" name="name" className="p-input" required minLength={2} maxLength={120} autoComplete="name" /></div>
        <div className="p-field"><label htmlFor="c-email">Email</label><input id="c-email" name="email" type="email" className="p-input" required maxLength={200} autoComplete="email" /></div>
      </div>
      <div className="p-field"><label htmlFor="c-org">Organisation <span className="text-ink-2">(optional)</span></label><input id="c-org" name="organisation" className="p-input" maxLength={160} autoComplete="organization" /></div>
      <div className="p-field"><label htmlFor="c-msg">Message</label><textarea id="c-msg" name="message" className="p-textarea" rows={5} required minLength={10} maxLength={4000} /></div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className="text-[12px] text-ink-2">We use your details only to reply. See our <a href="/policies/privacy" className="text-accent hover:underline">privacy policy</a>.</p>
      <div className="flex items-center gap-3">
        {state.message && <p role="alert" className="text-[12.5px] text-danger">{state.message}</p>}
        <button type="submit" className="p-btn primary large ml-auto" disabled={pending}>{pending ? 'Sending…' : 'Send message'}</button>
      </div>
    </form>
  );
}
