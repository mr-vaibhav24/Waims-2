import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultEditorialStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { ArrowLeft, CheckCircle2, MessageSquare } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { STATUS_BADGE } from '../shared';
import { AssignButton, CommentForm, DecisionForm } from '../review-forms';

/*
 * P2-T13 UI: review a submission. Shopify form-page pattern (main 2/3 + aside 1/3).
 * Reads with the signed-in user (store rules decide access; others get 404).
 */
export const dynamic = 'force-dynamic';

export default async function ReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getPanelAccess();
  const user = { id: access.user.id, role: access.user.role as UserRole };
  const sub = /^[0-9a-f-]{36}$/i.test(id) ? defaultEditorialStore.getSubmission(id) : undefined;
  if (!sub || !defaultEditorialStore.canView(sub, user)) notFound();

  const comments = defaultEditorialStore.listComments(sub.id, user);
  const decision = defaultEditorialStore.getDecision(sub.id);
  const isEditor = can(user, 'submission.review.any');
  const canComment = defaultEditorialStore.canReview(sub, user);
  const [tone, label] = STATUS_BADGE[sub.status];
  const c = sub.automatedChecks;
  const checks: [string, string, string][] = c ? [
    ['Similarity', `${c.similarityPercent}%`, c.similarityPercent > 20 ? 'warn' : 'ok'],
    ['Grammar issues', String(c.grammarIssuesCount), c.grammarIssuesCount > 20 ? 'warn' : 'ok'],
    ['AI assistance', `${c.aiAssistancePercent}%`, c.aiAssistancePercent > 40 ? 'warn' : 'ok'],
    ['Words', `${c.wordCount.toLocaleString('en-IN')}`, c.wordCountStatus === 'within_standard' ? 'ok' : 'warn'],
  ] : [];
  const fmt = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/review" className="p-back" aria-label="Back to submissions"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{sub.title}</h1>
        <span className={`p-badge ${tone}`}>{label}</span>
      </div>

      <div className="p-layout">
        <div className="main">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Manuscript · version {sub.lockedVersion}</h3><span className="text-[12px] text-ink-2">Submitted {fmt(sub.submittedAt)}</span></div>
            <div className="max-h-[520px] overflow-y-auto rounded-[10px] bg-[#FFFDF8] p-5 font-read text-[15px] leading-[1.75] text-[#1C1C1C] whitespace-pre-line">
              {sub.lockedContentText || 'No text content.'}
            </div>
          </section>

          <section className="p-card solid">
            <div className="p-card-title"><h3><MessageSquare size={16} strokeWidth={1.75} aria-hidden="true" />Comments</h3><span className="text-[12px] text-ink-2">{comments.length}</span></div>
            {comments.length === 0 ? <p className="text-[13px] text-ink-2">No comments yet.</p> : (
              <ul className="grid gap-3">
                {comments.map((cm) => (
                  <li key={cm.id} className="rounded-[10px] border border-border p-3">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                      <b className="text-ink">{cm.reviewerName}</b>
                      {cm.recommendation !== 'neutral' && <span className="p-badge">{cm.recommendation.replace('_', ' ')}</span>}
                      {!cm.authorVisible && <span className="p-badge warn">Internal</span>}
                      <span className="ml-auto text-ink-2">{fmt(cm.createdAt)}</span>
                    </div>
                    {cm.anchorSpan && <blockquote className="mt-2 border-l-2 border-accent pl-2 text-[12.5px] italic text-ink-2">“{cm.anchorSpan.selectedText}”</blockquote>}
                    <p className="mt-2 whitespace-pre-line text-[13.5px] text-ink">{cm.commentText}</p>
                    {cm.authorResponse && <p className="mt-2 rounded-[8px] bg-[var(--p-surface-2)] p-2 text-[13px] text-ink"><b>Author:</b> {cm.authorResponse}</p>}
                  </li>
                ))}
              </ul>
            )}
            {canComment && <><div className="p-card-sep" /><CommentForm submissionId={sub.id} /></>}
          </section>
        </div>

        <aside className="aside">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Details</h3></div>
            <dl className="grid gap-2 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Author</dt><dd className="font-medium text-ink">{sub.authorName}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Type</dt><dd className="capitalize text-ink">{sub.publicationType}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-2">Reviewer</dt><dd className="text-ink">{sub.assignedReviewerName ?? 'Unassigned'}</dd></div>
              {sub.dueDate && <div className="flex justify-between gap-3"><dt className="text-ink-2">Due</dt><dd className="text-ink">{fmt(sub.dueDate)}</dd></div>}
            </dl>
            {isEditor && sub.assignedReviewerId !== user.id && <><div className="p-card-sep" /><AssignButton submissionId={sub.id} /></>}
          </section>

          <section className="p-card solid">
            <div className="p-card-title"><h3><CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />Automated checks</h3></div>
            {checks.length === 0 ? <p className="text-[13px] text-ink-2">Checks are running.</p> : (
              <ul className="p-dotlist">
                {checks.map(([k, v, t]) => (
                  <li key={k}><span className={`dot ${t === 'ok' ? 'on' : ''}`} aria-hidden="true" /><span>{k}</span><span className={t === 'ok' ? 'text-ink-2' : 'font-semibold text-warn'}>{v}</span></li>
                ))}
              </ul>
            )}
          </section>

          <section className="p-card solid">
            <div className="p-card-title"><h3>Editorial decision</h3></div>
            {decision ? (
              <div className="grid gap-1 text-[13px]">
                <span className={`p-badge ${STATUS_BADGE[sub.status][0]} w-fit`}>{decision.decision.replace('_', ' ')}</span>
                <p className="text-ink">{decision.rationale}</p>
                <p className="text-[12px] text-ink-2">{decision.editorName} · {fmt(decision.decidedAt)}</p>
              </div>
            ) : isEditor ? <DecisionForm submissionId={sub.id} /> : <p className="text-[13px] text-ink-2">An editor records the decision after review.</p>}
          </section>
        </aside>
      </div>
    </>
  );
}
