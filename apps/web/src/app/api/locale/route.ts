import { NextRequest, NextResponse } from 'next/server';
import { isLocale, LOCALE_COOKIE } from '../../../i18n/messages';
import { safeNextPath } from '../../../i18n/server';

/**
 * Language switcher target: GET /api/locale?l=hi&next=/pricing
 * Sets the language cookie and returns to the same page (relative paths only).
 */
export function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get('l');
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));
  const res = NextResponse.redirect(new URL(next, req.nextUrl.origin), 303);
  if (isLocale(l)) {
    res.cookies.set(LOCALE_COOKIE, l, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', httpOnly: false });
  }
  return res;
}
