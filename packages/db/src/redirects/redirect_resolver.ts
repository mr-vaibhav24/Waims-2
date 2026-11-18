import type { RedirectEvaluationResult } from '@waims/types';
import {
  TOP_50_LEGACY_REDIRECT_RULES,
  sanitizeRedirectDestination,
} from './mapping_table';

export interface ResolveOptions {
  host?: string;
  baseUrl?: string; // Default: https://waims.org
}

/**
 * Resolves a request path or URL against the top 50 legacy waims.co.in redirect rules.
 */
export function resolveLegacyRedirect(
  inputPathOrUrl: string,
  options: ResolveOptions = {}
): RedirectEvaluationResult {
  const host = (options.host || '').toLowerCase();
  const isLegacyHost = host === 'waims.co.in' || host === 'www.waims.co.in';

  let rawPath = inputPathOrUrl;
  if (/^https?:\/\//i.test(inputPathOrUrl)) {
    try {
      const u = new URL(inputPathOrUrl);
      rawPath = u.pathname + u.search;
    } catch {
      rawPath = '/';
    }
  }

  // Normalize path: lowercase, ensure leading slash, remove trailing slash if not root
  const pathname = rawPath.split('?')[0];
  let normalized = (pathname || '/').toLowerCase();
  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  // Exact match search
  const rule = TOP_50_LEGACY_REDIRECT_RULES.find((r) => r.legacyPath === normalized);

  if (rule) {
    const safeTarget = sanitizeRedirectDestination(rule.targetPath);
    const targetUrl = options.baseUrl ? `${options.baseUrl.replace(/\/$/, '')}${safeTarget}` : safeTarget;
    return {
      isRedirect: true,
      statusCode: 301,
      targetUrl,
      matchedRule: rule.legacyPath,
    };
  }

  // If host is explicitly legacy domain waims.co.in but path is unmapped, fallback to root or query-mapped target
  if (isLegacyHost) {
    const safeTarget = sanitizeRedirectDestination(normalized);
    const targetUrl = options.baseUrl ? `${options.baseUrl.replace(/\/$/, '')}${safeTarget}` : safeTarget;
    return {
      isRedirect: true,
      statusCode: 301,
      targetUrl,
      matchedRule: 'legacy_host_fallback',
    };
  }

  return {
    isRedirect: false,
    statusCode: 301,
    targetUrl: null,
    matchedRule: null,
  };
}
