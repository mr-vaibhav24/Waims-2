import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultDocumentHistoryStore,
  defaultHocuspocusAdapter,
  SocketAuthGuard,
  computeWordDiff,
  extractPlainText,
  calculateContentStats,
  createDefaultDocument,
} from './index';
import { defaultAuthEngine, defaultAuditStore } from '../index';

describe('P2-T04: Autosave & full version history', () => {
  const authorUser = { id: 'author-user-42', name: 'Dr. Vikram Seth', role: 'author' as const };
  const adminUser = { id: 'admin-lead-1', name: 'Lead Editor Maya', role: 'admin' as const };
  const readerUser = { id: 'reader-99', name: 'Casual Reader', role: 'reader' as const };

  beforeEach(() => {
    defaultDocumentHistoryStore.clear();
  });

  describe('P2-T04-S1: Hocuspocus Server & Autosave Engine', () => {
    it('initializes document live state and provides baseline v1 snapshot', () => {
      const doc = defaultDocumentHistoryStore.getOrCreateDocument(
        'chapter-101',
        'chapter',
        'Chapter 1: The Foundations of Thermodynamics',
        'Thermodynamics is the branch of physics that deals with heat, work, and temperature.',
        authorUser
      );

      expect(doc.documentId).toBe('chapter-101');
      expect(doc.title).toContain('Thermodynamics');
      expect(doc.version).toBe(1);
      expect(doc.wordCount).toBeGreaterThan(5);

      const snapshots = defaultDocumentHistoryStore.listSnapshots('chapter-101');
      expect(snapshots.length).toBe(1);
      expect(snapshots[0].version).toBe(1);
      expect(snapshots[0].trigger).toBe('manual');
    });

    it('executes debounced autosave updating live content and word counts without losing data', () => {
      const initial = defaultDocumentHistoryStore.getOrCreateDocument(
        'chapter-autosave',
        'chapter',
        'Autosave Test',
        'Initial text',
        authorUser
      );
      // 'Autosave Test' (2) + 'Initial text' (2) = 4
      expect(initial.wordCount).toBe(4);

      const updatedJson = createDefaultDocument(
        'Autosave Test',
        'Initial text has now been expanded with thirty additional words explaining empirical methods.'
      );
      const saved = defaultHocuspocusAdapter.executeAutosave('chapter-autosave', updatedJson, authorUser);

      expect(saved.wordCount).toBeGreaterThan(10);
      expect(saved.contentText).toContain('thirty additional words');
      expect(saved.lastEditedBy.id).toBe(authorUser.id);
    });
  });

  describe('P2-T04-S2: TipTap & ProseMirror Document Binding', () => {
    it('extracts plain text accurately across nested ProseMirror nodes', () => {
      const complexDoc = {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Section 1.1: Historical Context' }],
          },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'In 1824, Nicolas Léonard Sadi Carnot published ' },
              { type: 'text', marks: [{ type: 'italic' }], text: 'Reflections on the Motive Power of Fire' },
              { type: 'text', text: '.' },
            ],
          },
          {
            type: 'blockquote',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Nature never deceives us; it is always we who deceive ourselves.' }],
              },
            ],
          },
        ],
      };

      const plain = extractPlainText(complexDoc);
      expect(plain).toContain('Historical Context');
      expect(plain).toContain('Carnot');
      expect(plain).toContain('Reflections on the Motive Power of Fire');

      const stats = calculateContentStats(plain);
      expect(stats.wordCount).toBeGreaterThan(15);
      expect(stats.characterCount).toBeGreaterThan(80);
    });

    it('correctly calculates word and character statistics for mixed English and Devanagari text', () => {
      const bilingualText = 'Quantum coherence क्वांटम सुसंगतता is fundamental to topological computation.';
      const stats = calculateContentStats(bilingualText);

      expect(stats.wordCount).toBe(9);
      expect(stats.characterCount).toBe(bilingualText.length);
    });
  });

  describe('P2-T04-S3: Snapshot Service & Retention Engine', () => {
    it('creates snapshots on timer, manual save, AI accept, and admin edits', async () => {
      const docId = 'chapter-multi-snap';
      defaultDocumentHistoryStore.getOrCreateDocument(docId, 'chapter', 'Title', 'Draft paragraph 1.', authorUser);

      // 1. Timer snapshot
      const timerSnap = await defaultDocumentHistoryStore.createSnapshot({
        documentId: docId,
        trigger: 'timer',
        contentJson: createDefaultDocument('Title', 'Draft paragraph 1. Auto typing...'),
        user: authorUser,
      });
      expect(timerSnap.trigger).toBe('timer');
      expect(timerSnap.version).toBe(2);

      // 2. AI accept snapshot
      const aiSnap = await defaultHocuspocusAdapter.triggerAiAcceptSnapshot(
        docId,
        createDefaultDocument('Title', 'Draft paragraph 1. AI generated paragraph 2.'),
        authorUser,
        { promptId: 'ai_writing_assist_v1', acceptedCount: 1 }
      );
      expect(aiSnap.trigger).toBe('ai_accept');
      expect(aiSnap.metadata?.promptId).toBe('ai_writing_assist_v1');
      expect(aiSnap.version).toBe(3);

      // 3. Admin edit snapshot with mandatory audit logging
      const adminSnap = await defaultHocuspocusAdapter.triggerAdminEditSnapshot(
        docId,
        createDefaultDocument('Title', 'Draft paragraph 1. AI generated paragraph 2. Admin mandated correction.'),
        adminUser,
        'Corrected institutional nomenclature as per guidelines'
      );
      expect(adminSnap.trigger).toBe('admin_edit');
      expect(adminSnap.authorId).toBe(adminUser.id);
      expect(adminSnap.version).toBe(4);

      // Verify audit event was recorded for admin edit
      const auditRecords = defaultAuditStore.query({ action: 'chapter_admin_edit', entityId: docId });
      expect(auditRecords.length).toBeGreaterThan(0);
      expect(auditRecords[0].actorId).toBe(adminUser.id);
    });

    it('prunes excessive timer snapshots while permanently retaining manual, AI, and admin versions', async () => {
      const docId = 'chapter-retention';
      defaultDocumentHistoryStore.getOrCreateDocument(docId, 'chapter', 'Title', 'Initial', authorUser);

      // Add 60 timer snapshots
      for (let i = 1; i <= 60; i++) {
        await defaultDocumentHistoryStore.createSnapshot({
          documentId: docId,
          trigger: 'timer',
          title: `Timer ${i}`,
          contentJson: createDefaultDocument('Title', `Text ${i}`),
          user: authorUser,
        });
      }

      // Add a manual snapshot
      const manualSnap = await defaultDocumentHistoryStore.createSnapshot({
        documentId: docId,
        trigger: 'manual',
        title: 'Crucial Milestone',
        contentJson: createDefaultDocument('Title', 'Milestone text'),
        user: authorUser,
      });

      const list = defaultDocumentHistoryStore.listSnapshots(docId);
      // Timer snapshots pruned to 50 max + initial manual (v1) + Crucial Milestone manual
      expect(list.length).toBeLessThanOrEqual(53);
      expect(list.some((s) => s.id === manualSnap.id)).toBe(true);
    });
  });

  describe('P2-T04-S4: History Panel, Diff Engine & Restore Round-Trip', () => {
    it('computes word-level and line-level diffs showing additions and deletions clearly', () => {
      const v1Text = 'The initial experiment tested twelve solar panels under continuous rain.';
      const v2Text = 'The initial experiment evaluated twenty solar panels under heavy continuous rainfall and wind.';

      const wordDiff = computeWordDiff(v1Text, v2Text);

      expect(wordDiff.additionsCount).toBeGreaterThan(0);
      expect(wordDiff.deletionsCount).toBeGreaterThan(0);

      const addedChunks = wordDiff.chunks.filter((c) => c.type === 'added');
      const removedChunks = wordDiff.chunks.filter((c) => c.type === 'removed');
      const unchangedChunks = wordDiff.chunks.filter((c) => c.type === 'unchanged');

      expect(addedChunks.some((c) => c.text.includes('evaluated') || c.text.includes('twenty'))).toBe(true);
      expect(removedChunks.some((c) => c.text.includes('tested') || c.text.includes('twelve'))).toBe(true);
      expect(unchangedChunks.some((c) => c.text.includes('solar panels'))).toBe(true);
    });

    it('performs full restore round-trip preserving data and creating safety backup snapshots', async () => {
      const docId = 'chapter-restore-test';
      defaultDocumentHistoryStore.getOrCreateDocument(
        docId,
        'chapter',
        'Original Chapter',
        'This is the pure original content written in the first draft.',
        authorUser
      );

      const snapV1 = defaultDocumentHistoryStore.listSnapshots(docId)[0];

      // Second version with unwanted modifications
      const overwriteJson = createDefaultDocument(
        'Original Chapter',
        'Disastrous overwrite that deleted three sections.'
      );
      defaultDocumentHistoryStore.saveDocumentState(docId, overwriteJson, authorUser);
      await defaultDocumentHistoryStore.createSnapshot({
        documentId: docId,
        trigger: 'manual',
        title: 'Accidental Overwrite',
        contentJson: overwriteJson,
        user: authorUser,
      });

      // Restore to V1
      const restoreResult = await defaultDocumentHistoryStore.restoreSnapshot(
        docId,
        snapV1.id,
        authorUser,
        'Recovering from accidental deletion'
      );

      expect(restoreResult.restoredDocument.contentText).toContain('pure original content');
      expect(restoreResult.backupSnapshot.contentText).toContain('Disastrous overwrite');

      // Verify snapshots list has both the pre-restore backup and the restored state
      const snapshotsAfterRestore = defaultDocumentHistoryStore.listSnapshots(docId);
      expect(snapshotsAfterRestore.length).toBe(4);
      expect(snapshotsAfterRestore[0].title).toContain('Restored to v1');
      expect(snapshotsAfterRestore[1].title).toContain('Pre-restore backup');
    });

    it('compares two stored snapshots and generates a structured diff response', async () => {
      const docId = 'chapter-compare';
      defaultDocumentHistoryStore.getOrCreateDocument(docId, 'chapter', 'Title', 'Alpha beta gamma.', authorUser);
      const snap1 = defaultDocumentHistoryStore.listSnapshots(docId)[0];

      const snap2 = await defaultDocumentHistoryStore.createSnapshot({
        documentId: docId,
        trigger: 'manual',
        contentJson: createDefaultDocument('Title', 'Alpha delta gamma epsilon.'),
        user: authorUser,
      });

      const diff = defaultDocumentHistoryStore.compareSnapshots(docId, snap1.id, snap2.id);

      expect(diff.documentId).toBe(docId);
      expect(diff.fromVersion).toBe(1);
      expect(diff.toVersion).toBe(2);
      expect(diff.chunks.length).toBeGreaterThan(1);
    });
  });

  describe('P2-T04-S5: Socket Authentication & Network Resilience', () => {
    it('enforces A01 access control: allows author and admin, rejects unauthorized readers', () => {
      // Sign in through the normal register + login flow (no test-only auth shortcuts)
      const signIn = (name: string, email: string, role: 'author' | 'reader' | 'admin') => {
        const { user } = defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
        const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
        if (!res.success || !res.sessionToken) throw new Error('test login failed: ' + res.error);
        return { id: user.id, token: res.sessionToken };
      };
      const stamp = Date.now();
      const author = signIn(authorUser.name, `qc-author-${stamp}@example.test`, 'author');
      const reader = signIn(readerUser.name, `qc-reader-${stamp}@example.test`, 'reader');
      const admin = signIn(adminUser.name, `qc-admin-${stamp}@example.test`, 'admin');
      const authorToken = author.token;
      const readerToken = reader.token;
      const adminToken = admin.token;

      // 1. Author accessing own chapter -> allowed
      const checkAuthor = SocketAuthGuard.validateConnection(
        authorToken,
        'chapter-sec-1',
        author.id
      );
      expect(checkAuthor.authorized).toBe(true);
      expect(checkAuthor.user?.id).toBe(author.id);

      // 2. Admin accessing chapter -> allowed
      const checkAdmin = SocketAuthGuard.validateConnection(
        adminToken,
        'chapter-sec-1',
        author.id
      );
      expect(checkAdmin.authorized).toBe(true);

      // 3. Reader attempting to open socket -> rejected (403 forbidden)
      const checkReader = SocketAuthGuard.validateConnection(
        readerToken,
        'chapter-sec-1',
        author.id
      );
      expect(checkReader.authorized).toBe(false);
      expect(checkReader.error).toContain('Forbidden: readers cannot open document editing socket');

      // 4. Invalid or missing token -> rejected (401 unauthorized)
      const checkNoToken = SocketAuthGuard.validateConnection('', 'chapter-sec-1');
      expect(checkNoToken.authorized).toBe(false);
      expect(checkNoToken.error).toContain('missing session token');
    });

    it('simulates kill-network offline typing and reconnect with zero data loss', () => {
      const docId = 'chapter-offline-kill';
      const doc = defaultDocumentHistoryStore.getOrCreateDocument(
        docId,
        'chapter',
        'Network Resilience',
        'Online content.',
        authorUser
      );
      const initialWordCount = doc.wordCount;

      // Client simulates local offline typing buffer while disconnected
      const offlineChanges = [
        'Online content. Paragraph typed during Wi-Fi failure.',
        'Online content. Paragraph typed during Wi-Fi failure. Second sentence added offline.',
      ];

      // Simulated network restore: client flushes latest buffered state to Hocuspocus server adapter
      const reconnectedDocJson = createDefaultDocument('Network Resilience', offlineChanges[1]);
      const resaved = defaultHocuspocusAdapter.executeAutosave(docId, reconnectedDocJson, authorUser);

      expect(resaved.contentText).toContain('Second sentence added offline');
      expect(resaved.wordCount).toBeGreaterThan(initialWordCount);
      expect(resaved.lastEditedBy.id).toBe(authorUser.id);
    });
  });
});

describe('P2-T04 QC: document history access control', () => {
  it('only the owner or staff may access a document', async () => {
    const { defaultDocumentHistoryStore: store } = await import('./store');
    store.getOrCreateDocument('qc-doc-1', 'chapter', 'T', '', { id: 'owner-1', name: 'Owner', role: 'author' });
    expect(store.canAccess('qc-doc-1', { id: 'owner-1', role: 'author' })).toBe(true);
    expect(store.canAccess('qc-doc-1', { id: 'other-author', role: 'author' })).toBe(false);
    expect(store.canAccess('qc-doc-1', { id: 'r1', role: 'reader' })).toBe(false);
    expect(store.canAccess('qc-doc-1', { id: 'a1', role: 'admin' })).toBe(true);
    expect(store.canAccess('missing-doc', { id: 'owner-1', role: 'author' })).toBe(false);
  });
});
