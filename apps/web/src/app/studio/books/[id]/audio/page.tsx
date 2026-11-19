import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Headphones, BookOpen, Send } from 'lucide-react';
import { AudioAddonsManager } from '../../../../../components/studio/audio/audio-addons-manager';

export const dynamic = 'force-dynamic';

export default async function BookAudioAddonsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  return (
    <div className="space-y-6">
      <div className="p-page-title">
        <Link href={`/studio/books/${id}`} className="p-back" aria-label="Back to editor">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="flex items-center gap-2">
          <Headphones size={20} className="text-blue-600" aria-hidden="true" />
          <h1>Audio Add-ons & Narration</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/studio/books/${id}/read`} className="p-btn">
            <BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />
            Preview
          </Link>
          <Link href={`/studio/books/${id}/publish`} className="p-btn primary">
            <Send size={15} strokeWidth={1.75} aria-hidden="true" />
            Publish
          </Link>
        </div>
      </div>

      <AudioAddonsManager bookId={id} />
    </div>
  );
}
