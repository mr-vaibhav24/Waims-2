import { getStudioAccess } from '../../../../../components/studio/guard';
import { CoverStudio } from '../../../../../components/studio/cover/cover-studio';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cover Studio · WAIMS Studio', robots: { index: false } };

export default async function CoverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getStudioAccess();
  return <CoverStudio bookId={id} authorName={user.name ?? ''} />;
}
