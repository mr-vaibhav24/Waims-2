import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultEditorialStore } from '@waims/db';
import { ArrowLeft, BookOpen, Headphones, PenLine } from 'lucide-react';
import { getStudioAccess } from '../../../../components/studio/guard';
import { loadTracked } from '../../../../lib/tracked-edits';
import { TrackedEdits } from '../../../../components/review/tracked-edits';
import { STATUS_BADGE } from '../../../admin/review/shared';
import { PublishStep } from '../../../../components/studio/publish-step';
import { loadPublishAction } from './publish-actions';

/* Author view of one submission: status, editor's tracked changes (accept / reject), conversation, compare. */
export const dynamic = 'force-dynamic';

export default async function StudioSubmission({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getStudioAccess();
  const sub = /^[0-9a-f-]{36}$/i.test(id) ? defaultEditorialStore.getSubmission(id) : undefined;
  if (!sub || sub.authorId !== user.id) notFound();
  const pub = await loadPublishAction(sub.id);
  const [tone, label] = pub?.order?.status === 'published' ? ['ok', 'Published'] : STATUS_BADGE[sub.status];
  const pubId = sub.publicationId || sub.id;

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-4">
      <div className="p-page-title !m-0 !max-w-none flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/studio/submissions" className="p-back" aria-label="Back to submissions">
            <ArrowLeft size={18} strokeWidth={1.75} />
          </Link>
          <h1 className="truncate">{sub.title}</h1>
          <span className={`p-badge ${tone}`}>{label}</span>
        </div>

        {/* Media & Editor Quick Action Buttons */}
        <div className="flex items-center gap-2">
          <Link
            href={`/studio/books/${pubId}/read`}
            className="p-btn plain slim flex items-center gap-1.5 border border-stone-200 hover:bg-stone-50"
            title="Read full manuscript in 3D Flipbook viewer"
          >
            <BookOpen size={14} className="text-emerald-700" />
            <span>Read Flipbook</span>
          </Link>
          <Link
            href={`/studio/books/${pubId}/audio`}
            className="p-btn plain slim flex items-center gap-1.5 border border-stone-200 hover:bg-stone-50"
            title="Listen to audio narration production"
          >
            <Headphones size={14} className="text-indigo-700" />
            <span>Listen Audio</span>
          </Link>
          <Link
            href={`/studio/books/${pubId}`}
            className="p-btn primary slim flex items-center gap-1.5"
            title="Open manuscript in Book Studio"
          >
            <PenLine size={14} />
            <span>Edit in Studio</span>
          </Link>
        </div>
      </div>

      <PublishStep submissionId={sub.id} initial={pub} />
      <p className="max-w-[75ch] text-[13.5px] text-ink-2">
        Your editor’s suggestions appear in the text: <del className="bg-[#FDECEC] text-[#9B1C1C]">struck out</del> means remove, <ins className="bg-[#E7F6EC] text-[#14532D] no-underline">green</ins> means add. Accept or reject each change. Nothing changes in your manuscript until you accept.
      </p>
      <TrackedEdits
        scope="studio"
        submissionId={sub.id}
        initial={loadTracked({ id: user.id, name: user.name ?? 'Author', role: String(user.role) }, sub.id)}
        canSuggest={false}
        canDecide
      />
    </div>
  );
}
