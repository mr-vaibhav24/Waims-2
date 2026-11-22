import crypto from 'node:crypto';
import type {
  AudioAddon,
  BookReview,
  AudioBadge,
  ProfileBuilderData,
  PressRelease,
  CopyrightRegistration,
  PeriodicalIssue,
  CallForPapers,
  SubmitReviewInput,
  ChapterReviewAction,
} from '@waims/types';

export class ScreenApisStore {
  private audioAddons = new Map<string, AudioAddon[]>();
  private reviews = new Map<string, BookReview[]>();
  private audioBadges = new Map<string, AudioBadge>();
  private profileBuilders = new Map<string, ProfileBuilderData>();
  private pressReleases: PressRelease[] = [];
  private copyrights = new Map<string, CopyrightRegistration>();
  private issues = new Map<string, PeriodicalIssue[]>();
  private cfps = new Map<string, CallForPapers[]>();
  private chapterQueues = new Map<string, Array<{
    id: string;
    bookId: string;
    bookTitle: string;
    chapterNumber: number;
    title: string;
    authorName: string;
    authorEmail: string;
    wordCount: number;
    pageCount: number;
    status: 'pending' | 'approved' | 'revision_requested' | 'trimmed';
    submittedAt: string;
    abstract?: string;
    contentSnippet?: string;
  }>>();

  public clear(): void {
    this.audioAddons.clear();
    this.reviews.clear();
    this.audioBadges.clear();
    this.profileBuilders.clear();
    this.pressReleases = [];
    this.copyrights.clear();
    this.issues.clear();
    this.cfps.clear();
    this.chapterQueues.clear();
    this.chapterReviewHistory = [];
  }

  // P3-T05 Audio Add-ons
  public getAudioAddons(bookId: string): AudioAddon[] {
    if (!this.audioAddons.has(bookId)) {
      this.audioAddons.set(bookId, [
        {
          id: `addon-${bookId}-ai`,
          bookId,
          name: 'AI Neural Narration (ElevenLabs / Azure HD)',
          type: 'ai_narration',
          price: 2999,
          currency: 'INR',
          status: 'available',
        },
        {
          id: `addon-${bookId}-human`,
          bookId,
          name: 'Studio Human Narration (Voice Artist)',
          type: 'human_narration',
          price: 14999,
          currency: 'INR',
          status: 'available',
        },
        {
          id: `addon-${bookId}-sync`,
          bookId,
          name: 'Karaoke Read-Along Word Alignment',
          type: 'read_along_sync',
          price: 1499,
          currency: 'INR',
          status: 'available',
        },
      ]);
    }
    return this.audioAddons.get(bookId)!;
  }

  public orderAudioAddon(bookId: string, addonType: string): AudioAddon {
    const list = this.getAudioAddons(bookId);
    const item = list.find((a) => a.type === addonType);
    if (!item) {
      throw new Error('ADDON_NOT_FOUND');
    }
    item.status = 'ordered';
    return item;
  }

  // P3-T07 Reviews & Ratings
  public getBookReviews(bookId: string): {
    reviews: BookReview[];
    averageRating: number;
    totalCount: number;
  } {
    const list = (this.reviews.get(bookId) || []).filter((r) => r.status === 'approved');
    const totalCount = list.length;
    const averageRating = totalCount
      ? Number((list.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1))
      : 0;
    return { reviews: list, averageRating, totalCount };
  }

  public submitReview(
    bookId: string,
    userId: string,
    userName: string,
    input: SubmitReviewInput,
    options?: { authorId?: string; isVerifiedReader?: boolean }
  ): BookReview {
    // P3-T07: Authors cannot review their own work
    if (options?.authorId && options.authorId === userId) {
      throw new Error('SELF_REVIEW_PROHIBITED');
    }

    const review: BookReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      bookId,
      userId,
      userName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verifiedReader: options?.isVerifiedReader ?? true,
      helpfulVotes: 0,
      reportedCount: 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    const current = this.reviews.get(bookId) || [];
    current.push(review);
    this.reviews.set(bookId, current);
    return review;
  }

