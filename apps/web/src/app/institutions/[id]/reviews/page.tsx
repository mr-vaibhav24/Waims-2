import { ManuscriptReviewDesk } from '../../../../components/institution/manuscript-review-desk';

export const dynamic = 'force-dynamic';

export default async function InstitutionReviewsDeskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ManuscriptReviewDesk institutionId={id} institutionName="Partner Academic Institution" />;
}
