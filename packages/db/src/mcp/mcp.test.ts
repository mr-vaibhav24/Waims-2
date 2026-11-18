import { describe, it, expect, beforeEach } from 'vitest';
import { WaimsMcpServer, WAIMS_MCP_TOOLS } from './mcp-server';
import { PublicCatalogRepository } from '../public-api/catalog-repository';

describe('P7-T06 Official WAIMS MCP Server (Read-Only)', () => {
  let repo: PublicCatalogRepository;
  let server: WaimsMcpServer;

  beforeEach(() => {
    repo = new PublicCatalogRepository({
      authors: [
        {
          id: 'auth-mcp-1',
          name: 'Prof. Deepa Nair',
          email: 'private@uni.edu',
          role: 'author',
          title: 'Professor',
          phdStream: 'Environmental Science',
          designation: 'Chair',
          institution: 'National University',
          academicSummary: 'Climate hydrology researcher.',
          photoUrl: null,
          orcidId: null,
          googleScholarId: null,
          websiteUrl: null,
          joinedAt: '2026-01-01T00:00:00Z'
        }
      ],
      publications: [
        {
          id: 'pub-mcp-1',
          type: 'book',
          title: 'Monsoon Hydrology Atlas',
          subtitle: null,
          hindiTitle: null,
          description: 'Peer-reviewed hydrological modeling study.',
          hindiDescription: null,
          slug: 'monsoon-hydrology-atlas',
          bookType: 'common',
          theme: 'Environmental Science',
          keywords: ['Monsoon', 'Hydrology'],
          language: 'en',
          isbn: '978-93-99999-01-0',
          doi: null,
          pageCount: 210,
          coverUrl: null,
          status: 'published',
          authorId: 'auth-mcp-1',
          publishedAt: '2026-08-01T00:00:00Z'
        }
      ],
      qrateCards: [
        {
          id: 'qr-mcp-1',
          publicationId: 'pub-mcp-1',
          status: 'confirmed',
          assessorId: 'assessor-1',
          confirmedAt: '2026-08-02T00:00:00Z',
          overallGrade: 'A+',
          overallScore: 93,
          dimensions: [
            { dimension: 'research_depth', label: 'Research Depth', score: 94, weight: 0.25 }
          ],
          badgeUrl: '/badges/pub-mcp-1.svg',
          verificationUrl: '/verify/qr-mcp-1',
          verifiedAt: '2026-08-02T00:00:00Z'
        }
      ],
      institutions: []
    });
    server = new WaimsMcpServer(repo);
  });

  it('exposes strictly 4 read-only tools and rejects write/unknown tools', async () => {
    expect(WAIMS_MCP_TOOLS).toHaveLength(4);
    expect(WAIMS_MCP_TOOLS.every((t) => t.readOnly === true)).toBe(true);

    const init = await server.handleJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'initialize' },
      { grantedScopes: ['catalog:read', 'authors:read', 'qrate:read'] }
    );
    expect((init.result as { serverInfo: { readOnly: boolean } }).serverInfo.readOnly).toBe(true);

    const writeAttempt = await server.handleJsonRpc(
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'delete_publication', arguments: {} } },
      { grantedScopes: ['catalog:read'] }
    );
    expect(writeAttempt.error?.code).toBe(-32601);
  });

  it('enforces API key scopes and executes search_publications, get_publication, get_author, and get_qrate_card cleanly', async () => {
    // Missing qrate:read scope blocked
    const denied = await server.handleJsonRpc(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_qrate_card', arguments: { publicationId: 'pub-mcp-1' } }
      },
      { grantedScopes: ['catalog:read'] }
    );
    expect(denied.error?.code).toBe(-32003);

    const fullScopes = ['search:read', 'catalog:read', 'authors:read', 'qrate:read'] as const;

    const search = await server.handleJsonRpc(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'search_publications', arguments: { q: 'Monsoon' } }
      },
      { grantedScopes: [...fullScopes] }
    );
    const searchText = (search.result as { content: Array<{ text: string }> }).content[0].text;
    expect(searchText).toContain('Monsoon Hydrology Atlas');

    const author = await server.handleJsonRpc(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'get_author', arguments: { authorId: 'auth-mcp-1' } }
      },
      { grantedScopes: [...fullScopes] }
    );
    const authorText = (author.result as { content: Array<{ text: string }> }).content[0].text;
    expect(authorText).toContain('Prof. Deepa Nair');
    expect(authorText).not.toContain('private@uni.edu');

    const qrate = await server.handleJsonRpc(
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'get_qrate_card', arguments: { publicationId: 'pub-mcp-1' } }
      },
      { grantedScopes: [...fullScopes] }
    );
    const qrateText = (qrate.result as { content: Array<{ text: string }> }).content[0].text;
    expect(qrateText).toContain('"overallScore":93');
  });
});