  public voteReviewHelpful(reviewId: string): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.helpfulVotes = (r.helpfulVotes || 0) + 1;
        return r;
      }
    }
    return null;
  }

  public reportReview(reviewId: string): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.reportedCount = (r.reportedCount || 0) + 1;
        // Automatically hide and require re-moderation after 3 reports
        if (r.reportedCount >= 3) {
          r.status = 'pending';
        }
        return r;
      }
    }
    return null;
  }

  public addAuthorReply(
    reviewId: string,
    authorName: string,
    body: string
  ): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.authorReply = {
          authorName,
          body,
          repliedAt: new Date().toISOString(),
        };
        return r;
      }
    }
    return null;
  }

  public listPendingReviews(): BookReview[] {
    const all: BookReview[] = [];
    for (const list of this.reviews.values()) {
      all.push(...list.filter((r) => r.status === 'pending' || (r.reportedCount ?? 0) > 0));
    }
    return all;
  }

  public moderateReview(
    reviewId: string,
    status: 'approved' | 'rejected' | 'pending' | 'deleted'
  ): BookReview | null {
    for (const [bookId, list] of this.reviews.entries()) {
      const idx = list.findIndex((item) => item.id === reviewId);
      if (idx !== -1) {
        if (status === 'deleted') {
          const removed = list.splice(idx, 1)[0];
          this.reviews.set(bookId, list);
          return removed;
        }
        const r = list[idx];
        r.status = status;
        return r;
      }
    }
    return null;
  }

  public getReviewJsonLd(bookId: string, bookTitle: string) {
    const { reviews, averageRating, totalCount } = this.getBookReviews(bookId);
    return {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: bookTitle,
      ...(totalCount > 0
        ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: averageRating,
            reviewCount: totalCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.map((r) => ({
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
        }
        : {}),
    };
  }

  // P3-T08 Audio Badges
  public getAudioBadge(bookId: string): AudioBadge {
    return this.audioBadges.get(bookId) || { bookId, hasAudio: false };
  }

  public setAudioBadge(badge: AudioBadge): void {
    this.audioBadges.set(badge.bookId, badge);
  }

  public listAudioBadges(filters?: { language?: string; stream?: string; maxDuration?: number }): AudioBadge[] {
    let list = Array.from(this.audioBadges.values());
    if (filters?.language) {
      list = list.filter((b) => !b.language || b.language === filters.language);
    }
    if (filters?.stream) {
      list = list.filter((b) => !b.stream || b.stream.toLowerCase() === filters.stream?.toLowerCase());
    }
    if (filters?.maxDuration) {
      list = list.filter((b) => (b.durationMinutes ?? 0) <= filters.maxDuration!);
    }
    return list;
  }

  // P4-T04 Institution Review Action
  private chapterReviewHistory: Array<{
    institutionId: string;
    chapterId: string;
    action: string;
    newOrder?: number;
    feedback?: string;
    auditedAt: string;
  }> = [];

  public getInstitutionChapters(institutionId: string) {
    let list = this.chapterQueues.get(institutionId);
    if (!list) {
      list = [
        {
          id: 'chap-101',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 1,
          title: 'Foundational Syntax Trees and Formal Grammars',
          authorName: 'Dr. Priya Nair',
          authorEmail: 'priya.nair@institution.edu',
          wordCount: 4200,
          pageCount: 14,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          abstract: 'An investigation into syntactic transformations and context-free grammars for modern NLP parsers.',
          contentSnippet: 'Recent developments in parsing algorithms necessitate a renewed formalization of syntactic dependencies...',
        },
        {
          id: 'chap-102',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 2,
          title: 'Semantic Vector Spaces and Neural Embeddings',
          authorName: 'Prof. Ramesh Kulkarni',
          authorEmail: 'ramesh.k@institution.edu',
          wordCount: 5100,
          pageCount: 17,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          abstract: 'Analyzing geometric properties of dense embedding spaces across multi-lingual corpora.',
          contentSnippet: 'Vector representations of lexical units capture subtle relational analogies across disparate languages...',
        },
        {
          id: 'chap-103',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 3,
          title: 'Ethical Implications in Automated Speech Recognition',
          authorName: 'Dr. Kavita Bansal',
          authorEmail: 'kavita.b@institution.edu',
          wordCount: 3800,
          pageCount: 12,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          abstract: 'Addressing regional dialect bias and privacy safeguards in edge speech processing pipelines.',
          contentSnippet: 'Speech recognition deployments in multilingual territories face significant parity challenges...',
        },
      ];
      this.chapterQueues.set(institutionId, list);
    }
    return list;
  }

  public reviewChapterAction(institutionId: string, action: ChapterReviewAction) {
    const entry = {
      institutionId,
      chapterId: action.chapterId,
      action: action.action,
      newOrder: action.newOrder,
      feedback: action.feedback,
      auditedAt: new Date().toISOString(),
    };
    this.chapterReviewHistory.push(entry);

    // Update queue state
    const queue = this.getInstitutionChapters(institutionId);
    const target = queue.find((c) => c.id === action.chapterId);
    if (target) {
      if (action.action === 'approve') {
        target.status = 'approved';
      } else if (action.action === 'request_revision') {
        target.status = 'revision_requested';
      } else if (action.action === 'trim') {
        target.status = 'trimmed';
      } else if (action.action === 'reorder' && action.newOrder != null) {
        target.chapterNumber = action.newOrder;
        queue.sort((a, b) => a.chapterNumber - b.chapterNumber);
      }
    }

    return {
      ok: true,
      institutionId,
      action: action.action,
      chapterId: action.chapterId,
      historyCount: this.chapterReviewHistory.filter((h) => h.institutionId === institutionId).length,
      auditedAt: entry.auditedAt,
    };
  }

  public getChapterReviewHistory(institutionId: string) {
    return this.chapterReviewHistory.filter((h) => h.institutionId === institutionId);
  }

  // P4-T06 Profile Builder Data
  public getProfileBuilderData(institutionId: string): ProfileBuilderData | null {
    return this.profileBuilders.get(institutionId) ?? null;
  }

  public saveProfileBuilderData(data: ProfileBuilderData): ProfileBuilderData {
    this.profileBuilders.set(data.institutionId, data);
    return data;
  }

  // P5-T09 Press Releases
  public getPressReleases(): PressRelease[] {
    return [...this.pressReleases];
  }

  public createPressRelease(input: Omit<PressRelease, 'id' | 'createdAt'>): PressRelease {
    const item: PressRelease = {
      id: `pr-${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.pressReleases.push(item);
    return item;
  }

  // P6-T05 Copyright Registration
  public getCopyright(bookId: string): CopyrightRegistration | null {
    return this.copyrights.get(bookId) ?? null;
  }

  public submitCopyright(bookId: string, diaryNumber?: string): CopyrightRegistration {
    const item: CopyrightRegistration = {
      id: `cr-${bookId}`,
      bookId,
      diaryNumber: diaryNumber || `IN-ROC-${Math.floor(100000 + Math.random() * 900000)}/2026-CO`,
      status: 'submitted',
      filedAt: new Date().toISOString(),
    };
    this.copyrights.set(bookId, item);
    return item;
  }

  // P7-T09 Periodical Issues & CFP
  public getPeriodicalIssues(periodicalId: string): PeriodicalIssue[] {
    return this.issues.get(periodicalId) ?? [];
  }

  public addPeriodicalIssue(issue: PeriodicalIssue): PeriodicalIssue {
    const current = this.issues.get(issue.periodicalId) ?? [];
    current.push(issue);
    this.issues.set(issue.periodicalId, current);
    return issue;
  }

  public getCallForPapers(periodicalId: string): CallForPapers[] {
    return this.cfps.get(periodicalId) ?? [];
  }

  public addCallForPapers(cfp: CallForPapers): CallForPapers {
    const current = this.cfps.get(cfp.periodicalId) ?? [];
    current.push(cfp);
    this.cfps.set(cfp.periodicalId, current);
    return cfp;
  }
}

declare global {
  var __screenApisStore: ScreenApisStore | undefined;
}

export const defaultScreenApisStore = (globalThis.__screenApisStore ??= new ScreenApisStore());
