import { notFound } from 'next/navigation';
import { DraftReader } from '../../../../../components/reader/draft-reader';

export const dynamic = 'force-dynamic';

export default async function ReadDraft({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <DraftReader draftId={id} />;
}
