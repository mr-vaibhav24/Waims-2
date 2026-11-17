import { Liquid } from 'liquidjs';
import {
  type BookTemplate,
  type BookTemplateSettings,
  STANDARD_TRIM_SIZES,
} from '@waims/types';

export const liquidEngine = new Liquid({
  cache: true,
  strictVariables: false,
  strictFilters: false,
});

// Custom Liquid filters
liquidEngine.registerFilter('romanize', (num: number): string => {
  if (typeof num !== 'number' || num <= 0) return String(num);
  const romanMap: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let result = '';
  let n = num;
  for (const [val, roman] of romanMap) {
    while (n >= val) {
      result += roman;
      n -= val;
    }
  }
  return result;
});

liquidEngine.registerFilter('devanagari_digits', (val: string | number): string => {
  const devanagariDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return String(val).replace(/\d/g, (d) => devanagariDigits[parseInt(d, 10)]);
});

liquidEngine.registerFilter('word_count', (text: string): number => {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
});

liquidEngine.registerFilter('truncate_header', (text: string, maxLen = 45): string => {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1).trim() + '…';
});

// 1. Starter Template: Academic Monograph
export const ACADEMIC_MONOGRAPH_TEMPLATE: BookTemplate = {
  id: 'academic-monograph',
  name: 'Academic Monograph',
  category: 'academic',
  description: 'Rigorous scholarly design conforming to university press standards with running headers, footnote positioning, and full Devanagari typography support.',
  defaultSettings: {
    trimSize: STANDARD_TRIM_SIZES.royal,
    margins: {
      topMm: 22,
      bottomMm: 24,
      insideMm: 25, // gutter
      outsideMm: 20,
      bleedMm: 3,
    },
    typography: {
      bodyFont: 'Merriweather, "Noto Serif Devanagari", Georgia, serif',
      headingFont: 'Cinzel, "Noto Serif Devanagari", Garamond, serif',
      bodyFontSizePt: 10.5,
      bodyLineHeight: 1.45,
      headingLineHeight: 1.2,
      paragraphIndentMm: 5,
      paragraphSpacingMm: 0,
      hyphenation: true,
    },
    headersFooters: {
      runningHeaderMode: 'title-chapter',
      runningHeaderVerso: 'World Academic Publishing',
      runningHeaderRecto: 'Chapter',
      folioPosition: 'bottom-outside',
      folioFormat: 'arabic',
      hideFolioOnChapterStart: true,
    },
    palette: {
      primary: '#0f172a',
      secondary: '#334155',
      background: '#ffffff',
      text: '#1e293b',
      accent: '#0d9488',
    },
    version: 1,
  },
  liquidSource: `
<article class="monograph-chapter" data-chapter-id="{{ chapter.id }}">
  <header class="chapter-opener">
    <div class="chapter-number">CHAPTER {{ chapter.index }}</div>
    <h1 class="chapter-title" id="{{ chapter.id }}">{{ chapter.title }}</h1>
    {% if chapter.author %}
      <div class="chapter-author">{{ chapter.author }}</div>
    {% endif %}
  </header>
  <div class="chapter-body">
    {{ chapter.html }}
  </div>
  {% if chapter.footnotes and chapter.footnotes.size > 0 %}
    <footer class="chapter-footnotes">
      <div class="footnote-separator"></div>
      {% for fn in chapter.footnotes %}
        <div class="footnote-item" id="fn-{{ fn.index }}">
          <sup class="fn-marker">{{ fn.index }}</sup>
          <span class="fn-content">{{ fn.text }}</span>
        </div>
      {% endfor %}
    </footer>
  {% endif %}
</article>
  `.trim(),
  cssSource: `
@page {
  size: {{ settings.trimSize.widthMm }}mm {{ settings.trimSize.heightMm }}mm;
  margin-top: {{ settings.margins.topMm }}mm;
  margin-bottom: {{ settings.margins.bottomMm }}mm;
  margin-left: {{ settings.margins.insideMm }}mm;
  margin-right: {{ settings.margins.outsideMm }}mm;
}

@page :left {
  @top-left {
    content: "{{ settings.headersFooters.runningHeaderVerso }}";
    font-family: {{ settings.typography.headingFont }};
    font-size: 8pt;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  @bottom-left {
    content: counter(page);
    font-family: {{ settings.typography.bodyFont }};
    font-size: 9pt;
  }
}

@page :right {
  @top-right {
    content: string(chapter-title);
    font-family: {{ settings.typography.headingFont }};
    font-size: 8pt;
    letter-spacing: 0.05em;
  }
  @bottom-right {
    content: counter(page);
    font-family: {{ settings.typography.bodyFont }};
    font-size: 9pt;
  }
}

@page:first {
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}

body {
  font-family: {{ settings.typography.bodyFont }};
  font-size: {{ settings.typography.bodyFontSizePt }}pt;
  line-height: {{ settings.typography.bodyLineHeight }};
  color: {{ settings.palette.text }};
  background-color: {{ settings.palette.background }};
  hyphens: {% if settings.typography.hyphenation %}auto{% else %}none{% endif %};
}

[lang="hi"], .devanagari {
  font-family: "Noto Serif Devanagari", "Noto Sans Devanagari", serif;
  hyphens: none !important;
  word-break: normal;
}

.monograph-chapter {
  page-break-before: always;
}

.chapter-opener {
  margin-top: 30mm;
  margin-bottom: 15mm;
  text-align: center;
}

.chapter-number {
  font-family: {{ settings.typography.headingFont }};
  font-size: 11pt;
  letter-spacing: 0.15em;
  color: {{ settings.palette.accent }};
  margin-bottom: 4mm;
}

.chapter-title {
  font-family: {{ settings.typography.headingFont }};
  font-size: 20pt;
  line-height: {{ settings.typography.headingLineHeight }};
  font-weight: 700;
  string-set: chapter-title content();
  margin-bottom: 5mm;
}

.chapter-author {
  font-style: italic;
  font-size: 11pt;
  color: {{ settings.palette.secondary }};
}

.chapter-body p {
  text-indent: {{ settings.typography.paragraphIndentMm }}mm;
  margin-bottom: {{ settings.typography.paragraphSpacingMm }}mm;
  margin-top: 0;
  text-align: justify;
  orphans: 2;
  widows: 2;
}

.chapter-body p:first-of-type {
  text-indent: 0;
}

.chapter-footnotes {
  margin-top: 8mm;
  font-size: 8pt;
  line-height: 1.3;
}

.footnote-separator {
  width: 25mm;
  border-top: 0.5pt solid {{ settings.palette.secondary }};
  margin-bottom: 3mm;
}
  `.trim(),
};

