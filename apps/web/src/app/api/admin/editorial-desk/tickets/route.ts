import { NextRequest, NextResponse } from 'next/server';
import { can, EditorialWorkTypeSchema } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

/**
 * GET /api/admin/editorial-desk/tickets?q=&editor=&type=&stage=&overdue=&page=&limit=
 * P2-T21b: Flat, paginated review tickets endpoint with full filters and search for desk managers.
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') ?? '').trim().toLowerCase();
  const editorId = sp.get('editor') || sp.get('editorId') || undefined;
  const stage = sp.get('stage') || undefined;
  const overdueOnly = sp.get('overdue') === '1' || sp.get('overdue') === 'true';

  const workTypeRaw = sp.get('type') || sp.get('workType');
  const workType =
    workTypeRaw && EditorialWorkTypeSchema.safeParse(workTypeRaw).success
      ? EditorialWorkTypeSchema.parse(workTypeRaw)
      : undefined;

  const board = defaultEditorialDeskEngine.getBoard({
    editorId,
    workType,
    overdueOnly,
    search: q || undefined,
  });

  // Flatten all board columns
  const allTickets = [
    ...board.new,
    ...board.junior_review,
    ...board.senior_review,
    ...board.changes_requested,
    ...board.approved,
    ...board.rejected,
  ];

  const filtered = stage ? allTickets.filter((t) => t.currentStage === stage || t.column === stage) : allTickets;

  const page = Math.max(1, Number(sp.get('page')) || 1);
  const limit = Math.min(100, Math.max(1, Number(sp.get('limit')) || 25));
  const total = filtered.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return NextResponse.json({
    tickets: items,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    countsByStage: {
      new: board.new.length,
      junior_review: board.junior_review.length,
      senior_review: board.senior_review.length,
      changes_requested: board.changes_requested.length,
      approved: board.approved.length,
      rejected: board.rejected.length,
    },
  });
}
