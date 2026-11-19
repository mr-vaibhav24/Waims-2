/**
 * Allow-list HTML sanitizer (QC rewrite, P0-T14).
 *
 * The first version removed "bad" patterns with regexes, which is bypassable
 * (unquoted `href=javascript:`, entity-encoded schemes, unknown tags such as
 * <svg onload>). This version works the other way round: every tag that is not
 * on the allow-list is dropped, all attributes are dropped except a checked
 * `href` on <a>, and all text is escaped.
 *
 * Use it for small rich-text fields (bios, comments). Book content from the
 * editor is stored as TipTap JSON and rendered from that, not from raw HTML.
 */
const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'sub', 'sup', 'span',
  'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a'
]);
const VOID_TAGS = new Set(['br', 'hr']);
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|applet|noscript|template|textarea|title|xmp|svg|math)\b[\s\S]*?<\/\1\s*>/gi;
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^<>]*)>/g;
const SAFE_ID = /^[A-Za-z][A-Za-z0-9]*[-_][A-Za-z0-9_-]{0,60}$/;
const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;
// Editor ink colours (black, blue, red) are the ONLY style kept, and only on <span>.
// Matched exactly and re-written from this table, so no other CSS can pass through.
const INK_COLORS: Record<string, string> = {
  '#1c1c1c': '#1C1C1C', 'rgb(28,28,28)': '#1C1C1C',
  '#1e3a8a': '#1E3A8A', 'rgb(30,58,138)': '#1E3A8A',
  '#9f1239': '#9F1239', 'rgb(159,18,57)': '#9F1239',
};
function safeInk(attrs: string): string | null {
  const m = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
  if (!m) return null;
  const css = (m[1] ?? m[2] ?? '').replace(/\s+/g, '').replace(/;$/, '').toLowerCase();
  const c = /^color:(#[0-9a-f]{6}|rgb\(\d{1,3},\d{1,3},\d{1,3}\))$/.exec(css);
  return c ? INK_COLORS[c[1]!] ?? null : null;
}

// Handwriting kept as ink (pen strip "Keep my handwriting"): ONLY an inline PNG, size-capped.
// No SVG (it can carry script), no remote URLs (tracking), no other attributes.
const INK_PNG = /^data:image\/png;base64,[A-Za-z0-9+/]{16,400000}={0,2}$/;
function safeInkImage(attrs: string): string | null {
  const m = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
  const src = m ? (m[1] ?? m[2] ?? '') : '';
  return INK_PNG.test(src) ? src : null;
}

function escapeText(text: string): string {
  return text
    .replace(/&(?!(#\d{1,7}|#x[0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeHref(attrs: string): string | null {
  const m = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(attrs);
  if (!m) return null;
  // Remove whitespace and control characters browsers ignore inside schemes.
  // eslint-disable-next-line no-control-regex
  const url = (m[1] ?? m[2] ?? m[3] ?? '').replace(/[\u0000- \u007f-\u009f]/g, '');
  return SAFE_URL.test(url) ? escapeHtml(url) : null;
}

export function sanitizeHtml(input: string): string {
  if (!input) return '';
  const src = input.replace(/<!--[\s\S]*?-->/g, '').replace(DROP_WITH_CONTENT, '');
  let out = '';
  let last = 0;
  for (const m of src.matchAll(TAG)) {
    out += escapeText(src.slice(last, m.index));
    last = (m.index ?? 0) + m[0].length;
    const closing = m[1] === '/';
    const tag = (m[2] ?? '').toLowerCase();
    if (tag === 'img') {
      const ink = closing ? null : safeInkImage(m[3] ?? '');
      if (ink) out += `<img src="${ink}" alt="Handwriting" class="hand-ink">`;
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (closing) {
      if (!VOID_TAGS.has(tag)) out += `</${tag}>`;
    } else if (tag === 'span' && safeInk(m[3] ?? '')) {
      out += `<span style="color: ${safeInk(m[3] ?? '')}">`;
    } else if (tag === 'a') {
      const href = safeHref(m[3] ?? '');
      out += href ? `<a href="${href}" rel="nofollow noopener noreferrer">` : '<a>';
    } else {
      // Keep a safe `id` for deep links (e.g. "sec-intro"). It must contain - or _ so it
      // cannot shadow ordinary global names (DOM clobbering).
      const idMatch = /(?:^|\s)id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(m[3] ?? '');
      const id = idMatch ? (idMatch[1] ?? idMatch[2] ?? idMatch[3] ?? '') : '';
      out += SAFE_ID.test(id) && !VOID_TAGS.has(tag) ? `<${tag} id="${id}">` : `<${tag}>`;
    }
  }
  out += escapeText(src.slice(last));
  return out.trim();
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
