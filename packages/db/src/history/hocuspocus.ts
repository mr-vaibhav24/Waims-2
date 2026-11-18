import { defaultAuthEngine } from '../auth';
import { defaultDocumentHistoryStore } from './store';
import { extractPlainText, calculateContentStats } from './prosemirror';

export interface SocketAuthContext {
  userId: string;
  userName: string;
  userRole: string;
  allowedDocumentIds: string[];
}

const SAFE_DOCUMENT_NAME = /^[a-zA-Z0-9:_-]{2,128}$/;

export class SocketAuthGuard {
  /**
   * Enforces OWASP A01 Access Control (deny by default):
   * Verifies that caller has a valid session and ownership/role permission for the target document socket.
   */
  public static validateConnection(
    token: string,
    documentId: string,
    authorId?: string
  ): {
    authorized: boolean;
    user?: { id: string; name: string; role: string };
    error?: string;
  } {
    if (!documentId || !SAFE_DOCUMENT_NAME.test(documentId)) {
      return { authorized: false, error: 'Forbidden: invalid document identifier' };
    }

    if (!token) {
      return { authorized: false, error: 'Unauthorized: missing session token' };
    }

    const session = defaultAuthEngine.validateSession(token);
    if (!session) {
      return { authorized: false, error: 'Unauthorized: invalid or expired session' };
    }

    const user = session.user;

    // Readers can never open document editing sockets
    if (user.role === 'reader') {
      return { authorized: false, error: 'Forbidden: readers cannot open document editing socket' };
    }

    // Admin & super_admin can access any document
    if (user.role === 'admin' || user.role === 'super_admin') {
      return { authorized: true, user: { id: user.id, name: user.name, role: user.role } };
    }

    // Proofreaders / institution admins collaborating on manuscripts
    if (
      user.role === 'proofreader' ||
      user.role === 'junior_editor' ||
      user.role === 'senior_editor' ||
      user.role === 'institution_admin'
    ) {
      return { authorized: true, user: { id: user.id, name: user.name, role: user.role } };
    }

    // Resolve owner either from explicit authorId parameter or persisted document store
    const existingDoc = defaultDocumentHistoryStore.getDocumentIfExists(documentId);
    const resolvedOwnerId = authorId ?? existingDoc?.ownerId;

    if (resolvedOwnerId) {
      if (user.id === resolvedOwnerId) {
        return { authorized: true, user: { id: user.id, name: user.name, role: user.role } };
      }
      return { authorized: false, error: 'Forbidden: you do not own this document' };
    }

    // Brand-new document creation allowed for author / institution_member roles only (deny by default otherwise)
    if (user.role === 'author' || user.role === 'institution_member') {
      return { authorized: true, user: { id: user.id, name: user.name, role: user.role } };
    }

    return { authorized: false, error: 'Forbidden: insufficient role for document editing socket' };
  }
}

export class HocuspocusServerAdapter {
  private debouncedSaveTimers = new Map<string, NodeJS.Timeout>();
  private DEBOUNCE_MS = 2000; // 2-second debounce for live typing autosave

  /**
   * Lifecycle hook: On WebSocket client authentication.
   */
  public async onAuthenticate(payload: {
    token: string;
    documentName: string;
    authorId?: string;
  }): Promise<{ user: { id: string; name: string; role: string } }> {
    const check = SocketAuthGuard.validateConnection(
      payload.token,
      payload.documentName,
      payload.authorId
    );
    if (!check.authorized || !check.user) {
      throw new Error(check.error || 'Connection rejected');
    }
    return { user: check.user };
  }

  /**
   * Lifecycle hook: On loading initial document state into Y.Doc.
   */
  public async onLoadDocument(payload: {
    documentName: string;
    user: { id: string; name: string; role: string };
  }): Promise<{ contentJson: Record<string, unknown> | string; version: number }> {
    const live = defaultDocumentHistoryStore.getOrCreateDocument(
      payload.documentName,
      'chapter',
      'Chapter Title',
      '',
      payload.user
    );
    return {
      contentJson: live.contentJson,
      version: live.version,
    };
  }

  /**
   * Lifecycle hook: On document mutation (debounced autosave to PostgreSQL).
   */
  public scheduleAutosave(
    documentId: string,
    contentJson: Record<string, unknown> | string,
    user: { id: string; name: string; role: string },
    yjsStateBase64?: string
  ): void {
    const existing = this.debouncedSaveTimers.get(documentId);
    if (existing) {
      clearTimeout(existing);
    }

    const timer = setTimeout(() => {
      this.executeAutosave(documentId, contentJson, user, yjsStateBase64);
      this.debouncedSaveTimers.delete(documentId);
    }, this.DEBOUNCE_MS);

    this.debouncedSaveTimers.set(documentId, timer);
  }

  /**
   * Flushes immediate autosave to persistent store.
   */
  public executeAutosave(
    documentId: string,
    contentJson: Record<string, unknown> | string,
    user: { id: string; name: string; role: string },
    yjsStateBase64?: string
  ) {
    return defaultDocumentHistoryStore.saveDocumentState(
      documentId,
      contentJson,
      user,
      undefined,
      yjsStateBase64
    );
  }

  /**
   * Periodic snapshot hook: triggered every N minutes or on interval.
   */
  public async triggerTimerSnapshot(
    documentId: string,
    user: { id: string; name: string; role: string }
  ) {
    const live = defaultDocumentHistoryStore.getOrCreateDocument(documentId);
    return defaultDocumentHistoryStore.createSnapshot({
      documentId,
      entityType: live.entityType,
      trigger: 'timer',
      contentJson: live.contentJson,
      contentText: live.contentText,
      user,
    });
  }

  /**
   * AI accept snapshot hook: triggered when an author accepts AI writing suggestions.
   */
  public async triggerAiAcceptSnapshot(
    documentId: string,
    newContentJson: Record<string, unknown> | string,
    user: { id: string; name: string; role: string },
    aiMetadata?: { promptId?: string; acceptedCount?: number }
  ) {
    this.executeAutosave(documentId, newContentJson, user);
    return defaultDocumentHistoryStore.createSnapshot({
      documentId,
      trigger: 'ai_accept',
      title: 'AI suggestions incorporated',
      contentJson: newContentJson,
      user,
      metadata: aiMetadata,
    });
  }

  /**
   * Admin edit snapshot hook: triggered when institutional or editorial admins alter chapter content.
   */
  public async triggerAdminEditSnapshot(
    documentId: string,
    newContentJson: Record<string, unknown> | string,
    adminUser: { id: string; name: string; role: string },
    rationale: string
  ) {
    this.executeAutosave(documentId, newContentJson, adminUser);
    const plain = extractPlainText(newContentJson);
    const stats = calculateContentStats(plain);

    return defaultDocumentHistoryStore.createSnapshot({
      documentId,
      trigger: 'admin_edit',
      title: `Admin modification by ${adminUser.name}`,
      contentJson: newContentJson,
      contentText: plain,
      user: adminUser,
      metadata: {
        rationale,
        wordCount: stats.wordCount,
      },
    });
  }
}

export const defaultHocuspocusAdapter = new HocuspocusServerAdapter();
