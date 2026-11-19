import { defaultAcceptanceCertificateStore, defaultEditorialDeskEngine } from '@waims/db';
import type { AcceptanceCertificateRecord, ReviewTicketRecord } from '@waims/types';

/*
 * P2-T24b glue: issue the acceptance certificate when a desk ticket is finally approved.
 * Idempotent (the store returns the active certificate for a submission). Never claims peer review.
 */
export async function issueIfApproved(ticketId: string, issuer: { id: string; role: string }): Promise<AcceptanceCertificateRecord | null> {
  const t: ReviewTicketRecord | null = defaultEditorialDeskEngine.getTicketForActor(ticketId, { id: 'system', role: 'super_admin' });
  if (!t || t.column !== 'approved') return null;
  try {
    return await defaultAcceptanceCertificateStore.issueOnApproval({
      submissionId: t.submissionId, publicationId: t.publicationId, title: t.title, workType: t.workType,
      authors: [{ userId: t.authorId, name: t.authorName.length >= 2 ? t.authorName : 'Author' }],
      approvingRole: t.stages.includes('senior_review') ? 'Senior Editor, WAIMS' : 'Editor, WAIMS', peerReviewed: false,
    }, { id: issuer.id, role: 'super_admin' });
  } catch { return null; }
}

export function certificateForSubmission(submissionId: string): AcceptanceCertificateRecord | null {
  return defaultAcceptanceCertificateStore.listForAuthor({ id: 'system', role: 'super_admin' }).find((c) => c.submissionId === submissionId) ?? null;
}
