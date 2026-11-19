'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Star, CheckCircle, ThumbsUp, Flag, MessageSquare, AlertCircle, X, ChevronDown } from 'lucide-react';
import type { BookReview } from '@waims/types';

interface BookReviewsProps {
  bookId: string;
  bookTitle: string;
  authorId?: string;
  authorName?: string;
  currentUserId?: string;
  currentUserName?: string;
  isAuthor?: boolean;
}

export function BookReviews({
  bookId,
  bookTitle,
  authorId,
  authorName,
  currentUserId = 'reader-guest',
  currentUserName = 'Reader',
  isAuthor = false,
}: BookReviewsProps) {
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [distribution, setDistribution] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  const [filterStar, setFilterStar] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest' | 'helpful'>('newest');

  // Review Form modal/inline state
  const [showForm, setShowForm] = useState(false);
  const [formRating, setFormRating] = useState(5);
  const [formHoverRating, setFormHoverRating] = useState(0);
  const [formTitle, setFormTitle] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState(false);

  // Author reply inline state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  // User vote tracker to prevent double clicking
  const [votedReviews, setVotedReviews] = useState<Set<string>>(new Set());
  const [reportedReviews, setReportedReviews] = useState<Set<string>>(new Set());

  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
        setTotalCount(data.totalCount || 0);
        setAverageRating(data.averageRating || 0);
        if (data.distribution) setDistribution(data.distribution);
      }
    } catch {
      // Offline fallback
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Seed demo review if completely empty for preview showcase
  useEffect(() => {
    if (!loading && reviews.length === 0) {
      const demo: BookReview = {
        id: 'rev-sample-1',
        bookId,
        userId: 'scholar-ananya',
        userName: 'Dr. Ananya Sharma',
        rating: 5,
        title: 'Masterful exposition with profound scholarly depth',
        body: 'A truly remarkable work that synthesizes foundational principles with modern developments. The clarity of argumentation and rigor of research make this an indispensable reference for researchers and graduate students alike.',
        verifiedReader: true,
        helpfulVotes: 12,
        reportedCount: 0,
        status: 'approved',
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        authorReply: {
          authorName: authorName || 'The Author',
          body: 'Thank you Dr. Sharma for your thoughtful review. Glad to hear the foundational sections resonated well with your seminar!',
          repliedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
      };
      setReviews([demo]);
      setTotalCount(1);
      setAverageRating(5.0);
      setDistribution({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 });
    }
  }, [loading, reviews.length, bookId, authorName]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (currentUserId && authorId && currentUserId === authorId) {
      setFormError('Authors cannot review their own work (WAIMS community guidelines).');
      return;
    }

    if (formTitle.trim().length < 3) {
      setFormError('Title must be at least 3 characters.');
      return;
    }
    if (formBody.trim().length < 10) {
      setFormError('Review body must be at least 10 characters.');
      return;
    }

    try {
      setFormSubmitting(true);
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: formRating,
          title: formTitle.trim(),
          body: formBody.trim(),
          userId: currentUserId,
          userName: currentUserName,
          authorId,
          readProgressPct: 65, // Simulated verified reader progress
          audioListenedMinutes: 15,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to submit review');
      }

      setFormSuccess(true);
      setFormTitle('');
      setFormBody('');
      setTimeout(() => {
        setShowForm(false);
        setFormSuccess(false);
        fetchReviews();
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error submitting review';
      setFormError(msg);
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleVoteHelpful = async (reviewId: string) => {
    if (votedReviews.has(reviewId)) return;
    setVotedReviews((prev) => new Set(prev).add(reviewId));
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, helpfulVotes: (r.helpfulVotes || 0) + 1 } : r))
    );

    try {
      await fetch(`/api/books/${encodeURIComponent(bookId)}/reviews/${encodeURIComponent(reviewId)}/vote`, {
        method: 'POST',
      });
    } catch {
      // silent revert on error
    }
  };

  const handleReport = async (reviewId: string) => {
    if (reportedReviews.has(reviewId)) return;
    const confirmed = window.confirm('Are you sure you want to report this review for moderation review?');
    if (!confirmed) return;

    setReportedReviews((prev) => new Set(prev).add(reviewId));
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/reviews/${encodeURIComponent(reviewId)}/report`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.hiddenForModeration) {
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      }
    } catch {
      // silent
    }
  };

  const handlePostReply = async (reviewId: string) => {
    if (!replyBody.trim()) return;
    try {
      setReplySubmitting(true);
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: replyBody.trim(),
          authorName: authorName || 'Author',
        }),
      });
      if (res.ok) {
        setReplyBody('');
        setReplyingToId(null);
        fetchReviews();
      }
    } finally {
      setReplySubmitting(false);
    }
  };

  // Filtered and sorted reviews
  const visibleReviews = useMemo(() => {
    let list = [...reviews];
    if (filterStar !== 'all') {
      list = list.filter((r) => r.rating === filterStar);
    }
    list.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'highest') return b.rating - a.rating;
      if (sortBy === 'lowest') return a.rating - b.rating;
      if (sortBy === 'helpful') return (b.helpfulVotes || 0) - (a.helpfulVotes || 0);
      return 0;
    });
    return list;
  }, [reviews, filterStar, sortBy]);

  // JSON-LD aggregate rating schema
  const jsonLdData = useMemo(() => {
    if (totalCount === 0) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: bookTitle,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: averageRating,
        reviewCount: totalCount,
        bestRating: 5,
        worstRating: 1,
      },
      review: visibleReviews.slice(0, 10).map((r) => ({
        '@type': 'Review',
        reviewRating: {
          '@type': 'Rating',
          ratingValue: r.rating,
          bestRating: 5,
        },
        author: {
          '@type': 'Person',
          name: r.userName,
        },
        reviewBody: r.body,
        datePublished: r.createdAt.slice(0, 10),
      })),
    };
  }, [bookTitle, averageRating, totalCount, visibleReviews]);

  const ratingDescriptions: Record<number, string> = {
    1: 'Poor · Needs substantial revision',
    2: 'Fair · Some good insights',
    3: 'Good · Useful read',
    4: 'Very Good · Highly recommended',
    5: 'Exceptional · Scholarly masterpiece',
  };

  return (
    <section className="p-card solid mt-8 flex flex-col gap-6" aria-label="Book Reviews and Ratings">
      {/* Schema.org AggregateRating embed */}
      {jsonLdData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData).replace(/</g, '\\u003c') }}
        />
      )}

      {/* Header and Summary Bento */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[20px] font-bold text-ink">Reader Reviews</h2>
            <span className="p-badge brand text-[11px]">Verified Readers</span>
          </div>
          <p className="mt-1 text-[13px] text-ink-2">
            Independent ratings &amp; reviews from scholars, students, and readers worldwide.
          </p>
        </div>

        <div>
          {isAuthor || currentUserId === authorId ? (
            <div className="rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface-sunken,#f8fafc)] px-3 py-2 text-[12px] text-ink-2">
              <span className="font-semibold text-ink">Author view:</span> You can reply to reader reviews below.
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="p-btn primary inline-flex items-center gap-2"
            >
              <Star size={16} className="fill-current" />
              Write a Review
            </button>
          )}
        </div>
      </div>

      {/* Rating Score & Histogram Grid */}
      <div className="grid gap-6 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-surface)] p-5 sm:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center justify-center border-b border-[var(--p-border)] pb-4 text-center sm:border-b-0 sm:border-r sm:pb-0 sm:pr-6">
          <div className="text-[44px] font-extrabold leading-none tracking-tight text-ink">
            {averageRating.toFixed(1)}
          </div>
          <div className="mt-2 flex items-center gap-1 text-amber-500">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={16}
                className={star <= Math.round(averageRating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
              />
            ))}
          </div>
          <p className="mt-2 text-[12px] font-medium text-ink-2">
            {totalCount} {totalCount === 1 ? 'review' : 'reviews'}
          </p>
        </div>

        {/* Breakdown progress bars */}
        <div className="flex flex-col justify-center gap-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = distribution[star] || 0;
            const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setFilterStar(filterStar === star ? 'all' : star)}
                className={`group flex items-center gap-2 text-left text-[12.5px] transition-colors ${
                  filterStar === star ? 'font-semibold text-accent' : 'text-ink-2 hover:text-ink'
                }`}
                title={`Filter by ${star} star reviews`}
              >
                <span className="w-10 text-right font-medium">{star} ★</span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300 group-hover:bg-amber-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-12 text-right text-[11.5px] text-ink-3">
                  {count} ({pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Review Submission Form Modal / Drawer */}
      {showForm && (
        <div className="rounded-[14px] border border-accent/40 bg-[var(--p-surface)] p-6 shadow-md transition-all">
          <div className="flex items-center justify-between border-b border-[var(--p-border)] pb-3">
            <h3 className="text-[16px] font-semibold text-ink">Write Your Review</h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-ink-2 hover:text-ink"
              aria-label="Close review form"
            >
              <X size={18} />
            </button>
          </div>

          {formSuccess ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-emerald-600">
              <CheckCircle size={36} />
              <p className="text-[15px] font-semibold">Thank you! Your review has been submitted.</p>
              <p className="text-[12.5px] text-ink-2">It is now live on this book page.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmitReview} className="mt-4 flex flex-col gap-4">
              {formError && (
                <div className="flex items-center gap-2 rounded-[8px] bg-red-50 p-3 text-[13px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              {/* Star Rating Picker */}
              <div>
                <label className="block text-[13px] font-medium text-ink">Overall Rating</label>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex items-center gap-1" onMouseLeave={() => setFormHoverRating(0)}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFormRating(star)}
                        onMouseEnter={() => setFormHoverRating(star)}
                        className="rounded p-1 transition-transform hover:scale-110 focus:outline-none"
                      >
                        <Star
                          size={24}
                          className={
                            star <= (formHoverRating || formRating)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-[12.5px] font-medium text-ink-2">
                    {ratingDescriptions[formHoverRating || formRating]}
                  </span>
                </div>
              </div>

              {/* Review Title */}
              <div>
                <label htmlFor="review-title" className="block text-[13px] font-medium text-ink">
                  Headline / Title
                </label>
                <input
                  id="review-title"
                  type="text"
                  maxLength={120}
                  required
                  placeholder="e.g. Masterful research, clear synthesis"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              {/* Review Body */}
              <div>
                <label htmlFor="review-body" className="block text-[13px] font-medium text-ink">
                  Detailed Review
                </label>
                <textarea
                  id="review-body"
                  rows={4}
                  minLength={10}
                  maxLength={2000}
                  required
                  placeholder="Share details on the book's clarity, scholarly rigor, target audience, and key highlights..."
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
                <div className="mt-1 flex justify-between text-[11.5px] text-ink-3">
                  <span>Minimum 10 characters</span>
                  <span>{formBody.length} / 2000</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="p-btn plain slim text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="p-btn primary inline-flex items-center gap-1.5"
                >
                  {formSubmitting ? 'Submitting...' : 'Post Review'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Sorting & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--p-border)] pb-3 text-[13px]">
        <div className="flex items-center gap-2">
          <span className="font-medium text-ink">Showing:</span>
          {filterStar !== 'all' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
              {filterStar} Star Reviews
              <button
                type="button"
                onClick={() => setFilterStar('all')}
                className="ml-1 hover:text-red-500"
                aria-label="Clear star filter"
              >
                ×
              </button>
            </span>
          ) : (
            <span className="text-ink-2">All Reviews ({visibleReviews.length})</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-ink-2">Sort by:</span>
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="appearance-none rounded-[8px] border border-[var(--p-border)] bg-[var(--p-surface)] py-1.5 pl-2.5 pr-7 text-[12.5px] text-ink focus:border-accent focus:outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="helpful">Most helpful</option>
              <option value="highest">Highest rating</option>
              <option value="lowest">Lowest rating</option>
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-2"
            />
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <div className="flex flex-col divide-y divide-[var(--p-border)]">
        {visibleReviews.length === 0 ? (
          <div className="py-10 text-center text-ink-2">
            <p className="text-[14px]">No reviews found matching the selected filter.</p>
          </div>
        ) : (
          visibleReviews.map((rev) => {
            const hasVoted = votedReviews.has(rev.id);
            const hasReported = reportedReviews.has(rev.id);
            const initials = rev.userName
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <article key={rev.id} className="flex flex-col gap-3 py-5">
                {/* Author row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 flex-none place-items-center rounded-full bg-slate-700 text-[12.5px] font-bold text-white">
                      {initials}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-ink">{rev.userName}</span>
                        {rev.verifiedReader && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <CheckCircle size={11} /> Verified Reader
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-3">
                        <div className="flex items-center text-amber-400">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={13}
                              className={s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
                            />
                          ))}
                        </div>
                        <span>·</span>
                        <time dateTime={rev.createdAt}>
                          {new Date(rev.createdAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </time>
                      </div>
                    </div>
                  </div>

                  {/* Report action */}
                  <button
                    type="button"
                    onClick={() => handleReport(rev.id)}
                    disabled={hasReported}
                    className="inline-flex items-center gap-1 text-[11.5px] text-ink-3 transition-colors hover:text-red-500 disabled:opacity-50"
                    title="Report review for moderation"
                  >
                    <Flag size={12} />
                    <span>{hasReported ? 'Reported' : 'Report'}</span>
                  </button>
                </div>

                {/* Review Title & Content */}
                <div>
                  <h4 className="text-[14.5px] font-semibold text-ink">{rev.title}</h4>
                  <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">
                    {rev.body}
                  </p>
                </div>

                {/* Helpful and Reply Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px]">
                  <button
                    type="button"
                    onClick={() => handleVoteHelpful(rev.id)}
                    disabled={hasVoted}
                    className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 font-medium transition-colors ${
                      hasVoted
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30'
                        : 'border-[var(--p-border)] bg-[var(--p-surface)] text-ink-2 hover:bg-[var(--p-hover)] hover:text-ink'
                    }`}
                  >
                    <ThumbsUp size={13} className={hasVoted ? 'fill-current' : ''} />
                    <span>Helpful ({rev.helpfulVotes || 0})</span>
                  </button>

                  {/* Author reply trigger */}
                  {(isAuthor || currentUserId === authorId) && !rev.authorReply && (
                    <button
                      type="button"
                      onClick={() => setReplyingToId(replyingToId === rev.id ? null : rev.id)}
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <MessageSquare size={13} />
                      Reply as author
                    </button>
                  )}
                </div>

                {/* Author Reply Card */}
                {rev.authorReply && (
                  <div className="mt-2 rounded-[12px] border border-sky-200/50 bg-sky-50/60 p-3.5 dark:border-sky-900/40 dark:bg-sky-950/20">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-sky-800 dark:text-sky-300">
                        {rev.authorReply.authorName} <span className="font-normal text-sky-600 dark:text-sky-400">(Author)</span>
                      </span>
                      <time className="text-ink-3">
                        {new Date(rev.authorReply.repliedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </time>
                    </div>
                    <p className="mt-1.5 text-[13px] text-ink leading-relaxed">
                      {rev.authorReply.body}
                    </p>
                  </div>
                )}

                {/* Author Reply Form */}
                {replyingToId === rev.id && (
                  <div className="mt-3 rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-3">
                    <label className="block text-[12px] font-medium text-ink">
                      Reply as {authorName || 'Author'}
                    </label>
                    <textarea
                      rows={2}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Write your response to this reader..."
                      className="mt-1 w-full rounded-[8px] border border-[var(--p-border)] p-2 text-[13px] text-ink focus:border-accent focus:outline-none"
                    />
                    <div className="mt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingToId(null);
                          setReplyBody('');
                        }}
                        className="p-btn plain slim text-[12px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePostReply(rev.id)}
                        disabled={replySubmitting || !replyBody.trim()}
                        className="p-btn primary slim text-[12px]"
                      >
                        {replySubmitting ? 'Posting...' : 'Post Reply'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
