/** Structured data for search and answer engines. `<` is escaped so content can never close the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export function breadcrumbs(items: [string, string][]) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path}` })) };
}

export function faqPage(faq: { q: string; a: string }[]) {
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
}

export function newsArticle(article: {
  headline: string;
  body: string;
  datePublished: string;
  url: string;
  outlets?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.headline,
    articleBody: article.body,
    datePublished: article.datePublished,
    dateModified: article.datePublished,
    url: article.url,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': article.url,
    },
    author: {
      '@type': 'Organization',
      name: 'WAIMS Academic Press',
      url: SITE_URL,
    },
    publisher: {
      '@type': 'Organization',
      name: 'WAIMS Publishing',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo.png`,
      },
    },
  };
}
