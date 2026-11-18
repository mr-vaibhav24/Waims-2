import type { LegacyRedirectRule } from '@waims/types';

export const TOP_50_LEGACY_REDIRECT_RULES: LegacyRedirectRule[] = [
  // 1-5 Core / Home
  { legacyPath: '/', targetPath: '/', category: 'core' },
  { legacyPath: '/index.html', targetPath: '/', category: 'core' },
  { legacyPath: '/index.php', targetPath: '/', category: 'core' },
  { legacyPath: '/home', targetPath: '/', category: 'core' },
  { legacyPath: '/home.html', targetPath: '/', category: 'core' },

  // 6-8 About
  { legacyPath: '/about.html', targetPath: '/about', category: 'core' },
  { legacyPath: '/about-us', targetPath: '/about', category: 'core' },
  { legacyPath: '/about.php', targetPath: '/about', category: 'core' },

  // 9-12 Services & Pricing
  { legacyPath: '/services', targetPath: '/pricing', category: 'services' },
  { legacyPath: '/services.html', targetPath: '/pricing', category: 'services' },
  { legacyPath: '/publishing-services', targetPath: '/pricing', category: 'services' },
  { legacyPath: '/editorial-services.php', targetPath: '/pricing', category: 'services' },

  // 13-18 Journals & Issues
  { legacyPath: '/journal', targetPath: '/catalog?type=journal', category: 'journals' },
  { legacyPath: '/journals', targetPath: '/catalog?type=journal', category: 'journals' },
  { legacyPath: '/ijaresm', targetPath: '/catalog?type=journal', category: 'journals' },
  { legacyPath: '/ijaresm.html', targetPath: '/catalog?type=journal', category: 'journals' },
  { legacyPath: '/current-issue.php', targetPath: '/catalog?type=journal', category: 'journals' },
  { legacyPath: '/past-issues.php', targetPath: '/catalog?type=journal', category: 'journals' },

  // 19-25 Books & Publications
  { legacyPath: '/books', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/books.html', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/books.php', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/book-publication', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/publications', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/publications.html', targetPath: '/catalog', category: 'books' },
  { legacyPath: '/blank-books', targetPath: '/catalog?type=blank_book', category: 'books' },

  // 26-36 Authors & Submissions
  { legacyPath: '/author-guidelines', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/guidelines.html', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/guidelines.php', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/submit-paper', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/submit-paper.php', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/submission', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/submission.html', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/peer-review-process', targetPath: '/publish', category: 'authors' },
  { legacyPath: '/editorial-board', targetPath: '/about', category: 'authors' },
  { legacyPath: '/editorial-board.html', targetPath: '/about', category: 'authors' },
  { legacyPath: '/advisory-board.php', targetPath: '/about', category: 'authors' },

  // 37-40 Events & Conferences
  { legacyPath: '/awards', targetPath: '/events', category: 'events' },
  { legacyPath: '/conferences', targetPath: '/events', category: 'events' },
  { legacyPath: '/events', targetPath: '/events', category: 'events' },
  { legacyPath: '/webinars.html', targetPath: '/events', category: 'events' },

  // 41-43 Memberships & Subscriptions
  { legacyPath: '/membership', targetPath: '/pricing', category: 'services' },
  { legacyPath: '/membership.php', targetPath: '/pricing', category: 'services' },
  { legacyPath: '/plans', targetPath: '/pricing', category: 'services' },

  // 44-46 Contact
  { legacyPath: '/contact', targetPath: '/contact', category: 'core' },
  { legacyPath: '/contact.html', targetPath: '/contact', category: 'core' },
  { legacyPath: '/contact-us.php', targetPath: '/contact', category: 'core' },

  // 47-50 Legal & Terms
  { legacyPath: '/privacy-policy', targetPath: '/privacy/dpdp', category: 'legal' },
  { legacyPath: '/privacy.html', targetPath: '/privacy/dpdp', category: 'legal' },
  { legacyPath: '/terms-and-conditions', targetPath: '/terms', category: 'legal' },
  { legacyPath: '/terms.html', targetPath: '/terms', category: 'legal' },
];

/**
 * Sanitizes and guards against OWASP A01 open redirect vulnerabilities.
 * Ensures the destination is strictly an approved relative path or canonical WAIMS 2.0 origin.
 */
export function sanitizeRedirectDestination(target: string): string {
  if (!target) return '/';

  // Prevent protocol-relative URLs (e.g. //evil.com)
  if (target.startsWith('//')) {
    return '/';
  }

  // If absolute URL, ensure it belongs strictly to https://waims.org
  if (/^https?:\/\//i.test(target)) {
    try {
      const parsed = new URL(target);
      if (parsed.hostname === 'waims.org' || parsed.hostname === 'www.waims.org') {
        return parsed.pathname + parsed.search;
      }
      return '/'; // Disallow external domains
    } catch {
      return '/';
    }
  }

  // Ensure starts with single slash
  return target.startsWith('/') ? target : `/${target}`;
}

