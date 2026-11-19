'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultPublicEventStore } from '@waims/db';
import { can, CreatePublicEventSchema, UpdatePublicEventSchema, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';

/* Events (P5-T05 + scheduling extras): create / edit, publish, close, award categories. Staff only. */
export interface EvState { ok: boolean; message: string; slug?: string }

async function staff() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const u = { id: a.user.id, role: a.user.role as UserRole };
  return can(u, 'admin.settings.manage') ? u : null;
}
const codeOf = (e: unknown) => (e as { code?: string })?.code;
const refresh = (slug?: string) => { revalidatePath('/admin/events'); revalidatePath('/events'); if (slug) { revalidatePath(`/admin/events/${slug}`); revalidatePath(`/events/${slug}`); } };

/** datetime-local value in the event's time zone → ISO with offset (India-first: +05:30 default). */
function toIso(local: string, tz: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return undefined;
  const asUtc = new Date(`${local}:00Z`);
  const shown = new Date(asUtc.toLocaleString('en-US', { timeZone: tz }));
  const offsetMs = shown.getTime() - new Date(asUtc.toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
  return new Date(asUtc.getTime() - offsetMs).toISOString();
}

function read(form: FormData) {
  const tz = String(form.get('timezone') || 'Asia/Kolkata');
  const opt = (k: string) => { const v = String(form.get(k) ?? '').trim(); return v || undefined; };
  return {
    title: opt('title'), summary: opt('summary'), description: String(form.get('description') ?? '').trim(),
    format: opt('format'), timezone: tz, startsAt: toIso(String(form.get('startsAt') ?? ''), tz), endsAt: toIso(String(form.get('endsAt') ?? ''), tz),
    locationName: opt('locationName'), locationUrl: opt('locationUrl'), registrationUrl: opt('registrationUrl'), organizerName: opt('organizerName') ?? 'WAIMS',
  };
}

export async function saveEventAction(_: EvState, form: FormData): Promise<EvState> {
  const u = await staff();
  if (!u) return { ok: false, message: 'Not allowed.' };
  const slug = String(form.get('slug') ?? '').trim().toLowerCase();
  const data = read(form);
  if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) return { ok: false, message: 'The end must be after the start.' };
  const existing = form.get('mode') === 'edit';
  try {
    if (existing) {
      const body = UpdatePublicEventSchema.safeParse(data);
      if (!body.success) return { ok: false, message: 'Check the fields: title 3+ characters, summary 5+, valid links (https://).' };
      if (!defaultPublicEventStore.updateBySlug(slug, body.data)) return { ok: false, message: 'Event not found.' };
    } else {
      const body = CreatePublicEventSchema.safeParse({ ...data, slug, status: 'draft' });
      if (!body.success) return { ok: false, message: 'Check the fields: web address (lowercase-with-hyphens), title, summary, start and end, valid links.' };
      defaultPublicEventStore.create(body.data, u.id);
    }
  } catch (e) {
    return { ok: false, message: codeOf(e) === 'SLUG_EXISTS' ? 'That web address is already used.' : 'Could not save the event.' };
  }
  refresh(slug);
  return { ok: true, message: existing ? 'Saved.' : 'Event created as a draft.', slug };
}

export async function setStatusAction(_: EvState, form: FormData): Promise<EvState> {
  if (!(await staff())) return { ok: false, message: 'Not allowed.' };
  const slug = String(form.get('slug') ?? '');
  const to = String(form.get('to') ?? '');
  try {
    const r = to === 'published' ? defaultPublicEventStore.publishBySlug(slug) : to === 'closed' ? defaultPublicEventStore.closeBySlug(slug) : null;
    if (!r) return { ok: false, message: 'Event not found.' };
  } catch (e) { return { ok: false, message: codeOf(e) === 'EVENT_CLOSED' ? 'A closed event cannot be published again.' : 'Could not change the status.' }; }
  refresh(slug);
  return { ok: true, message: to === 'published' ? 'Published. It is now live on /events.' : 'Closed. It is hidden from the public list.' };
}

export async function addCategoryAction(_: EvState, form: FormData): Promise<EvState> {
  if (!(await staff())) return { ok: false, message: 'Not allowed.' };
  const slug = String(form.get('slug') ?? '');
  const max = Number(form.get('maxNominees') || 0);
  const grade = String(form.get('minQrateGrade') ?? '');
  try {
    const c = defaultPublicEventStore.addCategory(slug, {
      name: String(form.get('name') ?? '').trim(), description: String(form.get('description') ?? '').trim() || undefined,
      maxNominees: max > 0 ? max : undefined, minQrateGrade: (['A+', 'A', 'B+', 'B', 'C', 'D'] as const).find((g) => g === grade),
    });
    if (!c) return { ok: false, message: 'Event not found.' };
  } catch (e) { return { ok: false, message: codeOf(e) === 'CATEGORY_EXISTS' ? 'That category already exists.' : 'Give the category a name (2+ characters).' }; }
  refresh(slug);
  return { ok: true, message: 'Category added.' };
}
