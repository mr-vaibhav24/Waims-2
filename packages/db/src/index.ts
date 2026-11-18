import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index';

export * from './schema/index';
export * from './audit';
export * from './search';
export * from './auth';
export * from './analytics';
export * from './payments/index';
export * from './media';
export * from './commerce/index';
export * from './notifications/index';
export * from './institutions/index';
export * from './translation/index';
export * from './importers/index';
export * from './provenance/index';
export * from './grammar/index';
export * from './pagination/index';
export * from './certificates/index';
export * from './team-books/index';
export * from './team-book-submission/index';
export * from './nominations/index';
export * from './ticketing/index';
export * from './qrate/index';
export * from './history/index';
export * from './workflow/index';
export * from './export/index';
export * from './blank-books/index';
export * from './public-api/index';
export * from './broadcasts/index';
export * from './persistence/index';
export * from './page-data/index';
export * from './studio-drafts/index';
export * from './scheduling-store/index';
export * from './contact-inbox/index';
export * from './site-settings/index';
export * from './seed/index';
export * from './github/index';
export * from './placement/index';
export * from './audio/index';
export * from './alignment/index';
export * from './membership/index';
export * from './teams/index';
export * from './linkedin/index';
export * from './raw-to-fine/index';
export * from './deals/index';
export * from './rag/index';
export * from './assistant/index';
export * from './recommendations/index';
export * from './webhooks/index';
export * from './mcp/index';
export * from './crossref/index';
export * from './distribution/index';
export * from './performance/index';
export * from './dpdp/index';
export * from './redirects/index';
export * from './editor-profiles/index';
export * from './editorial-desk/index';
<<<<<<< HEAD
export * from './edit-log/index';
export * from './manuscript-upload/index';
=======
>>>>>>> 1cf26d0fe94cea35f5757ff6c3287bdc57019237
export * from './acceptance-certificate/index';

export function createDbClient(connectionString: string) {
  const client = postgres(connectionString);
  return drizzle(client, { schema });
}

export type DbClient = ReturnType<typeof createDbClient>;

