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
  ChapterReviewAction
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

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    // Seed sample audio badge
    this.audioBadges.set('book-sample-1', {
      bookId: 'book-sample-1',
      hasAudio: true,
      format: 'ai',
      sampleUrl: '/audio/sample-1.mp3',
      durationMinutes: 45
    });

    // Seed sample review
    this.reviews.set('book-sample-1', [
      {
        id: 'rev-1',
        bookId: 'book-sample-1',
        userId: 'user-reader-1',
        userName: 'Aarav Sharma',
        rating: 5,
        title: 'Outstanding Scholarly Work',
        body: 'Thoroughly researched and beautifully presented in WAIMS reader.',
        verifiedReader: true,
        status: 'approved',
        createdAt: new Date().toISOString()
      }
    ]);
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
          status: 'available'
        },
        {
          id: `addon-${bookId}-human`,
          bookId,
          name: 'Studio Human Narration (Voice Artist)',
          type: 'human_narration',
          price: 14999,
          currency: 'INR',
          status: 'available'
        },
        {
          id: `addon-${bookId}-sync`,
          bookId,
          name: 'Karaoke Read-Along Word Alignment',
          type: 'read_along_sync',
          price: 1499,
          currency: 'INR',
          status: 'available'
        }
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
  public getBookReviews(bookId: string): { reviews: BookReview[]; averageRating: number; totalCount: number } {
    const list = (this.reviews.get(bookId) || []).filter((r) => r.status === 'approved');
    const totalCount = list.length;
    const averageRating = totalCount ? Number((list.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1)) : 0;
    return { reviews: list, averageRating, totalCount };
  }

  public submitReview(bookId: string, userId: string, userName: string, input: SubmitReviewInput): BookReview {
    const review: BookReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      bookId,
      userId,
      userName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verifiedReader: true,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    const current = this.reviews.get(bookId) || [];
    current.push(review);
    this.reviews.set(bookId, current);
    return review;
  }

  public listPendingReviews(): BookReview[] {
    const all: BookReview[] = [];
    for (const list of this.reviews.values()) {
      all.push(...list.filter((r) => r.status === 'pending'));
    }
    return all;
  }

  public moderateReview(reviewId: string, status: 'approved' | 'rejected'): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.status = status;
        return r;
      }
    }
    return null;
  }

  // P3-T08 Audio Badges
  public getAudioBadge(bookId: string): AudioBadge {
    return this.audioBadges.get(bookId) || { bookId, hasAudio: false };
  }

  public setAudioBadge(badge: AudioBadge) {
    this.audioBadges.set(badge.bookId, badge);
  }

  // P4-T04 Institution Review Action
  public reviewChapterAction(institutionId: string, action: ChapterReviewAction) {
    return { ok: true, institutionId, action: action.action, chapterId: action.chapterId };
  }

  // P4-T06 Profile Builder Data
  public getProfileBuilderData(institutionId: string): ProfileBuilderData {
    return (
      this.profileBuilders.get(institutionId) || {
        institutionId,
        version: 1,
        puckBlocks: { root: { title: 'Institutional Research Archive' } },
        published: true,
        updatedAt: new Date().toISOString()
      }
    );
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
      createdAt: new Date().toISOString()
    };
    this.pressReleases.push(item);
    return item;
  }

  // P6-T05 Copyright Registration
  public getCopyright(bookId: string): CopyrightRegistration {
    return this.copyrights.get(bookId) || { id: `cr-${bookId}`, bookId, status: 'draft' };
  }

  public submitCopyright(bookId: string, diaryNumber?: string): CopyrightRegistration {
    const item: CopyrightRegistration = {
      id: `cr-${bookId}`,
      bookId,
      diaryNumber: diaryNumber || `IN-ROC-${Math.floor(100000 + Math.random() * 900000)}/2026-CO`,
      status: 'submitted',
      filedAt: new Date().toISOString()
    };
    this.copyrights.set(bookId, item);
    return item;
  }

  // P7-T09 Periodical Issues & CFP
  public getPeriodicalIssues(periodicalId: string): PeriodicalIssue[] {
    return (
      this.issues.get(periodicalId) || [
        {
          id: `iss-${periodicalId}-1`,
          periodicalId,
          volume: 12,
          issueNumber: 4,
          title: 'Quarterly Scientific Review — Winter Edition',
          publicationDate: '2026-12-01',
          articlesCount: 8
        }
      ]
    );
  }

  public getCallForPapers(periodicalId: string): CallForPapers[] {
    return (
      this.cfps.get(periodicalId) || [
        {
          id: `cfp-${periodicalId}-1`,
          periodicalId,
          title: 'Special Issue on Neural Linguistic Models & Indic Digital Humanities',
          description: 'Submissions invited for peer-reviewed research papers.',
          topics: ['NLP', 'Indic Humanities', 'RAG Retrieval', 'Vector Semantics'],
          deadline: '2027-02-28',
          status: 'open'
        }
      ]
    );
  }
}

declare global {
  var __screenApisStore: ScreenApisStore | undefined;
}

export const defaultScreenApisStore = (globalThis.__screenApisStore ??= new ScreenApisStore());

