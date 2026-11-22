'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultEditorialStore } from '@waims/db';
import { getStudioAccess } from '../../../components/studio/guard';

export async function withdrawSubmissionAction(
  submissionId: string
): Promise<{ ok: boolean; message?: string }> {
  const access = await getStudioAccess();
  if (access.redirectTo) redirect(access.redirectTo);

  const sub = defaultEditorialStore.getSubmission(submissionId);
  if (!sub) {
    return { ok: false, message: 'Submission not found.' };
  }

  if (
    sub.authorId !== access.user.id &&
    access.user.role !== 'admin' &&
    access.user.role !== 'super_admin'
  ) {
    return { ok: false, message: 'Unauthorized to withdraw this submission.' };
  }

  const deleted = defaultEditorialStore.deleteSubmission(submissionId, {
    id: access.user.id,
    role: access.user.role,
  });

  if (!deleted) {
    return { ok: false, message: 'Could not withdraw submission.' };
  }

  revalidatePath('/studio/submissions');
  revalidatePath('/studio');
  return { ok: true, message: 'Submission withdrawn successfully.' };
}
