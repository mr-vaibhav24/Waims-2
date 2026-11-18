'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Dropdown } from '@waims/ui';
import { UserPlus } from 'lucide-react';
import { addEditorAction, removeClientAction, setClientAction, updateEditorAction, type EdState } from './actions';

const init: EdState = { ok: false, message: '' };
const Status = ({ s }: { s: EdState }) => (s.message ? <p role="status" className={`text-[12.5px] ${s.ok ? 'text-ok' : 'text-danger'}`}>{s.message}</p> : null);
const TIERS = [{ value: 'junior', label: 'Junior editor' }, { value: 'senior', label: 'Senior editor' }];
const STATUS = [{ value: 'available', label: 'Available' }, { value: 'busy', label: 'Busy' }, { value: 'on_leave', label: 'On leave' }];

export function AddEditorForm({ people }: { people: { value: string; label: string }[] }) {
  const [s, action, pending] = useActionState(addEditorAction, init);
  const [open, setOpen] = React.useState(false);
  if (!open) return <button type="button" className="p-btn primary" onClick={() => setOpen(true)}><UserPlus size={16} aria-hidden="true" />Add editor</button>;
  return (
    <form action={action} className="p-card glass grid w-full gap-3 sm:grid-cols-2">
      <div className="p-field sm:col-span-2"><label htmlFor="ae-user">Person</label>
        {people.length ? <Dropdown id="ae-user" name="userId" placeholder="Choose an account" options={people} /> : <p className="text-[13px] text-ink-2">No accounts without an editor profile yet.</p>}
      </div>
      <div className="p-field"><label htmlFor="ae-tier">Tier</label><Dropdown id="ae-tier" name="tier" defaultValue="junior" options={TIERS} /></div>
      <div className="p-field"><label htmlFor="ae-cap">Weekly capacity (points)</label><input id="ae-cap" name="capacity" type="number" min={1} max={200} defaultValue={20} className="p-input" /></div>
      <div className="p-field"><label htmlFor="ae-lang">Languages <span className="text-ink-2">(codes, comma separated)</span></label><input id="ae-lang" name="languages" defaultValue="en, hi" className="p-input" /></div>
      <div className="p-field"><label htmlFor="ae-str">Subjects <span className="text-ink-2">(optional)</span></label><input id="ae-str" name="streams" placeholder="e.g. engineering, medicine" className="p-input" /></div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Status s={s} />
        <button type="button" className="p-btn plain ml-auto" onClick={() => setOpen(false)}>Cancel</button>
        <button type="submit" className="p-btn primary" disabled={pending || !people.length}>{pending ? 'Adding…' : 'Add to team'}</button>
      </div>
    </form>
  );
}

export function ProfileForm({ e, canProfiles, canRoles }: { e: { userId: string; tier: string; languages: string[]; streams: string[]; weeklyCapacityPoints: number; status: string; leaveUntil: string | null }; canProfiles: boolean; canRoles: boolean }) {
  const [s, action, pending] = useActionState(updateEditorAction, init);
  const [status, setStatus] = React.useState(e.status);
  const [tier, setTier] = React.useState(e.tier);
  // A refused save (e.g. last senior editor) puts the fields back to the saved values
  React.useEffect(() => { if (s.message && !s.ok) { setTier(e.tier); setStatus(e.status); } }, [s, e.tier, e.status]);
  const leave = e.leaveUntil ? new Date(e.leaveUntil).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
  return (
    <form action={action} className="p-card solid grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="userId" value={e.userId} />
      <div className="p-field"><label htmlFor="pf-tier">Tier</label><Dropdown id="pf-tier" name="tier" value={tier} onChange={setTier} options={TIERS} disabled={!canRoles} />{!canRoles && <span className="text-[12px] text-ink-2">Only a Super Admin can change the tier.</span>}</div>
      <div className="p-field"><label htmlFor="pf-cap">Weekly capacity (points)</label><input id="pf-cap" name="capacity" type="number" min={1} max={200} defaultValue={e.weeklyCapacityPoints} disabled={!canProfiles} className="p-input" /></div>
      <div className="p-field"><label htmlFor="pf-lang">Languages</label><input id="pf-lang" name="languages" defaultValue={e.languages.join(', ')} disabled={!canProfiles} className="p-input" /></div>
      <div className="p-field"><label htmlFor="pf-str">Subjects</label><input id="pf-str" name="streams" defaultValue={e.streams.join(', ')} disabled={!canProfiles} className="p-input" /></div>
      <div className="p-field"><label htmlFor="pf-st">Availability</label><Dropdown id="pf-st" name="status" value={status} onChange={setStatus} options={STATUS} /></div>
      <div className="p-field"><label htmlFor="pf-leave">On leave until</label><input id="pf-leave" name="leaveUntil" type="date" defaultValue={leave} disabled={status !== 'on_leave'} className="p-input" /></div>
      <div className="flex items-center gap-3 sm:col-span-2"><Status s={s} /><button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

export function ClientForm({ editors, institutions }: { editors: { value: string; label: string }[]; institutions: { value: string; label: string }[] }) {
  const [s, action, pending] = useActionState(setClientAction, init);
  const [type, setType] = React.useState('institution');
  const [inst, setInst] = React.useState('');
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="p-field"><label htmlFor="cf-type">Client type</label><Dropdown id="cf-type" name="clientType" value={type} onChange={setType} options={[{ value: 'institution', label: 'Institution' }, { value: 'enterprise', label: 'Enterprise' }]} /></div>
      {type === 'institution' && institutions.length ? (
        <div className="p-field"><label htmlFor="cf-inst">Institution</label>
          <Dropdown id="cf-inst" value={inst} onChange={setInst} placeholder="Choose" options={institutions} />
          <input type="hidden" name="clientId" value={inst} /><input type="hidden" name="clientName" value={institutions.find((i) => i.value === inst)?.label ?? ''} />
        </div>
      ) : (
        <div className="p-field"><label htmlFor="cf-name">Client name</label><input id="cf-name" name="clientName" className="p-input" maxLength={200} /></div>
      )}
      <div className="p-field"><label htmlFor="cf-p">Primary editor</label><Dropdown id="cf-p" name="primaryEditorId" placeholder="Choose" options={editors} /></div>
      <div className="p-field"><label htmlFor="cf-b">Backup editor <span className="text-ink-2">(optional)</span></label><Dropdown id="cf-b" name="backupEditorId" defaultValue="" options={[{ value: '', label: 'None' }, ...editors]} /></div>
      <div className="flex items-center gap-3 sm:col-span-2"><Status s={s} /><button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Assign'}</button></div>
    </form>
  );
}

export function RemoveClient({ clientId, name }: { clientId: string; name: string }) {
  const [s, action, pending] = useActionState(removeClientAction, init);
  return (
    <form action={action} onSubmit={(ev) => { if (!confirm(`Remove the dedicated editor for ${name}?`)) ev.preventDefault(); }}>
      <input type="hidden" name="clientId" value={clientId} />
      <button type="submit" className="p-btn plain slim" disabled={pending}>Remove</button>
      {!s.ok && <Status s={s} />}
    </form>
  );
}
