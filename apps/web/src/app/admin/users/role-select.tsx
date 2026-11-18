'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Dropdown } from '@waims/ui';
import { changeRoleAction, type RoleState } from './actions';

/** Inline role editor: pick a role, confirm, saved through the server action. */
export function RoleSelect({ userId, name, role, roles }: { userId: string; name: string; role: string; roles: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState<RoleState, FormData>(changeRoleAction, { ok: false, message: '' });
  const formRef = React.useRef<HTMLFormElement>(null);
  const [value, setValue] = React.useState(role);
  React.useEffect(() => { if (!state.ok && state.message) setValue(role); }, [state, role]);

  const onChange = (v: string) => {
    if (v === value) return;
    const label = roles.find((r) => r.value === v)?.label ?? v;
    if (!confirm(`Change ${name}'s role to ${label}? This is recorded in the audit log.`)) return;
    setValue(v);
    requestAnimationFrame(() => formRef.current?.requestSubmit());
  };

  return (
    <form ref={formRef} action={action} className="flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <div className="w-[170px]"><Dropdown name="role" value={value} onChange={onChange} options={roles} disabled={pending} aria-label={`Role for ${name}`} /></div>
      {state.message && <span role="status" className={`text-[12px] ${state.ok ? 'text-ok' : 'text-danger'}`}>{state.message}</span>}
    </form>
  );
}
