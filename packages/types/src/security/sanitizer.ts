/**
 * Lightweight deterministic HTML sanitizer that strips script tags,
 * dangerous URI schemes (javascript:, data:text/html), and inline event handlers (onload, onerror).
 */
export function sanitizeHtml(input: string): string {
  if (!input) return '';

  return input
    // Remove script tags and contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove iframe, embed, object tags
    .replace(/<(iframe|embed|object|applet)\b[^<]*(?:(?!<\/\1>)<[^<]*)*<\/\1>/gi, '')
    // Remove standalone self-closing or unclosed tags of dangerous elements
    .replace(/<\/?(script|iframe|embed|object|applet)[^>]*>/gi, '')
    // Strip inline event attributes (onclick, onerror, onload, onmouseover, etc.)
    .replace(/\s*on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\s*on\w+\s*=\s*[^>\s]+/gi, '')
    // Strip dangerous protocol URLs
    .replace(/(href|src)\s*=\s*(['"])\s*(javascript|vbscript|data):.*?\2/gi, '$1="#"')
    .trim();
}

/**
 * Encodes special characters to prevent HTML injection in raw strings
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
