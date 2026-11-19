import { defaultStudioDraftStore } from '@waims/db';
import { getStudioAccess } from '../../../../../components/studio/guard';
import { PrintCenter } from '../../../../../components/studio/print-center';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Downloads & print · WAIMS Studio', robots: { index: false } };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getStudioAccess();
  const d = defaultStudioDraftStore.getForOwner(id, user.id);
  return <PrintCenter bookId={id} title={d?.title || 'Untitled'} />;
}
