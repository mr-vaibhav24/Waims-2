'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultEditorialDeskEngine } from '@waims/db';
import { can, ReassignTicketSchema, TicketDecisionSchema, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';

/*
 * Editorial desk actions (P2-T21b over the P2-T21 engine). Reassign: editorial.reassign + admin role
 * (engine rule), reason required, conflict of interest refused, audited. Decision: assigned editor of
 * the right tier or admin (engine rule). SLA sweep: editorial.assign. Generic messages only.
 */
export interface DeskState { ok: boolean; message: string }

async function actor() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, role: a.user.role as UserRole };
}
const codeOf = (e: unknown) => (e as { code?: string })?.code;
const done = (id?: string) => { revalidatePath('/admin/desk'); revalidatePath('/admin/desk/workload'); revalidatePath('/admin/desk/mine'); if (id) revalidatePath(`/admin/desk/${id}`); };

export async function reassignAction(_: DeskState, form: FormData): Promise<DeskState> {
  const u = await actor();
  if (!can(u, 'editorial.reassign')) return { ok: false, message: 'You cannot reassign tickets.' };
  const ticketId = String(form.get('ticketId') ?? '');
  const body = ReassignTicketSchema.safeParse({ toEditorId: form.get('toEditorId'), reason: form.get('reason'), blockAutoMove: form.get('blockAutoMove') === 'on' });
  if (!ticketId || !body.success) return { ok: false, message: 'Choose an editor and give a reason (3+ characters).' };
  try {
    await defaultEditorialDeskEngine.reassignTicket(ticketId, body.data, u);
  } catch (e) {
    const c = codeOf(e);
    return { ok: false, message: c === 'CONFLICT_OF_INTEREST' ? 'That editor has a conflict of interest with this author.' : c === 'TICKET_CLOSED' ? 'This ticket is already closed.' : c === 'FORBIDDEN' ? 'Only admins can reassign.' : c === 'TICKET_NOT_FOUND' ? 'Ticket not found.' : 'Could not reassign. The editor may be unavailable or of the wrong tier.' };
  }
  done(ticketId);
  return { ok: true, message: 'Reassigned.' };
}

export async function decisionAction(_: DeskState, form: FormData): Promise<DeskState> {
  const u = await actor();
  const ticketId = String(form.get('ticketId') ?? '');
  const body = TicketDecisionSchema.safeParse({ decision: form.get('decision'), note: String(form.get('note') ?? '') || undefined });
  if (!ticketId || !body.success) return { ok: false, message: 'Choose a decision.' };
  try {
    await defaultEditorialDeskEngine.recordDecision(ticketId, body.data, u);
  } catch (e) {
    const c = codeOf(e);
    return { ok: false, message: c === 'FORBIDDEN' ? 'Only the assigned editor (or an admin) can decide at this stage.' : c === 'TICKET_NOT_FOUND' ? 'Ticket not found.' : 'Could not record the decision.' };
  }
  done(ticketId);
  return { ok: true, message: 'Decision recorded.' };
}

export async function slaSweepAction(_: DeskState): Promise<DeskState> {
  const u = await actor();
  if (!can(u, 'editorial.assign')) return { ok: false, message: 'Not allowed.' };
  try {
    const s = await defaultEditorialDeskEngine.runSlaSweep(new Date(), u.id);
    done();
    return { ok: true, message: `Checked ${s.checked}: ${s.warningsSent} reminders, ${s.overdueAlerted} overdue alerts, ${s.autoMoved} moved.` };
  } catch { return { ok: false, message: 'Sweep failed.' }; }
}
