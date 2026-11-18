import type {
  BookAccessConfig,
  AccessCheckResult,
} from '@waims/types';
import { defaultMembershipService } from './subscription';

export class PaywallService {
  private bookConfigs = new Map<string, BookAccessConfig>();

  /**
   * Configures access level and preview chapter for a book.
   */
  public setBookAccessConfig(config: BookAccessConfig): void {
    this.bookConfigs.set(config.bookId, config);
  }

  /**
   * Retrieves book access configuration. If not set, defaults to paid with chapter-1 preview.
   */
  public getBookAccessConfig(bookId: string): BookAccessConfig {
    const existing = this.bookConfigs.get(bookId);
    if (existing) return existing;

    return {
      bookId,
      accessLevel: 'paid',
      previewChapterId: 'chapter-1',
      allowSampleAudio: true,
      priceInr: 499,
      priceUsd: 9.99,
    };
  }

  /**
   * Server-side deny-by-default access check for pages, audio, and PDF downloads.
   */
  public canAccessContent(params: {
    userId?: string;
    userRole?: string;
    isAuthorOrOwner?: boolean;
    bookId: string;
    chapterId?: string;
    contentType: 'page' | 'audio' | 'pdf';
  }): AccessCheckResult {
    const config = this.getBookAccessConfig(params.bookId);

    // Rule 1: Free open-access books
    if (config.accessLevel === 'free') {
      return {
        allowed: true,
        reason: 'free_book',
        bookId: params.bookId,
        chapterId: params.chapterId,
        previewChapterId: config.previewChapterId,
      };
    }

    // Rule 2: Authors / book owners have full access to their work
    if (params.isAuthorOrOwner) {
      return {
        allowed: true,
        reason: 'author_owner',
        bookId: params.bookId,
        chapterId: params.chapterId,
        previewChapterId: config.previewChapterId,
      };
    }

    // Rule 3: Editorial staff & Admins
    if (params.userRole === 'admin' || params.userRole === 'editor') {
      return {
        allowed: true,
        reason: 'editorial_admin',
        bookId: params.bookId,
        chapterId: params.chapterId,
        previewChapterId: config.previewChapterId,
      };
    }

    // Rule 4: Preview chapter (applies to page reading and sample audio, but NEVER full PDF)
    const isPreview = params.chapterId === config.previewChapterId;
    if (isPreview) {
      if (params.contentType === 'page') {
        return {
          allowed: true,
          reason: 'preview_chapter',
          bookId: params.bookId,
          chapterId: params.chapterId,
          previewChapterId: config.previewChapterId,
        };
      }

      if (params.contentType === 'audio' && config.allowSampleAudio) {
        return {
          allowed: true,
          reason: 'preview_chapter',
          bookId: params.bookId,
          chapterId: params.chapterId,
          previewChapterId: config.previewChapterId,
        };
      }

      if (params.contentType === 'pdf') {
        return {
          allowed: false,
          reason: 'membership_required',
          bookId: params.bookId,
          chapterId: params.chapterId,
          previewChapterId: config.previewChapterId,
          requiresPlan: 'reader_monthly',
          message: 'Full PDF downloads require an active WAIMS Scholar Membership.',
        };
      }
    }

    // Rule 5: Active or grace-period member
    if (params.userId) {
      const activeSub = defaultMembershipService.getUserActiveSubscription(params.userId);
      if (activeSub) {
        return {
          allowed: true,
          reason: activeSub.status === 'past_due' ? 'grace_period' : 'active_member',
          bookId: params.bookId,
          chapterId: params.chapterId,
          previewChapterId: config.previewChapterId,
        };
      }
    }

    // Default deny: Non-member on paid content
    return {
      allowed: false,
      reason: 'membership_required',
      bookId: params.bookId,
      chapterId: params.chapterId,
      previewChapterId: config.previewChapterId,
      requiresPlan: 'reader_monthly',
      message: 'This monograph is part of the WAIMS Scholar Library. Unlock access or read the free preview chapter.',
    };
  }

  public reset(): void {
    this.bookConfigs.clear();
  }
}

export const defaultPaywallService = new PaywallService();

