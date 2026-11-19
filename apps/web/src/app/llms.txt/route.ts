/* llms.txt (P1-T14 AEO): a plain summary of WAIMS for AI answer engines. https://llmstxt.org */
export const dynamic = 'force-static';

export function GET() {
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const body = `# WAIMS

> WAIMS is an Indian publishing portal for books, research papers, articles and white papers in English and Hindi. Every work is original, editorially reviewed by WAIMS editors, and published by WAIMS; copyright stays with the author.

## Read
- [Books](${base}/books): published books and open books accepting chapters
- [Research and articles](${base}/books?type=article): papers, articles and white papers
- [Events](${base}/events): launches, webinars and award nights

## Publish
- [Pricing](${base}/pricing): publishing packages, paid only after editorial approval
- [Publishing consultation](${base}/services/consultation): book a call with the WAIMS team
- [Qrate](${base}/qrate): independent quality assessment of published work

## Trust
- [About WAIMS](${base}/about)
- [Policies](${base}/policies/terms): terms, privacy, refunds and editorial policy
- Acceptance certificates can be verified at ${base}/verify/acceptance/<registration-number>
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