// 2. Starter Template: General Trade / Edited Collection
export const GENERAL_TRADE_TEMPLATE: BookTemplate = {
  id: 'general-trade',
  name: 'General Trade & Edited Collection',
  category: 'trade',
  description: 'Contemporary, highly readable layout for trade non-fiction, anthologies, and multi-contributor volumes with chapter bios and elegant drop accents.',
  defaultSettings: {
    trimSize: STANDARD_TRIM_SIZES.demyOctavo,
    margins: {
      topMm: 20,
      bottomMm: 20,
      insideMm: 22,
      outsideMm: 18,
      bleedMm: 3,
    },
    typography: {
      bodyFont: '"Source Serif 4", "Noto Serif Devanagari", Georgia, serif',
      headingFont: '"Inter", "Noto Sans Devanagari", sans-serif',
      bodyFontSizePt: 10,
      bodyLineHeight: 1.5,
      headingLineHeight: 1.25,
      paragraphIndentMm: 4,
      paragraphSpacingMm: 2,
      hyphenation: true,
    },
    headersFooters: {
      runningHeaderMode: 'chapter-only',
      runningHeaderVerso: 'WAIMS Edition',
      runningHeaderRecto: 'Chapter',
      folioPosition: 'bottom-center',
      folioFormat: 'arabic',
      hideFolioOnChapterStart: true,
    },
    palette: {
      primary: '#18181b',
      secondary: '#52525b',
      background: '#ffffff',
      text: '#27272a',
      accent: '#2563eb',
    },
    version: 1,
  },
  liquidSource: `
<article class="trade-chapter" data-chapter-id="{{ chapter.id }}">
  <header class="trade-header">
    <div class="trade-badge">0{{ chapter.index }}</div>
    <h1 class="trade-title" id="{{ chapter.id }}">{{ chapter.title }}</h1>
    {% if chapter.author %}
      <div class="trade-byline">By {{ chapter.author }}</div>
    {% endif %}
  </header>
  <div class="trade-content">
    {{ chapter.html }}
  </div>
</article>
  `.trim(),
  cssSource: `
@page {
  size: {{ settings.trimSize.widthMm }}mm {{ settings.trimSize.heightMm }}mm;
  margin-top: {{ settings.margins.topMm }}mm;
  margin-bottom: {{ settings.margins.bottomMm }}mm;
  margin-left: {{ settings.margins.insideMm }}mm;
  margin-right: {{ settings.margins.outsideMm }}mm;
}

@page :left {
  @top-center {
    content: "{{ settings.headersFooters.runningHeaderVerso }}";
    font-family: {{ settings.typography.headingFont }};
    font-size: 8pt;
  }
  @bottom-center {
    content: counter(page);
    font-family: {{ settings.typography.bodyFont }};
    font-size: 8.5pt;
  }
}

@page :right {
  @top-center {
    content: string(chapter-title);
    font-family: {{ settings.typography.headingFont }};
    font-size: 8pt;
  }
  @bottom-center {
    content: counter(page);
    font-family: {{ settings.typography.bodyFont }};
    font-size: 8.5pt;
  }
}

body {
  font-family: {{ settings.typography.bodyFont }};
  font-size: {{ settings.typography.bodyFontSizePt }}pt;
  line-height: {{ settings.typography.bodyLineHeight }};
  color: {{ settings.palette.text }};
  background-color: {{ settings.palette.background }};
}

[lang="hi"], .devanagari {
  font-family: "Noto Serif Devanagari", "Noto Sans Devanagari", serif;
  hyphens: none !important;
}

.trade-chapter {
  page-break-before: always;
}

.trade-header {
  margin-top: 25mm;
  margin-bottom: 12mm;
  border-bottom: 2pt solid {{ settings.palette.accent }};
  padding-bottom: 6mm;
}

.trade-badge {
  font-family: {{ settings.typography.headingFont }};
  font-size: 14pt;
  font-weight: 700;
  color: {{ settings.palette.accent }};
}

.trade-title {
  font-family: {{ settings.typography.headingFont }};
  font-size: 22pt;
  line-height: {{ settings.typography.headingLineHeight }};
  font-weight: 800;
  string-set: chapter-title content();
  margin: 3mm 0;
}

.trade-byline {
  font-size: 10pt;
  color: {{ settings.palette.secondary }};
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.trade-content p {
  margin-bottom: {{ settings.typography.paragraphSpacingMm }}mm;
  text-align: left;
  orphans: 2;
  widows: 2;
}
  `.trim(),
};

export const TEMPLATE_REGISTRY: Record<string, BookTemplate> = {
  'academic-monograph': ACADEMIC_MONOGRAPH_TEMPLATE,
  'general-trade': GENERAL_TRADE_TEMPLATE,
};

export function getTemplate(templateId: string): BookTemplate {
  return TEMPLATE_REGISTRY[templateId] || ACADEMIC_MONOGRAPH_TEMPLATE;
}

export function listTemplates(): BookTemplate[] {
  return Object.values(TEMPLATE_REGISTRY);
}

export async function renderTemplateHtml(
  template: BookTemplate,
  chapter: { id: string; title: string; html: string; author?: string; index: number; footnotes?: { index: number; text: string }[] },
  settings: BookTemplateSettings
): Promise<string> {
  return liquidEngine.parseAndRender(template.liquidSource, {
    chapter,
    settings,
  });
}

export async function renderTemplateCss(
  template: BookTemplate,
  settings: BookTemplateSettings
): Promise<string> {
  return liquidEngine.parseAndRender(template.cssSource, {
    settings,
  });
}
