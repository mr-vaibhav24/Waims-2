import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';

describe('P3-T07: Public reviews and star ratings', () => {
  const bookId = 'book-test-p3-t07';

  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('submits a review, prevents self-reviews, and computes aggregate rating', () => {
    // 1. Submit review
    const review = defaultScreenApisStore.submitReview(bookId, 'reader-1', 'Dr. Sharma', {
      rating: 5,
      title: 'Groundbreaking analysis',
      body: 'Essential reading with rigorous methodologies and comprehensive synthesis.',
    }, {
      isVerifiedReader: true,
      authorId: 'author-original',
    });

    expect(review.id).toBeDefined();
    expect(review.rating).toBe(5);
    expect(review.verifiedReader).toBe(true);

    // Approve the review
    defaultScreenApisStore.moderateReview(review.id, 'approved');

    // 2. Fetch reviews and aggregate stats
    const stats = defaultScreenApisStore.getBookReviews(bookId);
    expect(stats.totalCount).toBe(1);
    expect(stats.averageRating).toBe(5);
    expect(stats.reviews[0]?.title).toBe('Groundbreaking analysis');

    // 3. Self-review prohibition: Author cannot review their own book
    expect(() => {
      defaultScreenApisStore.submitReview(bookId, 'author-original', 'Author Name', {
        rating: 5,
        title: 'I wrote a great book',
        body: 'Self praising review that violates community rules.',
      }, {
        authorId: 'author-original',
      });
    }).toThrow('SELF_REVIEW_PROHIBITED');
  });

  it('supports helpful upvoting, report threshold, and author replies', () => {
    const r = defaultScreenApisStore.submitReview(bookId, 'reader-2', 'Aarav Patel', {
      rating: 4,
      title: 'Very practical and well organized',
      body: 'Clear chapters with helpful diagrams, though chapter 4 could have more code samples.',
    });

    defaultScreenApisStore.moderateReview(r.id, 'approved');

    // Helpful voting
    const voted = defaultScreenApisStore.voteReviewHelpful(r.id);
    expect(voted?.helpfulVotes).toBe(1);

    // Author reply
    const replied = defaultScreenApisStore.addAuthorReply(
      r.id,
      'Prof. Sen (Author)',
      'Thank you Aarav! We will add extra repository links in the next digital edition.'
    );
    expect(replied?.authorReply?.authorName).toBe('Prof. Sen (Author)');
    expect(replied?.authorReply?.body).toContain('repository links');

    // Report threshold (3 reports re-queues to pending)
    defaultScreenApisStore.reportReview(r.id);
    defaultScreenApisStore.reportReview(r.id);
    const rep3 = defaultScreenApisStore.reportReview(r.id);
    expect(rep3?.reportedCount).toBe(3);
    expect(rep3?.status).toBe('pending');

    // Pending review should not appear in approved public getBookReviews
    const publicStats = defaultScreenApisStore.getBookReviews(bookId);
    expect(publicStats.totalCount).toBe(0);
  });

  it('generates valid AggregateRating JSON-LD schema markup', () => {
    const rev1 = defaultScreenApisStore.submitReview(bookId, 'u1', 'Reviewer 1', {
      rating: 5,
      title: 'Five stars',
      body: 'Exemplary work in this topic.',
    });
    const rev2 = defaultScreenApisStore.submitReview(bookId, 'u2', 'Reviewer 2', {
      rating: 4,
      title: 'Four stars',
      body: 'Strong execution across chapters.',
    });
    defaultScreenApisStore.moderateReview(rev1.id, 'approved');
    defaultScreenApisStore.moderateReview(rev2.id, 'approved');

    const jsonLd = defaultScreenApisStore.getReviewJsonLd(bookId, 'Modern Science Compendium');
    expect(jsonLd['@type']).toBe('Book');
    expect(jsonLd.aggregateRating?.ratingValue).toBe(4.5);
    expect(jsonLd.aggregateRating?.reviewCount).toBe(2);
    expect(jsonLd.review).toHaveLength(2);
  });
});
