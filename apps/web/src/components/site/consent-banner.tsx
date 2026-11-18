'use client';

import * as React from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';

/*
 * P1-T17 cookie consent (DPDP: optional analytics is opt-in). Stores the choice in a first-party
 * cookie `waims_consent` = v1.a1 (analytics on) / v1.a0 (essential only) for 12 months, read by the
 * analytics API on the server. "Cookie settings" in the footer reopens the banner.
 */
const COOKIE = 'waims_consent';
export const OPEN_CONSENT_EVENT = 'waims:open-consent';

function readChoice(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)waims_consent=([^;]+)/);
  return m ? m[1]! : null;
}
function writeChoice(analytics: boolean) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE}=v1.a${analytics ? 1 : 0}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`;
}

export function ConsentBanner({ t }: { t: { title: string; text: string; accept: string; reject: string; policy: string } }) {
  const [open, setOpen] = React.useState(false);
  const firstButton = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!readChoice()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);
  React.useEffect(() => { if (open) firstButton.current?.focus({ preventScroll: true }); }, [open]);

  if (!open) return null;
  const choose = (analytics: boolean) => { writeChoice(analytics); setOpen(false); };

  return (
    <div role="dialog" aria-modal="false" aria-labelledby="consent-title" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
      <div className="p-glass flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-accent-soft text-accent"><Cookie size={18} strokeWidth={1.75} aria-hidden="true" /></span>
          <div>
            <h2 id="consent-title" className="text-[14px] font-semibold text-ink">{t.title}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{t.text} <Link href="/policies/privacy" className="p-link">{t.policy}</Link></p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {/* Equal prominence for both choices (no dark pattern) */}
          <button ref={firstButton} type="button" className="p-btn" onClick={() => choose(false)}>{t.reject}</button>
          <button type="button" className="p-btn primary" onClick={() => choose(true)}>{t.accept}</button>
        </div>
      </div>
    </div>
  );
}

/** Footer button that reopens the banner. */
export function CookieSettingsButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))} className="text-[13px] text-[#A1A1AA] hover:text-white">
      {label}
    </button>
  );
}
