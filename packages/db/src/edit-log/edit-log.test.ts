import { describe, it, expect, beforeEach } from 'vitest';
import { defaultDocumentHistoryStore } from '../history/store';
import { defaultNotificationStore } from '../notifications';
import { EditLogError, defaultEditLogStore } from './store';

describe('P2-T23b Edit Log, Suggestion Trail & Word Diff Store', () => {
  beforeEach(() => {
    defaultEditLogStore.clear();
  });

  it('sanitizes HTML, keeps rejected suggestions in log, creates new P2-T04 version on accept, diffs versions, and notifies assigned editor on counter-suggestion', async () => {
    const docId = `doc-editlog-${Date.now()}`;
    const ticketId = `ticket-editlog-${Date.now()}`;
    const author = { id: 'author-1', name: 'Ananya Sen', role: 'author' };
    const editor = { id: 'editor-1', name: 'Rohan Mehta', role: 'proofreader' };
    const stranger = { id: 'stranger-9', name: 'Stranger', role: 'author' };

    defaultDocumentHistoryStore.getOrCreateDocument(
      docId,
      'chapter',
      'Chapter 1',
      'Climate change impacts coastal cities rapidly.',
      author
    );
    defaultEditLogStore.registerTicketContext({
      ticketId,
      documentId: docId,
      authorId: author.id,
      assignedEditorIds: [editor.id],
    });

    // Editor suggests a replacement with an injected <script> tag -> sanitized
    const s1 = await defaultEditLogStore.createSuggestion(
      ticketId,
      {
        documentId: docId,
        stage: 'junior_review',
        kind: 'replace',
        rangeStart: 0,
        rangeEnd: 14,
        originalText: 'Climate change',
        suggestedHtml: '<p>Anthropogenic climate warming<script>alert(1)</script></p>',
        reason: 'Use more precise academic phrasing',
      },
      editor
    );
    expect(s1.suggestedHtml).not.toContain('<script>');
    expect(s1.suggestedText).toBe('Anthropogenic climate warming');

    const s2 = await defaultEditLogStore.createSuggestion(
      ticketId,
      {
        documentId: docId,
        stage: 'junior_review',
        kind: 'delete',
        rangeStart: 39,
        rangeEnd: 46,
        originalText: 'rapidly',
        suggestedHtml: '',
        reason: 'Avoid adverb',
      },
      editor
    );

    // Stranger gets 404 on edit log & trail (A01)
    expect(() => defaultEditLogStore.listSuggestions(ticketId, stranger)).toThrow(EditLogError);
    expect(() => defaultEditLogStore.listTrail(ticketId, stranger)).toThrow(EditLogError);

    // Author accepts s1 -> creates new P2-T04 snapshot (version 2)
    const acceptRes = await defaultEditLogStore.decideSuggestion(
      ticketId,
      s1.id,
      { decision: 'accept', note: 'Agreed' },
      author
    );
    expect(acceptRes.suggestion.status).toBe('accepted');
    expect(acceptRes.newVersion).toBe(2);

    // Author rejects s2 -> stays permanently in edit log!
    const rejectRes = await defaultEditLogStore.decideSuggestion(
      ticketId,
      s2.id,
      { decision: 'reject', note: 'Adverb is important for emphasis' },
      author
    );
    expect(rejectRes.suggestion.status).toBe('rejected');
    expect(defaultEditLogStore.listSuggestions(ticketId, author)).toHaveLength(2);

    // Word-level diff between v1 and v2 shows the accepted wording change
    const diff = defaultEditLogStore.diffVersions(ticketId, 1, 2, author);
    expect(diff.fromVersion).toBe(1);
    expect(diff.toVersion).toBe(2);
    expect(diff.toText).toContain('Anthropogenic climate warming');

    // Author posts counter-suggestion in trail -> assigned editor receives notification
    await defaultEditLogStore.addTrailEntry(
      ticketId,
      {
        type: 'counter_suggestion',
        bodyHtml: '<p>Keep "rapidly" because IPCC data confirms acceleration.</p>',
        suggestionId: s2.id,
      },
      author
    );
    const notifs = defaultNotificationStore.getNotifications(editor.id);
    expect(notifs.some((n) => n.title.includes('Counter-Suggestion'))).toBe(true);
  });
});
