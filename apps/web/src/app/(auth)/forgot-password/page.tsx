import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { AuthAlert } from '../../../components/auth/auth-fields';

/*
 * Self-service reset by email is not built yet (there is no reset API). Be honest instead of
 * pretending an email was sent. Replace with the real form when the reset API lands.
 */
export const metadata = { title: 'Reset your password · WAIMS' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <h1>Reset your password</h1>
      <p className="sub">Forgotten your password? Our team can help you get back into your account.</p>
      <div className="auth-form">
        <AuthAlert tone="info">Reset links by email are coming soon. For now, contact us from the email address you signed up with and we’ll confirm it’s you.</AuthAlert>
        <Link href="/contact" className="p-btn primary auth-btn">Contact the WAIMS team</Link>
      </div>
      <div className="auth-alt">
        <Link href="/login"><ArrowLeft size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px' }} /> Back to sign in</Link>
      </div>
    </AuthShell>
  );
}
