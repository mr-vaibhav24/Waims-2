import Link from 'next/link';
import { FilePlus2 } from 'lucide-react';
import { DraftList } from '../../../components/studio/draft-list';

export const dynamic = 'force-dynamic';

export default function MyBooks() {
  return (
    <>
      <div className="p-head">
        <div><h1>My books</h1><p className="sub">Drafts you are writing. Open one to keep going.</p></div>
        <Link href="/studio/books/new" className="p-btn primary"><FilePlus2 size={16} strokeWidth={1.75} aria-hidden="true" />New book</Link>
      </div>
      <DraftList />
    </>
  );
}
