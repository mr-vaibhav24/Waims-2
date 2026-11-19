import { notFound } from 'next/navigation';
import { defaultInstitutionEngine } from '@waims/db';
import { ManuscriptReviewDesk } from '../../../../../components/institution/manuscript-review-desk';

export const dynamic = 'force-dynamic';

export default async function AdminInstitutionReviewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const detail = defaultInstitutionEngine.getInstitutionDetail(id);
  if (!detail) notFound();

  return <ManuscriptReviewDesk institutionId={id} institutionName={detail.institution.name} />;
}
