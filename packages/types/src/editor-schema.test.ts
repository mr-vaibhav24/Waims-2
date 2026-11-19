import { describe, it, expect } from 'vitest';
import {
  validateTiptapDoc,
  sanitizeEditorPasteHtml,
  ALLOWED_INK_COLORS,
} from './editor-schema';

describe('Tiptap Server-Side Schema Validation', () => {
  it('validates a correct minimal document', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Hello world',
            },
          ],
        },
      ],
    };
    const result = validateTiptapDoc(doc);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validates heading levels 1 through 6 and rejects invalid levels', () => {
    const validDoc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Section 1' }],
        },
      ],
    };
    expect(validateTiptapDoc(validDoc).valid).toBe(true);

    const invalidDoc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 7 },
          content: [{ type: 'text', text: 'Too deep' }],
        },
      ],
    };
    const invalidResult = validateTiptapDoc(invalidDoc);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors[0]).toContain('Heading level must be an integer between 1 and 6');
  });

  it('allows inline base64 PNG images and rejects external URLs or SVGs', () => {
    // Generate valid dummy PNG base64 string
    const validBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const inlinePngDoc = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: `data:image/png;base64,${validBase64}` },
        },
      ],
    };
    expect(validateTiptapDoc(inlinePngDoc).valid).toBe(true);

    const externalImageDoc = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'https://malicious.site/exploit.png' },
        },
      ],
    };
    const externalResult = validateTiptapDoc(externalImageDoc);
    expect(externalResult.valid).toBe(false);
    expect(externalResult.errors[0]).toContain('inline base64 PNG');

    const svgImageDoc = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==' },
        },
      ],
    };
    const svgResult = validateTiptapDoc(svgImageDoc);
    expect(svgResult.valid).toBe(false);
    expect(svgResult.errors[0]).toContain('inline base64 PNG');
  });

  it('restricts textStyle marks strictly to the 3 permitted ink colors', () => {
    for (const color of ALLOWED_INK_COLORS) {
      const doc = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Colored text',
                marks: [{ type: 'textStyle', attrs: { color } }],
              },
            ],
          },
        ],
      };
      expect(validateTiptapDoc(doc).valid).toBe(true);
    }

    const invalidColorDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Disallowed green',
              marks: [{ type: 'textStyle', attrs: { color: '#00FF00' } }],
            },
          ],
        },
      ],
    };
    const result = validateTiptapDoc(invalidColorDoc);
    expect(result.valid).toBe(false);
  });

  it('rejects disallowed node types like raw scripts or iframes', () => {
    const maliciousDoc = {
      type: 'doc',
      content: [
        {
          type: 'script',
          text: 'alert("xss")',
        },
      ],
    };
    const result = validateTiptapDoc(maliciousDoc);
    expect(result.valid).toBe(false);
  });
});

describe('Editor Paste Sanitization & Hindi Preservation', () => {
  it('strips dangerous HTML scripts and malicious attributes', () => {
    const dirty = '<p>Normal text</p><script>alert("xss")</script><img src="x" onerror="alert(1)">';
    const cleaned = sanitizeEditorPasteHtml(dirty);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('onerror');
    expect(cleaned).toContain('Normal text');
  });

  it('preserves Hindi matras and complex words faithfully', () => {
    const hindiInput = '<p>नमस्ते भारत! यह हमारी नई किताब का प्रकाशन है।</p>';
    const cleaned = sanitizeEditorPasteHtml(hindiInput);
    expect(cleaned).toContain('नमस्ते भारत! यह हमारी नई किताब का प्रकाशन है।');
  });

  it('preserves Hindi conjuncts with halant (virama)', () => {
    const conjuncts = '<p>संयुक्त अक्षर: क्या, प्यार, द्वंद्व, राष्ट्र, स्त्री, बुद्धि</p>';
    const cleaned = sanitizeEditorPasteHtml(conjuncts);
    expect(cleaned).toContain('संयुक्त अक्षर: क्या, प्यार, द्वंद्व, राष्ट्र, स्त्री, बुद्धि');
  });

  it('preserves Hindi Zero-Width Joiner (ZWJ) and Zero-Width Non-Joiner (ZWNJ)', () => {
    // E.g. Eyelashe Ra / reph with ZWJ: \u0930\u094D\u200D
    const withZwj = '<p>र्या \u0930\u094D\u200Dया</p>';
    const cleanedZwj = sanitizeEditorPasteHtml(withZwj);
    expect(cleanedZwj).toContain('\u200D');

    // E.g. Explicit virama display with ZWNJ: \u0915\u094D\u200C\u0915
    const withZwnj = '<p>क्\u200Cक</p>';
    const cleanedZwnj = sanitizeEditorPasteHtml(withZwnj);
    expect(cleanedZwnj).toContain('\u200C');
  });
});
