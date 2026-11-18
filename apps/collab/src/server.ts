import { Server, type onAuthenticatePayload, type onLoadDocumentPayload, type onStoreDocumentPayload } from '@hocuspocus/server';
import * as Y from 'yjs';
import {
  defaultDocumentHistoryStore,
  SocketAuthGuard,
  type DocumentHistoryStore
} from '@waims/db';

export interface AuthenticatedCollabUser {
  id: string;
  name: string;
  role: string;
}

export interface WaimsCollabServerOptions {
  name?: string;
  port?: number;
  address?: string;
  debounce?: number;
  maxDebounce?: number;
  historyStore?: DocumentHistoryStore;
}

/**
 * Extracts a WAIMS session token from either Hocuspocus `token` auth field
 * or the HTTP Upgrade `Cookie: waims_session=...` header.
 */
export function extractSessionToken(
  token: string | undefined,
  cookieHeader: string | undefined
): string {
  if (token && token.trim().length > 0) {
    return token.trim();
  }
  if (!cookieHeader) return '';
  const match = cookieHeader.match(/(?:^|;\s*)waims_session=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

/**
 * Extracts text from a Yjs document's default ProseMirror/Tiptap XML fragment or shared text field.
 */
function extractTextFromYDoc(doc: Y.Doc): string {
  const xmlText = doc.getXmlFragment('default').toString();
  if (xmlText && xmlText.trim().length > 0) {
    return xmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const plainText = doc.getText('content').toString();
  return plainText.trim();
}

/**
 * Creates a real Hocuspocus (Yjs CRDT) collaboration server for WAIMS 2.0:
 * - Authenticates every WebSocket connection through `SocketAuthGuard` (deny-by-default OWASP A01).
 * - Loads persisted Yjs binary state from `DocumentHistoryStore` (base64 -> Uint8Array -> Y.applyUpdate).
 * - Debounces and persists Yjs updates + text snapshots back to `DocumentHistoryStore`.
 */
export function createWaimsCollabServer(options: WaimsCollabServerOptions = {}) {
  const store = options.historyStore ?? defaultDocumentHistoryStore;

  const hooks = {
    async onAuthenticate(data: onAuthenticatePayload): Promise<{ user: AuthenticatedCollabUser }> {
      const cookieHeader =
        typeof data.requestHeaders?.cookie === 'string'
          ? data.requestHeaders.cookie
          : undefined;
      const sessionToken = extractSessionToken(data.token, cookieHeader);
      const existing = store.getDocumentIfExists(data.documentName);

      const check = SocketAuthGuard.validateConnection(
        sessionToken,
        data.documentName,
        existing?.ownerId
      );
      if (!check.authorized || !check.user) {
        throw new Error(check.error || 'Unauthorized');
      }

      return { user: check.user };
    },

    async onLoadDocument(data: onLoadDocumentPayload): Promise<Y.Doc> {
      const ctx = data.context as { user?: AuthenticatedCollabUser } | undefined;
      const user = ctx?.user ?? { id: 'system', name: 'System', role: 'author' };
      const existedBefore = Boolean(store.getDocumentIfExists(data.documentName));

      const live = store.getOrCreateDocument(
        data.documentName,
        'chapter',
        'Untitled Chapter',
        '',
        user
      );

      if (live.yjsStateBase64) {
        const update = new Uint8Array(Buffer.from(live.yjsStateBase64, 'base64'));
        if (update.byteLength > 0) {
          Y.applyUpdate(data.document, update);
        }
      } else if (existedBefore && live.contentText) {
        const yText = data.document.getText('content');
        if (yText.length === 0) {
          yText.insert(0, live.contentText);
        }
      }

      return data.document;
    },

    async onStoreDocument(data: onStoreDocumentPayload): Promise<void> {
      const ctx = data.context as { user?: AuthenticatedCollabUser } | undefined;
      const user = ctx?.user ?? { id: 'system', name: 'System', role: 'author' };

      const update = Y.encodeStateAsUpdate(data.document);
      const yjsStateBase64 = Buffer.from(update).toString('base64');
      const plainText = extractTextFromYDoc(data.document);

      const contentJson = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: plainText ? [{ type: 'text', text: plainText }] : []
          }
        ]
      };

      store.saveDocumentState(
        data.documentName,
        contentJson,
        user,
        undefined,
        yjsStateBase64
      );
    }
  };

  const server = Server.configure({
    name: options.name ?? 'waims-hocuspocus-collab',
    port: options.port ?? Number(process.env.COLLAB_PORT || 1234),
    address: options.address ?? process.env.COLLAB_HOST ?? '127.0.0.1',
    debounce: options.debounce ?? 2000,
    maxDebounce: options.maxDebounce ?? 10000,
    quiet: true,
    onAuthenticate: hooks.onAuthenticate,
    onLoadDocument: hooks.onLoadDocument,
    onStoreDocument: hooks.onStoreDocument
  });

  return { server, hooks };
}
