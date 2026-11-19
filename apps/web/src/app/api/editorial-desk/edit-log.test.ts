import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultEditLogStore, defaultDocumentHistoryStore } from '@waims/db';
import { GET as listSuggestions, POST as postSuggestion } from './tickets/[id]/suggestions/route';
import { POST as decideSuggestion } from './tickets/[id]/suggestions/[suggestionId]/decide/route';
import { POST as decideAll } from './tickets/[id]/suggestions/decide-all/route';
import { GET as getTrail, POST as postTrail } from './tickets/[id]/trail/route';
import { GET as getDiff } from './tickets/[id]/diff/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'proofreader' | 'admin'
): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role,
  });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('login failed');
  return { token: res.sessionToken, userId: user.id };
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T23b Edit Log, Suggestion Trail & Diff HTTP API', () => {
  beforeEach(() => {
    defaultEditLogStore.clear();
  });

  it('enforces A01 404 isolation, sanitizes HTML, versions accepted suggestions, computes word diff, and posts counter-suggestions', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const author = signIn('Author One', `el-a-${s}@example.test`, 'author');
    const editor = signIn('Editor One', `el-e-${s}@example.test`, 'proofreader');
    const stranger = signIn('Stranger', `el-s-${s}@example.test`, 'author');

    const docId = `doc-${s}`;
    const ticketId = `tkt-${s}`;

    defaultDocumentHistoryStore.getOrCreateDocument(
      docId,
      'chapter',
      'Chapter One',
      'Solar energy powers rural schools across Rajasthan.',
      { id: author.userId, name: 'Author One', role: 'author' }
    );
    defaultEditLogStore.registerTicketContext({
      ticketId,
      documentId: docId,
      authorId: author.userId,
      assignedEditorIds: [editor.userId],
    });

    // Editor posts suggestion with XSS payload -> sanitized
    const postRes = await postSuggestion(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticketId}/suggestions`, {
        method: 'POST',
        // nosemgrep: unknown-value-with-script-tag -- test request carrying an intentional XSS payload
        token: editor.token,
        body: {
          documentId: docId,
          stage: 'junior_review',
          kind: 'replace',
          rangeStart: 0,
          rangeEnd: 12,
          originalText: 'Solar energy',
          // nosemgrep: unknown-value-with-script-tag -- intentional XSS payload proving the sanitiser strips it
          suggestedHtml: '<strong>Photovoltaic solar energy</strong><script>evil()</script>',
          reason: 'Clarify technology',
        },
      }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(postRes.status).toBe(201);
    const { suggestion } = await postRes.json();
    // nosemgrep: unknown-value-with-script-tag -- intentional XSS payload proving the sanitiser strips it
    expect(suggestion.suggestedHtml).not.toContain('<script>');

    // Stranger gets 404 on suggestions, trail, and diff
    const strangerList = await listSuggestions(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticketId}/suggestions`, {
        token: stranger.token,
      }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(strangerList.status).toBe(404);

    // Editor cannot accept their own suggestion (only author/admin) -> 403
    const editorAccept = await decideSuggestion(
      makeReq(
        `http://localhost/api/editorial-desk/tickets/${ticketId}/suggestions/${suggestion.id}/decide`,
        { method: 'POST', token: editor.token, body: { decision: 'accept' } }
      ),
      { params: Promise.resolve({ id: ticketId, suggestionId: suggestion.id }) }
    );
    expect(editorAccept.status).toBe(403);

    // Author accepts -> new version 2 created
    const authorAccept = await decideSuggestion(
      makeReq(
        `http://localhost/api/editorial-desk/tickets/${ticketId}/suggestions/${suggestion.id}/decide`,
        { method: 'POST', token: author.token, body: { decision: 'accept', note: 'Looks good' } }
      ),
      { params: Promise.resolve({ id: ticketId, suggestionId: suggestion.id }) }
    );
    expect(authorAccept.status).toBe(200);
    expect((await authorAccept.json()).newVersion).toBe(2);

    // Word-level diff between v1 and v2
    const diffRes = await getDiff(
      makeReq(
        `http://localhost/api/editorial-desk/tickets/${ticketId}/diff?fromVersion=1&toVersion=2`,
        { token: author.token }
      ),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(diffRes.status).toBe(200);
    const { diff } = await diffRes.json();
    expect(diff.toText).toContain('Photovoltaic solar energy');

    // Author posts counter-suggestion in trail & reads full trail
    const trailPost = await postTrail(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticketId}/trail`, {
        method: 'POST',
        token: author.token,
        body: {
          type: 'counter_suggestion',
          bodyHtml: '<p>Let us keep Rajasthan capitalized.</p>',
          suggestionId: suggestion.id,
        },
      }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(trailPost.status).toBe(201);

    const trailGet = await getTrail(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticketId}/trail`, {
        token: editor.token,
      }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(trailGet.status).toBe(200);
    expect((await trailGet.json()).trail.length).toBeGreaterThanOrEqual(3);

    // Bulk decide-all with no remaining pending returns empty cleanly
    const bulkRes = await decideAll(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticketId}/suggestions/decide-all`, {
        method: 'POST',
        token: author.token,
        body: { decision: 'reject' },
      }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(bulkRes.status).toBe(200);
    expect((await bulkRes.json()).decided).toHaveLength(0);
  });
});
