import { z } from 'zod';
import { type ApiKeyScope } from './public-api';

export const McpToolNameSchema = z.enum([
  'search_publications',
  'get_publication',
  'get_author',
  'get_qrate_card'
]);
export type McpToolName = z.infer<typeof McpToolNameSchema>;

export const McpSearchPublicationsArgsSchema = z.object({
  q: z.string().trim().min(1).max(200),
  type: z.enum(['book', 'article', 'white_paper']).optional(),
  language: z.enum(['en', 'hi', 'bilingual']).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(25).default(10)
});

export const McpGetPublicationArgsSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(200)
});

export const McpGetAuthorArgsSchema = z.object({
  authorId: z.string().trim().min(1).max(120)
});

export const McpGetQrateCardArgsSchema = z.object({
  publicationId: z.string().trim().min(1).max(120)
});

export const McpJsonRpcRequestSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().trim().min(1).max(80),
  params: z.record(z.unknown()).optional()
});
export type McpJsonRpcRequest = z.infer<typeof McpJsonRpcRequestSchema>;

export interface McpToolDefinition {
  name: McpToolName;
  description: string;
  requiredScope: ApiKeyScope;
  readOnly: true;
  inputSchema: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}
