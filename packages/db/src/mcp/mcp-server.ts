import {
  McpGetAuthorArgsSchema,
  McpGetPublicationArgsSchema,
  McpGetQrateCardArgsSchema,
  McpJsonRpcRequestSchema,
  McpSearchPublicationsArgsSchema,
  McpToolNameSchema,
  type ApiKeyScope,
  type McpJsonRpcResponse,
  type McpToolDefinition,
  type McpToolName
} from '@waims/types';
import {
  defaultPublicCatalogRepository,
  type PublicCatalogRepository
} from '../public-api/catalog-repository';

export const WAIMS_MCP_PROTOCOL_VERSION = '2024-11-05';

/**
 * Official read-only WAIMS MCP tool registry (P7-T06).
 * Strictly zero write tools are exposed.
 */
export const WAIMS_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'search_publications',
    description:
      'Search published WAIMS books, articles, and white papers by keyword, type, and language (public catalog only).',
    requiredScope: 'search:read',
    readOnly: true,
    inputSchema: {
      type: 'object',
      required: ['q'],
      properties: {
        q: { type: 'string', description: 'Search query (English or Hindi)' },
        type: { type: 'string', enum: ['book', 'article', 'white_paper'] },
        language: { type: 'string', enum: ['en', 'hi', 'bilingual'] },
        page: { type: 'integer', minimum: 1, default: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 25, default: 10 }
      }
    }
  },
  {
    name: 'get_publication',
    description:
      'Retrieve public metadata and assessor-confirmed Qrate summary for a published WAIMS work by ID or slug.',
    requiredScope: 'catalog:read',
    readOnly: true,
    inputSchema: {
      type: 'object',
      required: ['idOrSlug'],
      properties: {
        idOrSlug: { type: 'string', description: 'Publication UUID or URL slug' }
      }
    }
  },
  {
    name: 'get_author',
    description:
      'Retrieve a public WAIMS author profile and their published works (no private emails or account details).',
    requiredScope: 'authors:read',
    readOnly: true,
    inputSchema: {
      type: 'object',
      required: ['authorId'],
      properties: {
        authorId: { type: 'string', description: 'Author UUID' }
      }
    }
  },
  {
    name: 'get_qrate_card',
    description:
      'Retrieve an assessor-confirmed public WAIMS Qrate card and dimension scores for a publication.',
    requiredScope: 'qrate:read',
    readOnly: true,
    inputSchema: {
      type: 'object',
      required: ['publicationId'],
      properties: {
        publicationId: { type: 'string', description: 'Publication UUID' }
      }
    }
  }
];

function hasToolScope(grantedScopes: ApiKeyScope[], requiredScope: ApiKeyScope): boolean {
  if (grantedScopes.includes(requiredScope)) return true;
  if (requiredScope === 'search:read' && grantedScopes.includes('catalog:read')) {
    return true;
  }
  return false;
}

/**
 * Official Read-Only WAIMS MCP JSON-RPC 2.0 Server (P7-T06).
 * Backed by the P7-T04 PublicCatalogRepository (public published rows & confirmed Qrate only).
 */
export class WaimsMcpServer {
  private readonly catalogRepo: PublicCatalogRepository;

  constructor(catalogRepo: PublicCatalogRepository = defaultPublicCatalogRepository) {
    this.catalogRepo = catalogRepo;
  }

  public listTools(grantedScopes?: ApiKeyScope[]): McpToolDefinition[] {
    if (!grantedScopes) return WAIMS_MCP_TOOLS.map((t) => ({ ...t }));
    return WAIMS_MCP_TOOLS.filter((t) => hasToolScope(grantedScopes, t.requiredScope)).map((t) => ({
      ...t
    }));
  }

  public async handleJsonRpc(
    rawPayload: unknown,
    context: { grantedScopes: ApiKeyScope[] }
  ): Promise<McpJsonRpcResponse> {
    const parsed = McpJsonRpcRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' }
      };
    }

    const req = parsed.data;
    const id = req.id ?? null;

    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: WAIMS_MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false }
          },
          serverInfo: {
            name: 'waims-public-mcp',
            version: '1.0.0',
            readOnly: true
          }
        }
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: this.listTools(context.grantedScopes).map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
            annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }
          }))
        }
      };
    }

    if (req.method === 'tools/call') {
      const toolNameRaw = req.params?.name;
      const toolParsed = McpToolNameSchema.safeParse(toolNameRaw);
      if (!toolParsed.success) {
        return {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32601,
            message: `Unknown or unsupported tool '${String(toolNameRaw ?? '')}'. WAIMS MCP exposes read-only tools only.`
          }
        };
      }

      const toolName: McpToolName = toolParsed.data;
      const toolDef = WAIMS_MCP_TOOLS.find((t) => t.name === toolName)!;
      if (!hasToolScope(context.grantedScopes, toolDef.requiredScope)) {
        return {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32003,
            message: `API key is missing required scope '${toolDef.requiredScope}' for tool '${toolName}'.`
          }
        };
      }

      const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

      try {
        let data: unknown;
        if (toolName === 'search_publications') {
          const validArgs = McpSearchPublicationsArgsSchema.safeParse(args);
          if (!validArgs.success) {
            return {
              jsonrpc: '2.0',
              id,
              error: { code: -32602, message: 'Invalid arguments for search_publications.' }
            };
          }
          data = await this.catalogRepo.listCatalogAsync({
            q: validArgs.data.q,
            type: validArgs.data.type,
            language: validArgs.data.language,
            page: validArgs.data.page,
            limit: validArgs.data.limit
          });
        } else if (toolName === 'get_publication') {
          const validArgs = McpGetPublicationArgsSchema.safeParse(args);
          if (!validArgs.success) {
            return {
              jsonrpc: '2.0',
              id,
              error: { code: -32602, message: 'Invalid arguments for get_publication.' }
            };
          }
          data = await this.catalogRepo.getCatalogItemAsync(validArgs.data.idOrSlug);
        } else if (toolName === 'get_author') {
          const validArgs = McpGetAuthorArgsSchema.safeParse(args);
          if (!validArgs.success) {
            return {
              jsonrpc: '2.0',
              id,
              error: { code: -32602, message: 'Invalid arguments for get_author.' }
            };
          }
          data = await this.catalogRepo.getAuthorByIdAsync(validArgs.data.authorId);
        } else {
          const validArgs = McpGetQrateCardArgsSchema.safeParse(args);
          if (!validArgs.success) {
            return {
              jsonrpc: '2.0',
              id,
              error: { code: -32602, message: 'Invalid arguments for get_qrate_card.' }
            };
          }
          data = await this.catalogRepo.getQrateCardByPublicationIdAsync(
            validArgs.data.publicationId
          );
        }

        if (data === null) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: JSON.stringify({ found: false }) }]
            }
          };
        }

        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: false,
            content: [{ type: 'text', text: JSON.stringify(data) }]
          }
        };
      } catch {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32603, message: 'Internal error executing read-only MCP tool.' }
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unsupported MCP method '${req.method}'.` }
    };
  }
}

export const defaultWaimsMcpServer = new WaimsMcpServer();
