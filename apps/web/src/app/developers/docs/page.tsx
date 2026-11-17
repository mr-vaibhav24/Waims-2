import { buildOpenApiSpec } from '@waims/db';
import DocsExplorer from './docs-explorer';

export const metadata = {
  title: 'WAIMS 2.0 Public REST API Documentation (OpenAPI 3.1)',
  description:
    'Interactive OpenAPI 3.1 reference, authentication guide, rate limits, and playground for WAIMS catalog, authors, and Qrate cards.'
};

export default function DeveloperDocsPage() {
  const spec = buildOpenApiSpec();
  return <DocsExplorer spec={spec} />;
}
