'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Dropdown } from '@waims/ui';
import { addCommentAction, assignToMeAction, decideAction, type ActionState } from './actions';

const initial: ActionState = { ok: false, message: '' };

function Status({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return <p role="status" className={`text-[12.5px] ${state.ok ? 'text-ok' : 'text-danger'}`}>{state.message}</p>;
}

export function CommentForm({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState(addCommentAction, initial);
  const ref = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="submissionId" value={submissionId} />
      <div className="p-field">
        <label htmlFor="commentText">Comment for the author</label>
        <textarea id="commentText" name="commentText" required minLength={3} maxLength={4000} rows={4} className="p-textarea" placeholder="What should the author change or clarify?" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="p-field">
          <label htmlFor="recommendation">Recommendation</label>
          <Dropdown id="recommendation" name="recommendation" defaultValue="neutral" options={[
            { value: 'neutral', label: 'No recommendation' }, { value: 'accept', label: 'Accept' },
            { value: 'minor_revision', label: 'Minor revision' }, { value: 'major_revision', label: 'Major revision' }, { value: 'reject', label: 'Reject' },
          ]} />
        </div>
        <label className="p-check self-end pb-2"><input type="checkbox" name="authorVisible" defaultChecked value="on" /> <span>Visible to the author</span></label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Status state={state} />
        <button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Add comment'}</button>
      </div>
    </form>
  );
}

export function DecisionForm({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState(decideAction, initial);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="submissionId" value={submissionId} />
      <div className="p-field">
        <label htmlFor="decision">Decision</label>
        <Dropdown id="decision" name="decision" defaultValue="revisions_requested" options={[
          { value: 'accepted', label: 'Accept' }, { value: 'revisions_requested', label: 'Request revisions' }, { value: 'rejected', label: 'Reject' },
        ]} />
      </div>
      <div className="p-field">
        <label htmlFor="rationale">Reason (shared with the author)</label>
        <textarea id="rationale" name="rationale" required minLength={10} maxLength={4000} rows={3} className="p-textarea" />
      </div>
      <Status state={state} />
      <button type="submit" className="p-btn primary" disabled={pending}>{pending ? 'Saving…' : 'Record decision'}</button>
    </form>
  );
}

export function AssignButton({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState(assignToMeAction, initial);
  return (
    <form action={action} className="grid gap-1">
      <input type="hidden" name="submissionId" value={submissionId} />
      <button type="submit" className="p-btn" disabled={pending}>{pending ? 'Assigning…' : 'Assign to me'}</button>
      <Status state={state} />
    </form>
  );
}
