/**
 * TipTap / ProseMirror JSON document utilities for WAIMS 2.0.
 */

export interface ProseMirrorNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
}

/**
 * Recursively extracts plain text from a TipTap / ProseMirror document JSON structure.
 */
export function extractPlainText(doc: unknown): string {
  if (!doc) return '';

  if (typeof doc === 'string') {
    try {
      const parsed = JSON.parse(doc);
      return extractPlainText(parsed);
    } catch {
      return doc;
    }
  }

  if (typeof doc !== 'object') return '';

  const node = doc as ProseMirrorNode;

  if (node.text) {
    return node.text;
  }

  if (Array.isArray(node.content)) {
    const parts: string[] = [];
    for (const child of node.content) {
      const text = extractPlainText(child);
      if (text) parts.push(text);
    }

    // Block elements separate by newline
    const isBlock = ['paragraph', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'codeBlock'].includes(
      node.type
    );
    return isBlock ? parts.join(' ') + '\n' : parts.join(' ');
  }

  return '';
}

/**
 * Calculates word count and character count from text, handling both Latin and Devanagari Unicode.
 */
export function calculateContentStats(text: string): { wordCount: number; characterCount: number } {
  const normalized = text.trim();
  if (!normalized) {
    return { wordCount: 0, characterCount: 0 };
  }

  const characterCount = normalized.length;
  // Match whitespace-separated word tokens (Latin, Devanagari, digits, accented characters)
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const wordCount = tokens.length;

  return {
    wordCount,
    characterCount,
  };
}

/**
 * Generates a valid minimal TipTap document with a title heading and initial body paragraphs.
 */
export function createDefaultDocument(title: string, bodyText = ''): Record<string, unknown> {
  const content: ProseMirrorNode[] = [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: title }],
    },
  ];

  if (bodyText) {
    const paragraphs = bodyText.split(/\n\s*\n/).filter(Boolean);
    for (const p of paragraphs) {
      content.push({
        type: 'paragraph',
        content: [{ type: 'text', text: p.trim() }],
      });
    }
  } else {
    content.push({
      type: 'paragraph',
      content: [],
    });
  }

  return {
    type: 'doc',
    content,
  };
}
