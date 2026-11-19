import crypto from 'node:crypto';
import {
  PublishBookSchema,
  type PublishBookInput,
  type PublishResult,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { defaultEditorialDeskEngine } from '../editorial-desk/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultPageDataService } from '../page-data/page-data-service';
import { NotificationService } from '../notifications';

export class PublishPipelineError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'PublishPipelineError';
    this.code = code;
    this.status = status;
  }
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.slice(0, 80) || `book-${Date.now()}`;
}

export class PublishPipelineService {
  /**
   * Publishes an approved book to the catalog, links or issues its acceptance certificate,
   * registers its downloadable assets in DownloadsPrintStore, and records audit trail.
   */
  public async publishApprovedBook(
    input: PublishBookInput,
    actor: { id: string; role: string }
  ): Promise<PublishResult> {
    const parsed = PublishBookSchema.parse(input);
    const nowIso = new Date().toISOString();
    // 1. Verify Editorial Approval
    const tickets = defaultEditorialDeskEngine.listTicketsForActor({ id: 'system', role: 'admin' });
    const relatedTicket = tickets.find(
      (t) =>
        t.submissionId === parsed.submissionId ||
        (parsed.publicationId && t.publicationId === parsed.publicationId)
    );

    const publicationId = parsed.publicationId || relatedTicket?.publicationId || crypto.randomUUID();
    const slug = parsed.slug || slugify(parsed.title);

    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';

    if (relatedTicket) {
      if (relatedTicket.column !== 'approved' && !parsed.forcePublish && !isAdmin) {
        throw new PublishPipelineError(
          'NOT_APPROVED',
          `Publication submission "${parsed.submissionId}" has not received final editorial approval (current status: ${relatedTicket.column}).`,
          400
        );
      }
    } else if (!parsed.forcePublish && !isAdmin) {
      // If no ticket found and not admin / forcePublish, reject
      throw new PublishPipelineError(
        'SUBMISSION_NOT_FOUND',
        `No review record found for submission "${parsed.submissionId}". Editorial approval is required to publish.`,
        404
      );
    }

    // 2. Link or issue Acceptance Certificate
    let certificate = defaultAcceptanceCertificateStore.getBySubmissionId(parsed.submissionId);
    if (!certificate) {
      certificate = await defaultAcceptanceCertificateStore.issueOnApproval(
        {
          submissionId: parsed.submissionId,
          publicationId,
          workType: 'book',
          title: parsed.title,
          authors: [
            {
              name: parsed.authorName,
              email: parsed.authorEmail,
              userId: parsed.authorId,
            },
          ],
          isbn: parsed.isbn ?? null,
          approvingRole: 'Editorial Board',
          peerReviewed: parsed.peerReviewed,
        },
        actor
      );
    }

    // 3. Register in Downloads & Print Store (F7 / R1)
    defaultDownloadsPrintStore.registerPublishedBook({
      id: publicationId,
      slug,
      title: parsed.title,
      authorName: parsed.authorName,
      ownerId: parsed.authorId,
      isPaid: parsed.isPaid,
      allowDownload: parsed.allowDownload,
      chapters: parsed.chapters.map((ch, idx) => ({
        id: ch.id,
        title: ch.title,
        chapterNumber: ch.chapterNumber ?? idx + 1,
        html: ch.html ?? ch.contentHtml ?? `<p>${ch.title}</p>`,
      })),
    });

    // 4. Register Dynamic Publication in Catalog (PageDataService)
    const totalPages = parsed.chapters.reduce((sum, ch) => sum + (ch.pageCount || 1), 0);
    defaultPageDataService.registerDynamicPublication({
      book: {
        id: publicationId,
        type: 'book',
        title: parsed.title,
        subtitle: parsed.subtitle ?? null,
        hindiTitle: parsed.hindiTitle ?? null,
        description: parsed.description ?? null,
        hindiDescription: parsed.hindiDescription ?? null,
        slug,
        bookType: parsed.bookType ?? 'common',
        theme: parsed.theme ?? parsed.stream ?? null,
        keywords: [],
        language: parsed.language,
        isbn: parsed.isbn ?? null,
        doi: parsed.doi ?? null,
        pageCount: totalPages,
        capacityPages: null,
        currentPages: totalPages,
        coverUrl: parsed.coverUrl ?? null,
        status: 'published',
        authorId: parsed.authorId,
        publishedAt: nowIso,
        isSample: false,
      },
      author: {
        id: parsed.authorId,
        name: parsed.authorName,
        title: null,
        phdStream: null,
        designation: null,
        institution: null,
        academicSummary: null,
        photoUrl: null,
        orcidId: null,
        googleScholarId: null,
        websiteUrl: null,
        joinedAt: nowIso,
        isSample: false,
      },
      chapters: parsed.chapters.map((ch, idx) => ({
        id: ch.id,
        bookId: publicationId,
        authorId: parsed.authorId,
        chapterNumber: ch.chapterNumber ?? idx + 1,
        title: ch.title,
        abstract: ch.abstract ?? null,
        pageCount: ch.pageCount,
        wordCount: 0,
        status: 'published',
      })),
    });

    // 5. Audit Logging
    await logAuditEvent({
      action: 'publication_published',
      userId: actor.id,
      resourceType: 'publication',
      resourceId: publicationId,
      details: {
        title: parsed.title,
        slug,
        submissionId: parsed.submissionId,
        certificateRegNo: certificate.registrationNumber,
        allowDownload: parsed.allowDownload,
        isPaid: parsed.isPaid,
      },
    });

    // 6. Notify Author (if email provided)
    if (parsed.authorEmail) {
      try {
        await NotificationService.notify({
          userId: parsed.authorId,
          userEmail: parsed.authorEmail,
          userName: parsed.authorName,
          event: 'editorial.status_changed',
          category: 'editorial',
          title: `Book Published: "${parsed.title}"`,
          message: `Congratulations! Your publication is now live in the WAIMS catalog with Acceptance Certificate ${certificate.registrationNumber}.`,
          actionUrl: `/catalog/${slug}`,
        });
      } catch {
        // notification failure should not block publishing
      }
    }

    return {
      success: true,
      publicationId,
      slug,
      status: 'published',
      title: parsed.title,
      certificateRegNo: certificate.registrationNumber,
      certificateVerifyUrl: certificate.verifyUrl,
      downloadsRegistered: true,
      allowDownload: parsed.allowDownload,
      isPaid: parsed.isPaid,
      publishedAt: nowIso,
    };
  }
}

const g_publishPipeline = globalThis as unknown as {
  __waimsPublishPipelineService?: PublishPipelineService;
};

export const defaultPublishPipelineService: PublishPipelineService =
  (g_publishPipeline.__waimsPublishPipelineService ??= new PublishPipelineService());
