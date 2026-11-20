import { z } from 'zod';
import { sanitizeHtml } from './security/sanitizer';

// 3 permitted editor ink colors: black, blue, red
export const ALLOWED_INK_COLORS = ['#1C1C1C', '#1E3A8A', '#9F1239'] as const;
export type AllowedInkColor = (typeof ALLOWED_INK_COLORS)[number];

// Permitted handwriting image: inline PNG only, max 400KB
export const INLINE_PNG_REGEX = /^data:image\/png;base64,[A-Za-z0-9+/]{16,400000}={0,2}$/;

// ==========================================
// Tiptap Server-Side Schema Definitions
// ==========================================

export const TiptapMarkSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bold') }),
  z.object({ type: z.literal('italic') }),
  z.object({ type: z.literal('strike') }),
  z.object({ type: z.literal('underline') }),
  z.object({ type: z.literal('code') }),
  z.object({
    type: z.literal('link'),
    attrs: z.object({
      href: z.string().regex(/^(https?:\/\/|mailto:|\/(?!\/)|#)/i, 'Invalid link URL'),
      target: z.string().optional(),
      rel: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('textStyle'),
    attrs: z.object({
      color: z
        .string()
        .transform((c) => c.toUpperCase())
        .refine(
          (c) => (ALLOWED_INK_COLORS as readonly string[]).includes(c),
          'Color must be one of the 3 ink colours: #1C1C1C (black), #1E3A8A (blue), #9F1239 (red)'
        ),
    }),
  }),
]);
export type TiptapMark = z.infer<typeof TiptapMarkSchema>;

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
};

export const TiptapNodeSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z.object({
    type: z.enum([
      'doc',
      'paragraph',
      'heading',
      'blockquote',
      'bulletList',
      'orderedList',
      'listItem',
      'codeBlock',
      'horizontalRule',
      'image',
      'text',
    ]),
    attrs: z.record(z.unknown()).optional(),
    content: z.array(TiptapNodeSchema).optional(),
    marks: z.array(TiptapMarkSchema).optional(),
    text: z.string().optional(),
  })
);

export const TiptapDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(TiptapNodeSchema).default([]),
});
export type TiptapDoc = z.infer<typeof TiptapDocSchema>;

/**
 * Validates a Tiptap document tree against server-side constraints.
 * Enforces:
 * 1. Allowed node types only.
 * 2. Headings must have level 1-6.
 * 3. Images must be inline PNG only (data:image/png;base64,...), no SVG/external URLs.
 * 4. textStyle colors restricted to 3 ink colors (#1C1C1C, #1E3A8A, #9F1239).
 */
export function validateTiptapDoc(doc: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const parsed = TiptapDocSchema.safeParse(doc);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  function validateNode(node: TiptapNode, path: string): void {
    if (node.type === 'heading') {
      const level = node.attrs?.level;
      if (typeof level !== 'number' || level < 1 || level > 6) {
        errors.push(`${path}: Heading level must be an integer between 1 and 6`);
      }
    }

    if (node.type === 'image') {
      const src = node.attrs?.src;
      if (typeof src !== 'string' || !INLINE_PNG_REGEX.test(src)) {
        errors.push(
          `${path}: Image src must be an inline base64 PNG (< 400 KB). External URLs and SVGs are prohibited.`
        );
      }
    }

    if (node.marks) {
      for (let i = 0; i < node.marks.length; i++) {
        const mark = node.marks[i];
        if (mark.type === 'textStyle') {
          const color = (mark.attrs?.color || '').toUpperCase();
          if (!(ALLOWED_INK_COLORS as readonly string[]).includes(color)) {
            errors.push(`${path}.marks[${i}]: Invalid text color '${color}'. Must be black, blue, or red ink.`);
          }
        }
      }
    }

    if (node.content) {
      node.content.forEach((child, idx) => validateNode(child, `${path}.content[${idx}]`));
    }
  }

  parsed.data.content.forEach((child, idx) => validateNode(child, `doc.content[${idx}]`));

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Paste sanitization for rich text editor input.
 * Strips disallowed tags, disallows scripts/styles, normalizes Unicode,
 * and preserves Hindi matras, conjuncts, ZWJ (\u200D), and ZWNJ (\u200C).
 */
export function sanitizeEditorPasteHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  // Normalize Unicode to Canonical Decomposition followed by Canonical Composition (NFC)
  // while preserving explicit joiners (ZWJ \u200D and ZWNJ \u200C)
  const normalized = rawHtml.normalize('NFC');
  return sanitizeHtml(normalized);
}
