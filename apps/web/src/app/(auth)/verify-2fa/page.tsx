'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { AuthAlert } from '../../../components/auth/auth-fields';

export default function VerifyTwoFactorPage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your authenticator app.');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ totpCode: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'That code didn’t work. Codes change every 30 seconds, so try the current one.');
      else window.location.href = '/';
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <div className="auth-done" style={{ textAlign: 'left' }}>
        <div className="badge" style={{ margin: '0 0 18px' }}><ShieldCheck size={26} aria-hidden="true" /></div>
      </div>
      <h1>Two-step verification</h1>
      <p className="sub">Enter the 6-digit code from your authenticator app to finish signing in.</p>
      <form onSubmit={handleSubmit} className="auth-form">
        {error && <AuthAlert>{error}</AuthAlert>}
        <div className="auth-field">
          <label htmlFor="code">Verification code</label>
          <input id="code" className="auth-input code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" aria-invalid={error ? true : undefined} />
        </div>
        <button type="submit" className="p-btn primary auth-btn" disabled={loading || code.length !== 6}>
          {loading ? 'Verifying…' : 'Verify and sign in'}
        </button>
      </form>
      <div className="auth-alt">Wrong account? <Link href="/login">Back to sign in</Link></div>
    </AuthShell>
  );
}
