import { describe, it, expect, beforeEach } from 'vitest';
import * as Y from 'yjs';
import type {
  onAuthenticatePayload,
  onLoadDocumentPayload,
  onStoreDocumentPayload
} from '@hocuspocus/server';
import { defaultAuthEngine, DocumentHistoryStore } from '@waims/db';
import { createWaimsCollabServer, extractSessionToken } from './server';

function createSession(email: string, name: string, role: 'reader' | 'author' | 'proofreader' | 'admin') {
  try {
    defaultAuthEngine.register({ email, name, password: 'StrongPassword123!', role });
  } catch {
    // already exists
  }
  const login = defaultAuthEngine.login({ email, password: 'StrongPassword123!' });
  if (!login.success || !login.sessionToken || !login.user) {
    throw new Error(`Login failed for ${email}`);
  }
  return { token: login.sessionToken, user: login.user };
}

describe('WAIMS Real Hocuspocus (Yjs) Collaboration Server (Queue v5 Item 4)', () => {
  let historyStore: DocumentHistoryStore;

  beforeEach(() => {
    historyStore = new DocumentHistoryStore();
  });

  it('extracts session tokens from auth payload or waims_session cookie', () => {
    expect(extractSessionToken('tok-123', undefined)).toBe('tok-123');
    expect(extractSessionToken('', 'foo=bar; waims_session=cookie-tok-99; baz=1')).toBe('cookie-tok-99');
    expect(extractSessionToken('', undefined)).toBe('');
  });

  it('enforces deny-by-default SocketAuthGuard: blocks unauth, readers, invalid doc IDs, and cross-author access', async () => {
    const reader = createSession(`collab-reader-${Date.now()}@waims.test`, 'Reader User', 'reader');
    const authorA = createSession(`collab-author-a-${Date.now()}@waims.test`, 'Author A', 'author');
    const authorB = createSession(`collab-author-b-${Date.now()}@waims.test`, 'Author B', 'author');

    // Seed document owned by Author A
    historyStore.getOrCreateDocument(
      'chapter-secure-1',
      'chapter',
      'Chapter 1',
      'Initial text',
      { id: authorA.user.id, name: authorA.user.name, role: authorA.user.role }
    );

    const { hooks } = createWaimsCollabServer({ historyStore, port: 0 });

    // 1. Missing token rejected
    await expect(
      hooks.onAuthenticate({
        token: '',
        documentName: 'chapter-secure-1',
        requestHeaders: {}
      } as unknown as onAuthenticatePayload)
    ).rejects.toThrow(/Unauthorized/i);

    // 2. Reader rejected
    await expect(
      hooks.onAuthenticate({
        token: reader.token,
        documentName: 'chapter-secure-1',
        requestHeaders: {}
      } as unknown as onAuthenticatePayload)
    ).rejects.toThrow(/Forbidden/i);

    // 3. Cross-author (Author B opening Author A's document) rejected (OWASP A01!)
    await expect(
      hooks.onAuthenticate({
        token: authorB.token,
        documentName: 'chapter-secure-1',
        requestHeaders: {}
      } as unknown as onAuthenticatePayload)
    ).rejects.toThrow(/Forbidden/i);

    // 4. Path traversal document name rejected
    await expect(
      hooks.onAuthenticate({
        token: authorA.token,
        documentName: '../etc/passwd',
        requestHeaders: {}
      } as unknown as onAuthenticatePayload)
    ).rejects.toThrow(/Forbidden/i);

    // 5. Document owner Author A authenticated via Cookie header succeeds
    const authResult = await hooks.onAuthenticate({
      token: '',
      documentName: 'chapter-secure-1',
      requestHeaders: { cookie: `waims_session=${authorA.token}` }
    } as unknown as onAuthenticatePayload);
    expect(authResult.user.id).toBe(authorA.user.id);
  });

  it('persists real Yjs CRDT binary updates into DocumentHistoryStore and restores cleanly into a fresh Y.Doc', async () => {
    const author = createSession(`collab-crdt-${Date.now()}@waims.test`, 'CRDT Scholar', 'author');
    const { hooks, server } = createWaimsCollabServer({ historyStore, port: 0, debounce: 50 });

    // 1. Load initial empty Y.Doc and apply real Yjs edits (English + Hindi)
    const doc1 = new Y.Doc();
    await hooks.onLoadDocument({
      documentName: 'chapter-crdt-42',
      document: doc1,
      context: { user: author.user }
    } as unknown as onLoadDocumentPayload);

    doc1.getText('content').insert(0, 'Collaborative academic prose — सहयोगात्मक लेखन।');

    // 2. Store Yjs binary update into DocumentHistoryStore
    await hooks.onStoreDocument({
      documentName: 'chapter-crdt-42',
      document: doc1,
      context: { user: author.user }
    } as unknown as onStoreDocumentPayload);

    const saved = historyStore.getDocumentIfExists('chapter-crdt-42');
    expect(saved?.yjsStateBase64).toBeTruthy();
    expect(saved?.contentText).toContain('सहयोगात्मक लेखन');

    // 3. Reload into a brand-new Y.Doc simulating reconnect after server restart
    const doc2 = new Y.Doc();
    await hooks.onLoadDocument({
      documentName: 'chapter-crdt-42',
      document: doc2,
      context: { user: author.user }
    } as unknown as onLoadDocumentPayload);

    expect(doc2.getText('content').toString()).toBe('Collaborative academic prose — सहयोगात्मक लेखन।');

    // 4. Verify live Hocuspocus WebSocket server binds and shuts down cleanly on ephemeral port
    await server.listen();
    await server.destroy();
  });
});
