import { notFound } from 'next/navigation';
import { PublishFlow } from '../../../../../components/studio/publish-flow';

export const dynamic = 'force-dynamic';

export default async function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <PublishFlow draftId={id} />;
}
