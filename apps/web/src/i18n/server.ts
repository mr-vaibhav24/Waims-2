import { cookies } from 'next/headers';
import { isLocale, LOCALE_COOKIE, messages, type Locale, type Messages } from './messages';

/** Current UI language from the cookie set by the language switcher (default English). */
export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : 'en';
}

export async function getMessages(): Promise<{ locale: Locale; t: Messages }> {
  const locale = await getLocale();
  return { locale, t: messages[locale] };
}

/**
 * Only same-site relative paths are allowed as a redirect target (A05: no open redirects).
 * Rejects absolute URLs, protocol-relative "//host", backslash tricks and control characters.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || typeof next !== 'string') return '/';
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(next)) return '/';
  return next.slice(0, 512);
}
