'use client';
import { Dropdown } from '@waims/ui';

import * as React from 'react';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import type { PublicEventRecord } from '@waims/types';
import { CheckCircle2, Lock, Plus, Send } from 'lucide-react';
import { addCategoryAction, saveEventAction, setStatusAction, type EvState } from './actions';

const init: EvState = { ok: false, message: '' };
const Msg = ({ s }: { s: EvState }) => (s.message ? <p role="status" className={`text-[12.5px] ${s.ok ? 'text-ok' : 'text-danger'}`}>{s.message}</p> : null);
/** ISO → value for <input type="datetime-local"> in the event's time zone. */
function local(iso: string | undefined, tz: string) {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export function EventForm({ ev }: { ev?: PublicEventRecord }) {
  const [s, action, pending] = useActionState(saveEventAction, init);
  const router = useRouter();
  const [title, setTitle] = React.useState(ev?.title ?? '');
  const [slug, setSlug] = React.useState(ev?.slug ?? '');
  const [touched, setTouched] = React.useState(!!ev);
  const [format, setFormat] = React.useState(ev?.format ?? 'online');
  const tz = ev?.timezone ?? 'Asia/Kolkata';
  React.useEffect(() => { if (s.ok && !ev && s.slug) router.push(`/admin/events/${s.slug}`); else if (s.ok) router.refresh(); }, [s, ev, router]);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="mode" value={ev ? 'edit' : 'new'} />
      <label className="p-field"><span className="text-[12px] text-ink-2">Title</span>
        <input name="title" required minLength={3} maxLength={200} className="p-input" value={title} onChange={(e) => { setTitle(e.target.value); if (!touched) setSlug(slugify(e.target.value)); }} placeholder="e.g. WAIMS Author Awards 2027" /></label>
      <label className="p-field"><span className="text-[12px] text-ink-2">Web address</span>
        <span className="flex items-center gap-1 text-[13px] text-ink-2">/events/<input name="slug" required readOnly={!!ev} value={slug} onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }} className={`p-input flex-1 ${ev ? 'opacity-70' : ''}`} /></span></label>
      <label className="p-field"><span className="text-[12px] text-ink-2">Summary (shown on cards and in search results)</span>
        <input name="summary" required minLength={5} maxLength={500} defaultValue={ev?.summary} className="p-input" /></label>
      <label className="p-field"><span className="text-[12px] text-ink-2">Details</span>
        <textarea name="description" rows={5} maxLength={10000} defaultValue={ev?.description} className="p-input !h-auto py-2" /></label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="p-field"><span className="text-[12px] text-ink-2">Starts</span><input type="datetime-local" name="startsAt" required defaultValue={local(ev?.startsAt, tz)} className="p-input" /></label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Ends</span><input type="datetime-local" name="endsAt" required defaultValue={local(ev?.endsAt, tz)} className="p-input" /></label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Time zone</span>
          <Dropdown name="timezone" aria-label="Timezone" defaultValue={tz} options={[...new Set([tz, 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'])].map((t) => ({ value: t, label: t }))} /></label>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-[var(--p-surface-2)] p-1 text-[13px]" role="radiogroup" aria-label="Format">
        {(['online', 'in_person', 'hybrid'] as const).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)} className={`rounded-[8px] py-1.5 capitalize transition-all ${format === f ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2'}`}>{f.replace('_', ' ')}</button>
        ))}
      </div>
      <input type="hidden" name="format" value={format} />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="p-field"><span className="text-[12px] text-ink-2">{format === 'online' ? 'Platform (e.g. Google Meet)' : 'Venue'}</span><input name="locationName" maxLength={200} defaultValue={ev?.locationName ?? ''} className="p-input" /></label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Registration link (https://)</span><input name="registrationUrl" type="url" defaultValue={ev?.registrationUrl ?? ''} className="p-input" placeholder="Optional" /></label>
      </div>
      <label className="p-field"><span className="text-[12px] text-ink-2">Organised by</span><input name="organizerName" maxLength={160} defaultValue={ev?.organizerName ?? 'WAIMS'} className="p-input" /></label>

      <div className="flex items-center gap-3"><Msg s={s} /><button className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : ev ? 'Save changes' : 'Create draft'}</button></div>
    </form>
  );
}

export function StatusActions({ ev }: { ev: PublicEventRecord }) {
  const [s, action, pending] = useActionState(setStatusAction, init);
  const router = useRouter();
  React.useEffect(() => { if (s.ok) router.refresh(); }, [s, router]);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="slug" value={ev.slug} />
      {ev.status === 'draft' && <button name="to" value="published" className="p-btn primary w-full justify-center" disabled={pending}><Send size={15} aria-hidden="true" />Publish</button>}
      {ev.status === 'published' && <>
        <p className="flex items-center gap-1.5 text-[13px] text-ok"><CheckCircle2 size={15} aria-hidden="true" />Live on the Events page</p>
        <button name="to" value="closed" className="p-btn w-full justify-center" disabled={pending} onClick={(e) => { if (!window.confirm('Close this event? It will be hidden from the public list.')) e.preventDefault(); }}><Lock size={15} aria-hidden="true" />Close event</button>
      </>}
      {ev.status === 'closed' && <p className="flex items-center gap-1.5 text-[13px] text-ink-2"><Lock size={15} aria-hidden="true" />Closed. Hidden from the public list.</p>}
      <Msg s={s} />
    </form>
  );
}

export function CategoryForm({ slug }: { slug: string }) {
  const [s, action, pending] = useActionState(addCategoryAction, init);
  const router = useRouter();
  const ref = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (s.ok) { ref.current?.reset(); router.refresh(); } }, [s, router]);
  return (
    <form ref={ref} action={action} className="grid gap-2">
      <input type="hidden" name="slug" value={slug} />
      <input name="name" required minLength={2} maxLength={160} className="p-input" placeholder="Category, e.g. Best debut novel" aria-label="Category name" />
      <div className="grid grid-cols-2 gap-2">
        <Dropdown name="minQrateGrade" aria-label="Minimum Qrate grade" defaultValue="" options={[{ value: '', label: 'Any Qrate grade' }, ...['A+', 'A', 'B+', 'B', 'C'].map((g) => ({ value: g, label: `${g} or better` }))]} />
        <input name="maxNominees" type="number" min={1} max={500} className="p-input" placeholder="Max nominees" aria-label="Maximum nominees" />
      </div>
      <div className="flex items-center gap-2"><Msg s={s} /><button className="p-btn slim ml-auto" disabled={pending}><Plus size={13} aria-hidden="true" />Add category</button></div>
    </form>
  );
}
