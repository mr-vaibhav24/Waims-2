'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { AuthAlert, PasswordInput } from '../../../components/auth/auth-fields';
import { GoogleSignInButton } from '../../../components/auth/google-button';

/** Only same-site relative paths are allowed as a return address. */
function safeNext(): string {
  const n = new URLSearchParams(window.location.search).get('next') ?? '';
  return /^\/(?!\/)[\w\-./?=&#%]*$/.test(n) ? n : '/';
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'Email or password is incorrect.');
      else if (data.requiresTwoFactor) window.location.href = '/verify-2fa';
      else window.location.href = safeNext();
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell topRight={<>New to WAIMS? <Link className="auth-link" href="/register">Create an account</Link></>}>
      <h1>Welcome back</h1>
      <p className="sub">Sign in to continue to your studio and library.</p>
      <GoogleSignInButton text="Sign in with Google" />
      <div className="auth-divider"><span>or with email</span></div>
      <form onSubmit={handleSubmit} className="auth-form">
        {error && <AuthAlert>{error}</AuthAlert>}
        <div className="auth-field">
          <label htmlFor="email">Email</label>
          <input id="email" className="auth-input" type="email" autoComplete="email" inputMode="email" required autoFocus
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-invalid={error ? true : undefined} />
        </div>
        <div className="auth-field">
          <div className="lbl">
            <label htmlFor="password">Password</label>
            <Link className="auth-link" href="/forgot-password">Forgot password?</Link>
          </div>
          <PasswordInput id="password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} aria-invalid={error ? true : undefined} />
        </div>
        <button type="submit" className="p-btn primary auth-btn" disabled={loading}>
          {loading ? 'Signing in…' : <>Sign in <ArrowRight size={16} aria-hidden="true" /></>}
        </button>
      </form>
      <div className="auth-alt">Don’t have an account? <Link href="/register">Create one, it’s free</Link></div>
    </AuthShell>
  );
}
