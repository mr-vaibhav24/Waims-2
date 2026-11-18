import { AppError, PublicationSlugSchema } from '@waims/types';

export interface ShareCardRenderInput {
  title: string;
  hindiTitle?: string;
  authorName: string;
  authorDesignation?: string;
  institution?: string;
  qrateGrade?: string;
  qrateScore?: number;
  qrateConfirmed: boolean;
  accentHex?: string;
}

const DEFAULT_PUBLIC_ORIGIN = 'https://waims.org';

export function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Constructs a strictly validated public WAIMS PDP URL from a publication slug.
 * Rejects arbitrary external URLs, open-redirect attempts, or path traversal.
 */
export function buildPublicPdpUrl(publicationSlug: string, originOverride?: string): string {
  const parsedSlug = PublicationSlugSchema.safeParse(publicationSlug);
  if (!parsedSlug.success) {
    throw new AppError('Invalid publication slug for public PDP URL', 400, 'INVALID_PDP_SLUG');
  }

  const candidateOrigin = (originOverride ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_PUBLIC_ORIGIN).trim();
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(candidateOrigin);
  } catch {
    throw new AppError('Invalid public WAIMS base URL configuration', 500, 'INVALID_PUBLIC_ORIGIN');
  }

  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    throw new AppError('Public WAIMS base URL must use http or https', 400, 'INVALID_PUBLIC_ORIGIN');
  }

  const cleanOrigin = `${parsedOrigin.protocol}//${parsedOrigin.host}`;
  return `${cleanOrigin}/books/${encodeURIComponent(parsedSlug.data)}`;
}

/**
 * Generates the official 1-click LinkedIn offsite share URL.
 * Uses zero LinkedIn OAuth credentials, cookies, or API tokens.
 */
export function buildLinkedInShareOffsiteUrl(publicPdpUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(publicPdpUrl);
  } catch {
    throw new AppError('Invalid public PDP URL', 400, 'INVALID_PDP_URL');
  }
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !parsed.pathname.startsWith('/books/')) {
    throw new AppError('LinkedIn share link must target a public WAIMS /books/ PDP URL', 400, 'INVALID_PDP_URL');
  }
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(parsed.toString())}`;
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          return lines;
        }
      }
      current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  return lines;
}

/**
 * Renders a 1200x630 Open Graph SVG share card supporting both English and Devanagari Hindi titles.
 * Only renders Qrate badge when qrateConfirmed is true.
 */
export function renderLinkedInShareCardSvg(input: ShareCardRenderInput): string {
  const accent = input.accentHex && /^#[0-9a-fA-F]{6}$/.test(input.accentHex) ? input.accentHex : '#E85D04';
  const titleLines = wrapTextLines(input.title, 34, 3);
  const hindiLines = input.hindiTitle ? wrapTextLines(input.hindiTitle, 36, 2) : [];
  const authorLine = escapeXmlText(input.authorName);
  const metaParts = [input.authorDesignation, input.institution].filter(Boolean).join(' · ');
  const metaLine = metaParts ? escapeXmlText(metaParts.slice(0, 88)) : 'Published on WAIMS 2.0';

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="390" y="${215 + idx * 54}" fill="#141414" font-size="44" font-weight="700" font-family="'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif">${escapeXmlText(line)}</text>`
    )
    .join('\n    ');

  const hindiStartY = 215 + titleLines.length * 54 + 14;
  const hindiSvg = hindiLines
    .map(
      (line, idx) =>
        `<text x="390" y="${hindiStartY + idx * 38}" fill="#4A4A4A" font-size="28" font-weight="500" font-family="'Noto Sans Devanagari', 'Noto Sans', system-ui, sans-serif">${escapeXmlText(line)}</text>`
    )
    .join('\n    ');

  const showQrate = input.qrateConfirmed && Boolean(input.qrateGrade);
  const qrateLabel = showQrate
    ? `QRATE ${escapeXmlText(input.qrateGrade!)}${typeof input.qrateScore === 'number' ? ` · ${Math.round(input.qrateScore)}/100` : ''}`
    : 'PEER-REVIEWED PUBLICATION';

  const coverTitleSnippet = wrapTextLines(input.title, 16, 4)
    .map(
      (line, idx) =>
        `<text x="195" y="${235 + idx * 30}" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="700" font-family="'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif">${escapeXmlText(line)}</text>`
    )
    .join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXmlText(input.title)}">
  <rect width="1200" height="630" fill="#FAF8F5"/>
  <rect x="0" y="0" width="1200" height="12" fill="${accent}"/>
  <rect x="64" y="88" width="262" height="390" rx="14" fill="#18181B"/>
  <rect x="64" y="88" width="18" height="390" rx="4" fill="${accent}"/>
  <text x="195" y="150" text-anchor="middle" fill="#F4F4F5" font-size="14" font-weight="600" letter-spacing="2" font-family="'Noto Sans', system-ui, sans-serif">WAIMS EDITION</text>
  ${coverTitleSnippet}
  <text x="195" y="438" text-anchor="middle" fill="#D4D4D8" font-size="15" font-family="'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif">${escapeXmlText(input.authorName.slice(0, 24))}</text>

  <rect x="390" y="92" width="290" height="38" rx="19" fill="${showQrate ? '#ECFDF3' : '#F4F4F5'}" stroke="${showQrate ? '#15803D' : '#D4D4D8'}"/>
  <text x="535" y="117" text-anchor="middle" fill="${showQrate ? '#166534' : '#3F3F46'}" font-size="15" font-weight="700" letter-spacing="1" font-family="'Noto Sans', system-ui, sans-serif">${qrateLabel}</text>

  ${titleSvg}
  ${hindiSvg}

  <line x1="390" y1="478" x2="1128" y2="478" stroke="#E4E4E7" stroke-width="2"/>
  <text x="390" y="522" fill="#141414" font-size="24" font-weight="700" font-family="'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif">${authorLine}</text>
  <text x="390" y="556" fill="#52525B" font-size="19" font-family="'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif">${metaLine}</text>
  <text x="1128" y="556" text-anchor="end" fill="${accent}" font-size="20" font-weight="700" font-family="'Noto Sans', system-ui, sans-serif">WAIMS 2.0</text>
</svg>`;
}
