import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, Send, Headphones } from 'lucide-react';
import { BookEditor } from '../../../../components/studio/book-editor';

export const dynamic = 'force-dynamic';

export default async function EditBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return (
    <>
      <div className="p-page-title">
        <Link href="/studio/books" className="p-back" aria-label="Back to my books"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1>Editor</h1>
        <Link href={`/studio/books/${id}/audio`} className="p-btn ml-auto"><Headphones size={15} strokeWidth={1.75} aria-hidden="true" />Audio add-ons</Link>
        <Link href={`/studio/books/${id}/read`} className="p-btn"><BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />Preview</Link>
        <Link href={`/studio/books/${id}/publish`} className="p-btn primary"><Send size={15} strokeWidth={1.75} aria-hidden="true" />Publish</Link>
      </div>
      <BookEditor draftId={id} />
    </>
  );
}
