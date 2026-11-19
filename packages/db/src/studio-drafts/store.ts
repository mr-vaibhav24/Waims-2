import crypto from 'node:crypto';
import {
  sanitizeEditorPasteHtml,
  validateTiptapDoc,
  STUDIO_DRAFT_MAX_BYTES,
  STUDIO_DRAFT_MAX_CHAPTERS,
  type SaveStudioDraftRequest,
  type StudioDraft,
} from '@waims/types';

const SAFE_DRAFT_ID = /^[a-zA-Z0-9_-]{1,128}$/;

export type StudioDraftErrorCode =
  | 'INVALID_ID'
  | 'NOT_FOUND'
  | 'TOO_LARGE'
  | 'TOO_MANY_CHAPTERS'
  | 'VERSION_CONFLICT'
  | 'INVALID_TIPTAP_DOC';

export class StudioDraftError extends Error {
  public readonly code: StudioDraftErrorCode;
  public readonly status: number;
  public readonly currentVersion?: number;

  constructor(
    code: StudioDraftErrorCode,
    message: string,
    status: number,
    currentVersion?: number
  ) {
    super(message);
    this.name = 'StudioDraftError';
    this.code = code;
    this.status = status;
    this.currentVersion = currentVersion;
  }
}

export interface StudioDraftSummary {
  id: string;
  title: string;
  chapterCount: number;
  font?: StudioDraft['font'];
  ink?: StudioDraft['ink'];
  version: number;
  updatedAt: string;
}

export class StudioDraftStore {
  private readonly drafts = new Map<string, StudioDraft>();

  private assertValidId(id: string): void {
    if (!SAFE_DRAFT_ID.test(id)) {
      throw new StudioDraftError('INVALID_ID', 'Invalid draft identifier', 400);
    }
  }

  private sanitizePayload(input: SaveStudioDraftRequest): {
    title: string;
    chapters: StudioDraft['chapters'];
    font?: StudioDraft['font'];
    ink?: StudioDraft['ink'];
    meta?: StudioDraft['meta'];
  } {
    if (input.chapters.length > STUDIO_DRAFT_MAX_CHAPTERS) {
      throw new StudioDraftError(
        'TOO_MANY_CHAPTERS',
        `Draft cannot exceed ${STUDIO_DRAFT_MAX_CHAPTERS} chapters`,
        400
      );
    }

    const sanitizedChapters = input.chapters.map((ch) => {
      if (ch.tiptapDoc) {
        const val = validateTiptapDoc(ch.tiptapDoc);
        if (!val.valid) {
          throw new StudioDraftError(
            'INVALID_TIPTAP_DOC',
            `Invalid Tiptap doc in chapter "${ch.title || ch.id}": ${val.errors.join('; ')}`,
            400
          );
        }
      }
      return {
        id: ch.id.trim(),
        title: ch.title.trim(),
        html: sanitizeEditorPasteHtml(ch.html),
        tiptapDoc: ch.tiptapDoc,
      };
    });

    const payload = {
      title: input.title.trim(),
      chapters: sanitizedChapters,
      font: input.font,
      ink: input.ink,
      meta: input.meta,
    };

    const byteSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (byteSize > STUDIO_DRAFT_MAX_BYTES) {
      throw new StudioDraftError(
        'TOO_LARGE',
        'Draft exceeds the 2 MB size limit',
        413
      );
    }

    return payload;
  }

  public listByOwner(ownerId: string): StudioDraft[] {
    return Array.from(this.drafts.values())
      .filter((d) => d.ownerId === ownerId && d.deletedAt === null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getForOwner(id: string, ownerId: string): StudioDraft | null {
    if (!SAFE_DRAFT_ID.test(id)) return null;
    const draft = this.drafts.get(id);
    if (!draft || draft.deletedAt !== null || draft.ownerId !== ownerId) {
      return null;
    }
    return draft;
  }

  public createForOwner(
    ownerId: string,
    input: Partial<SaveStudioDraftRequest> = {}
  ): StudioDraft {
    const id = crypto.randomUUID();
    const chapters = input.chapters ?? [
      { id: crypto.randomUUID(), title: 'Chapter 1', html: '' },
    ];
    return this.upsertForOwner(id, ownerId, {
      title: input.title ?? '',
      chapters,
      font: input.font,
      ink: input.ink,
      meta: input.meta,
    });
  }

  public upsertForOwner(
    id: string,
    ownerId: string,
    input: SaveStudioDraftRequest
  ): StudioDraft {
    this.assertValidId(id);
    const sanitized = this.sanitizePayload(input);
    const existing = this.drafts.get(id);
    const now = new Date().toISOString();

    if (existing) {
      // Owner-only, deny by default: 404 for another user's draft or soft-deleted draft
      if (existing.ownerId !== ownerId || existing.deletedAt !== null) {
        throw new StudioDraftError('NOT_FOUND', 'Draft not found', 404);
      }
      if (input.version !== undefined && input.version !== existing.version) {
        throw new StudioDraftError(
          'VERSION_CONFLICT',
          'Draft has a newer version on the server',
          409,
          existing.version
        );
      }

      const updated: StudioDraft = {
        ...existing,
        title: sanitized.title,
        chapters: sanitized.chapters,
        font: sanitized.font ?? existing.font,
        ink: sanitized.ink ?? existing.ink,
        meta: sanitized.meta ?? existing.meta,
        version: existing.version + 1,
        updatedAt: now,
      };
      this.drafts.set(id, updated);
      return updated;
    }

    // Creating a new draft under a specific client-generated ID
    if (input.version !== undefined && input.version !== 0) {
      throw new StudioDraftError(
        'VERSION_CONFLICT',
        'Version mismatch for new draft',
        409,
        0
      );
    }

    const created: StudioDraft = {
      id,
      ownerId,
      title: sanitized.title,
      chapters: sanitized.chapters,
      font: sanitized.font,
      ink: sanitized.ink,
      meta: sanitized.meta,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.drafts.set(id, created);
    return created;
  }

  public softDeleteForOwner(id: string, ownerId: string): boolean {
    if (!SAFE_DRAFT_ID.test(id)) return false;
    const existing = this.drafts.get(id);
    if (!existing || existing.ownerId !== ownerId || existing.deletedAt !== null) {
      return false;
    }
    this.drafts.set(id, {
      ...existing,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return true;
  }

  public clear(): void {
    this.drafts.clear();
  }
}

const g_studioDrafts = globalThis as unknown as {
  __waimsStudioDraftStore?: StudioDraftStore;
};
export const defaultStudioDraftStore: StudioDraftStore =
  (g_studioDrafts.__waimsStudioDraftStore ??= new StudioDraftStore());
