'use client';

import * as React from 'react';
import { Check, Link2, Share2 } from 'lucide-react';

/* Share the public verify link: native share sheet on phones, LinkedIn, copy link. */
export function ShareRow({ verifyPath, title }: { verifyPath: string; title: string }) {
  const [copied, setCopied] = React.useState(false);
  const url = typeof window === 'undefined' ? verifyPath : new URL(verifyPath, window.location.origin).toString();
  const text = `My work “${title}” has been accepted for publication by WAIMS.`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch { /* cancelled */ } }
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ } };
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="p-btn slim justify-center" onClick={share}><Share2 size={14} aria-hidden="true" />Share</button>
      <button type="button" className="p-btn slim justify-center" onClick={copy} aria-live="polite">{copied ? <><Check size={14} aria-hidden="true" />Copied</> : <><Link2 size={14} aria-hidden="true" />Copy link</>}</button>
    </div>
  );
}
