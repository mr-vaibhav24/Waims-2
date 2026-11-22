'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultQrateStore, STANDARD_QRATE_DIMENSIONS, defaultAuthEngine } from '@waims/db';
import { can, QrateDimensionKeySchema, type UserRole, type QrateCardData } from '@waims/types';
import { z } from 'zod';
import crypto from 'node:crypto';
import { getPanelAccess } from '../../../../components/panel/guard';

/* Confirms a Qrate assessment with per-dimension overrides. Assessor permission is re-checked here. */
export interface QrateState { ok: boolean; message: string }

const Override = z.object({
  dimension: QrateDimensionKeySchema,
  overrideScore: z.number().min(0).max(100).optional(),
  isNa: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function confirmQrateAction(_: QrateState, form: FormData): Promise<QrateState> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  const user = { id: access.user.id, role: access.user.role as UserRole };
  if (!can(user, 'qrate.assess')) return { ok: false, message: 'Only Qrate assessors can confirm.' };

  const id = z.string().uuid().safeParse(form.get('assessmentId'));
  if (!id.success) return { ok: false, message: 'Unknown assessment.' };
  const card = defaultQrateStore.getAssessment(id.data);
  if (!card || card.status === 'confirmed' || card.status === 'finalized') return { ok: false, message: 'This assessment is already confirmed.' };

  const overrides = [];
  for (const d of card.dimensions) {
    const raw = form.get(`score:${d.dimension}`);
    const parsed = Override.safeParse({
      dimension: d.dimension,
      overrideScore: raw === null || raw === '' ? undefined : Number(raw),
      isNa: form.get(`na:${d.dimension}`) === 'on',
      notes: String(form.get(`notes:${d.dimension}`) ?? '') || undefined,
    });
    if (!parsed.success) return { ok: false, message: 'Scores must be between 0 and 100.' };
    overrides.push(parsed.data);
  }
  try {
    defaultQrateStore.confirmAssessment(id.data, user.id, access.user.name, overrides);
  } catch (e) {
    const notes = e instanceof Error && e.message.includes('notes');
    return { ok: false, message: notes ? 'Add a note (10+ characters) for every score you change by more than 5 points.' : 'The assessment could not be confirmed.' };
  }
  revalidatePath('/admin/review/qrate');
  revalidatePath(`/admin/review/qrate/${id.data}`);
  return { ok: true, message: 'Assessment confirmed.' };
}

/**
 * Super Admin or Senior Assessor direct evaluation & scoring of any book via checklist.
 */
export async function directScoreAction(input: {
  bookId: string;
  bookTitle: string;
  assessmentId?: string;
  overallScore: number;
  gradeBand: string;
  summaryStatement: string;
  dimensionScores?: Record<string, number>;
  checkpointAnswers?: Record<string, string>;
  strengths?: string[];
  recommendations?: string[];
}): Promise<{ ok: boolean; message?: string }> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);

  const isSuperAdmin = access.user.role === 'super_admin' || access.user.role === 'admin';
  if (!isSuperAdmin && !can({ id: access.user.id, role: access.user.role as UserRole }, 'qrate.assess')) {
    return { ok: false, message: 'Unauthorized: Requires Super Admin or Qrate Assessor privileges.' };
  }

  const assessmentId = input.assessmentId || crypto.randomUUID();
  const existing = defaultQrateStore.getAssessment(input.bookId) || defaultQrateStore.getAssessment(assessmentId);

  // Scaled 0-100 dimensions from checklist
  const dims: any[] = Object.entries(STANDARD_QRATE_DIMENSIONS).map(([key, cfg]) => {
    const rawDimScore = input.dimensionScores && input.dimensionScores[key] !== undefined
      ? input.dimensionScores[key]
      : input.overallScore;
    const score100 = Math.round(rawDimScore * 10);
    return {
      dimension: key as any,
      score: score100,
      effectiveWeight: cfg.defaultWeight,
      isNa: false,
      strengths: input.strengths && input.strengths.length > 0 ? input.strengths : ['Clear scholarly articulation', 'Rigorous theoretical framework'],
      weaknesses: [],
      evidenceQuotes: ['Verified by academic peer standards'],
    };
  });

  const card: QrateCardData = {
    assessmentId,
    bookId: input.bookId,
    bookTitle: input.bookTitle,
    authorId: existing?.authorId || 'author-seed',
    overallScore: input.overallScore,
    gradeBand: (input.gradeBand.includes('Q1') ? 'A+++' : input.gradeBand.includes('Q2') ? 'A+' : input.gradeBand.includes('Q3') ? 'B++' : 'B') as any,
    qualityScore: input.overallScore,
    dimensions: dims,
    summaryStatement: input.summaryStatement,
    keyStrengths: input.strengths && input.strengths.length > 0 ? input.strengths : ['Robust research depth', 'Ethical rigor and societal value'],
    actionableSuggestions: input.recommendations && input.recommendations.length > 0 ? input.recommendations : ['Proceed with public catalogue release and open-access indexing.'],
    unSdgAlignments: existing?.unSdgAlignments || [
      { goalNumber: 4, goalName: 'Quality Education', description: 'Promotes open educational resources.' },
      { goalNumber: 9, goalName: 'Industry, Innovation and Infrastructure', description: 'Advances research capacity.' },
    ],
    status: 'confirmed',
    assessorId: access.user.id,
    assessorName: `${access.user.name} (${access.user.role === 'super_admin' ? 'Super Admin' : 'Assessor'})`,
    confirmedAt: new Date().toISOString(),
    isPaymentDecoupled: true,
  };

  defaultQrateStore.saveAssessment(card);
  revalidatePath('/admin/review/qrate');
  revalidatePath('/admin');
  revalidatePath('/books');
  return { ok: true, message: 'Qrate assessment evaluated and confirmed.' };
}

/**
 * Assign an assessor to a book's evaluation with auto-fallback to Super Admin.
 */
export async function assignAssessorAction(input: {
  bookId: string;
  assessmentId?: string;
  assessorId?: string;
}): Promise<{ ok: boolean; message?: string }> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);

  const isSuperAdmin = access.user.role === 'super_admin' || access.user.role === 'admin';
  if (!isSuperAdmin) {
    return { ok: false, message: 'Only administrators can assign evaluators.' };
  }

  const existing = defaultQrateStore.getAssessment(input.bookId) || (input.assessmentId ? defaultQrateStore.getAssessment(input.assessmentId) : undefined);
  const users = defaultAuthEngine.listUsers({ pageSize: 100 }).items;
  let assignedUser = input.assessorId ? users.find((u: any) => u.id === input.assessorId) : null;

  // Auto-fallback to Super Admin if none selected or no assessor exists
  if (!assignedUser) {
    assignedUser = users.find((u: any) => u.role === 'super_admin') || {
      id: access.user.id,
      name: access.user.name,
      role: 'super_admin',
    } as any;
  }

  if (existing) {
    existing.assessorId = assignedUser?.id;
    existing.assessorName = assignedUser?.name;
    defaultQrateStore.saveAssessment(existing);
  }

  revalidatePath('/admin/review/qrate');
  return { ok: true, message: `Assigned to ${assignedUser?.name}` };
}
