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
    // Compact corner card (owner request): bottom-right, never over the main content area on desktop
    <div role="dialog" aria-modal="false" aria-labelledby="consent-title"
      className="fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-[340px] rounded-[14px] border border-white/10 p-4 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,.6)] backdrop-blur-xl"
      style={{ background: 'linear-gradient(160deg,rgba(15,15,16,.94),rgba(11,26,69,.92))' }}>
      <div className="flex items-start gap-2.5">
        <Cookie size={16} strokeWidth={1.75} className="mt-0.5 flex-none text-[#93B4FD]" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="consent-title" className="text-[13px] font-semibold">{t.title}</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-white/70">{t.text} <Link href="/policies/privacy" className="text-[#93B4FD] underline-offset-2 hover:underline">{t.policy}</Link></p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        {/* Equal prominence for both choices (no dark pattern) */}
        <button ref={firstButton} type="button" onClick={() => choose(false)}
          className="h-7 rounded-[8px] px-3 text-[12px] font-[550] text-white ring-1 ring-inset ring-white/20 hover:bg-white/10">{t.reject}</button>
        <button type="button" onClick={() => choose(true)}
          className="h-7 rounded-[8px] bg-white px-3 text-[12px] font-[550] text-[#1A1A1A] hover:bg-[#F1F1F2]">{t.accept}</button>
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
