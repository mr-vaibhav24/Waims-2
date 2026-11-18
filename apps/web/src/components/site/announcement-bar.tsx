'use client';

import * as React from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';

const KEY = 'waims_announce_dismissed';
// Dismissal is remembered per message, so a new announcement shows again
const sig = (t: string) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); };

/** Dark navy announcement bar (dismissible per message; remembered in this browser only). */
export function AnnouncementBar({ text, cta, href, dismissLabel }: { text: string; cta: string; href: string; dismissLabel: string }) {
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => {
    try { if (localStorage.getItem(KEY) === sig(text)) setHidden(true); } catch { /* storage blocked: keep showing */ }
  }, [text]);
  if (hidden) return null;
  return (
    <div className="relative text-white" style={{ background: 'var(--grad-announce)' }}>
      <div className="mx-auto flex min-h-9 max-w-6xl items-center justify-center gap-3 px-10 py-1.5 text-center text-[12.5px] font-[450]">
        <span>{text}</span>
        {cta && <Link href={href} className="whitespace-nowrap font-[600] underline decoration-white/40 underline-offset-2 hover:decoration-white">{cta}</Link>}
      </div>
      <button
        type="button"
        aria-label={dismissLabel}
        onClick={() => { setHidden(true); try { localStorage.setItem(KEY, sig(text)); } catch { /* ignore */ } }}
        className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-[8px] text-white/70 hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
