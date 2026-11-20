import type { ReactNode } from 'react';
import Link from 'next/link';
import { Award, BookOpenCheck, Languages } from 'lucide-react';

/*
 * Shared layout for every account page (sign in, register, reset, 2FA).
 * Left: brand panel (desktop only, decorative). Right: the form in a glass card.
 * Claims on the brand panel are product facts only — no invented numbers.
 */
export function AuthShell({ children, topRight }: { children: ReactNode; topRight?: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-brand" aria-hidden="true">
        <Link href="/" className="p-logo" tabIndex={-1}>
          <span className="mark">W</span>
          <span className="name">WAIMS</span>
        </Link>
        <div>
          <h2>Publish your work. Keep your copyright.</h2>
          <p className="lead">Write or upload your book or article in English or Hindi, get it reviewed by our editors, and publish it with a verifiable certificate.</p>
          <ul className="auth-points">
            <li><span className="ic"><BookOpenCheck size={16} /></span><div><b>Real editorial review</b>Every manuscript is read by an editor before it is published.</div></li>
            <li><span className="ic"><Award size={16} /></span><div><b>Verifiable certificate</b>Each accepted work gets a registration number anyone can check.</div></li>
            <li><span className="ic"><Languages size={16} /></span><div><b>English and Hindi</b>Write, edit and read in either language, or both.</div></li>
          </ul>
        </div>
        <p className="auth-foot">© {new Date().getFullYear()} WAIMS · World Academic Publishing &amp; Book Launch Portal</p>
      </aside>
      <main className="auth-main" id="main-content">
        <div className="auth-top">
          <Link href="/" className="p-logo"><span className="mark">W</span><span className="name">WAIMS</span></Link>
          <div>{topRight}</div>
        </div>
        <div className="auth-center">
          <div className="auth-card p-glass">{children}</div>
        </div>
        <p className="auth-legal">
          By continuing you agree to our <Link className="auth-link" href="/policies/terms">Terms</Link> and <Link className="auth-link" href="/policies/privacy">Privacy policy</Link>.
        </p>
      </main>
    </div>
  );
}
