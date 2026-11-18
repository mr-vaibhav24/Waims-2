import { describe, expect, it } from 'vitest';
import { defaultDocumentHistoryStore } from '../history/store';
import { defaultEditLogStore } from './store';

/* P2-T23 UI flow: seed the submitted text, editor suggests, author accepts → new version with the fix. */
describe('tracked edits flow', () => {
  it('accepting a suggestion creates a new version in the shared history store', async () => {
    const docId = 'submission:test-flow';
    defaultEditLogStore.registerTicketContext({ ticketId: 't-flow', documentId: docId, authorId: 'author-1', assignedEditorIds: ['editor-1'] });
    const doc = defaultDocumentHistoryStore.getOrCreateDocument(docId, 'chapter', 'River Town', 'Many peoples walked by.', { id: 'author-1', name: 'A', role: 'author' });
    const at = doc.contentText.indexOf('peoples');
    const s = await defaultEditLogStore.createSuggestion('t-flow', { documentId: docId, kind: 'replace', rangeStart: at, rangeEnd: at + 7, originalText: 'peoples', suggestedHtml: '<p>people</p>' }, { id: 'editor-1', name: 'E', role: 'editor' });
    const r = await defaultEditLogStore.decideSuggestion('t-flow', s.id, { decision: 'accept' }, { id: 'author-1', name: 'A', role: 'author' });
    expect(JSON.stringify(r)).toContain('accepted');
    const snaps = defaultDocumentHistoryStore.listSnapshots(docId);
    expect(snaps.length).toBe(2);
    expect(snaps[0].contentText).toContain('Many people walked by.');
    expect(defaultEditLogStore.diffVersions('t-flow', 1, 2, { id: 'author-1', name: 'A', role: 'author' }).additionsCount).toBeGreaterThan(0);
  });
});
