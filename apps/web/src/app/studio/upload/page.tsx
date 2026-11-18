import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getStudioAccess } from '../../../components/studio/guard';
import { ManuscriptUpload } from '../../../components/studio/manuscript-upload';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Upload a manuscript · WAIMS Studio', robots: { index: false } };

export default async function UploadPage() {
  await getStudioAccess();
  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-4">
      <div className="p-page-title !m-0 !max-w-none">
        <Link href="/studio/books/new" className="p-back" aria-label="Back"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1>Upload a manuscript</h1>
      </div>
      <ManuscriptUpload />
    </div>
  );
}
