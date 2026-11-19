'use server';

import { paginate, type ReaderResult } from '../../lib/paginate';
import { redirect } from 'next/navigation';
import { getStudioAccess } from '../studio/guard';

/* Paginates the author's own draft for the flip-book preview (P2-T11 on the P2-T10 engine). */
export type { ReaderPage, ReaderResult } from '../../lib/paginate';

export async function paginateDraftAction(input: { id: string; title: string; chapters: { id: string; title: string; html: string }[] }): Promise<ReaderResult> {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return paginate({ ...input, author: a.user.name });
}
