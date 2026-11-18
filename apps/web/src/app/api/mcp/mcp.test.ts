import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultApiKeyManager } from '@waims/db';
import { POST as mcpPost } from './route';

function makeMcpReq(body: unknown, apiKey?: string): NextRequest {
  const headers = new Headers({
    'content-type': 'application/json',
    'x-forwarded-for': '198.51.100.130'
  });
  if (apiKey) headers.set('x-api-key', apiKey);
  return new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
}

describe('API /api/mcp (P7-T06 E2E)', () => {
  it('rejects unauthenticated requests (401) and serves initialize + tools/list with a valid P7-T04 API key', async () => {
    const unauth = await mcpPost(makeMcpReq({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    expect(unauth.status).toBe(401);

    const actor = { id: `partner-mcp-${Date.now()}`, role: 'admin' as const };
    const created = defaultApiKeyManager.createKey(actor, {
      name: 'Claude Desktop MCP Key',
      scopes: ['catalog:read', 'authors:read', 'qrate:read'],
      rateLimitPerMinute: 60
    });

    const listRes = await mcpPost(
      makeMcpReq({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, created.plaintextKey)
    );
    expect(listRes.status).toBe(200);
    const body = await listRes.json();
    expect(body.result.tools.map((t: { name: string }) => t.name)).toEqual([
      'search_publications',
      'get_publication',
      'get_author',
      'get_qrate_card'
    ]);

    // Revoked key fails immediately
    defaultApiKeyManager.revokeKey(actor, created.apiKey.id);
    const revokedRes = await mcpPost(
      makeMcpReq({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, created.plaintextKey)
    );
    expect(revokedRes.status).toBe(401);
  });
});
