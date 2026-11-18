import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PublishFlow } from '../../../../../components/studio/publish-flow';

export const dynamic = 'force-dynamic';

export default async function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return (
    <>
      <div className="p-page-title">
        <Link href={`/studio/books/${id}`} className="p-back" aria-label="Back to the editor"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1>Publish</h1>
      </div>
      <PublishFlow draftId={id} />
    </>
  );
}
