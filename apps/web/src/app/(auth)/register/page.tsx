'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { AuthAlert, PasswordInput, passwordOk } from '../../../components/auth/auth-fields';
import { GoogleSignInButton } from '../../../components/auth/google-button';

/* Self sign-up creates reader or author accounts only (the server enforces this too). */
const ROLES = [
  { value: 'author', title: 'Publish', hint: 'Write, submit and publish my work' },
  { value: 'reader', title: 'Read', hint: 'Read, review and follow authors' },
] as const;

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'reader' | 'author'>('author');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError('Please enter your full name.');
    if (!passwordOk(password)) return setError('Your password doesn’t meet all the requirements yet.');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email, password, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'We couldn’t create your account. Please try again.');
      else setSuccess(true);
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <AuthShell>
        <div className="auth-done">
          <div className="badge"><Check size={28} aria-hidden="true" /></div>
          <h1>Your account is ready</h1>
          <p className="sub">Welcome to WAIMS, {name.trim().split(' ')[0]}. Sign in with <b>{email}</b> to get started.</p>
          <Link href="/login" className="p-btn primary auth-btn">Continue to sign in <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell topRight={<>Have an account? <Link className="auth-link" href="/login">Sign in</Link></>}>
      <h1>Create your account</h1>
      <p className="sub">Free to join. Publish when you’re ready.</p>
      <GoogleSignInButton text="Sign up with Google" />
      <div className="auth-divider"><span>or register with email</span></div>
      <form onSubmit={handleSubmit} className="auth-form">
        {error && <AuthAlert>{error}</AuthAlert>}
        <fieldset className="auth-field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="lbl" style={{ marginBottom: 6 }}>I want to</legend>
          <div className="auth-roles">
            {ROLES.map((r) => (
              <label key={r.value} className="auth-role">
                <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} />
                <b>{r.title}</b><span>{r.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="auth-field">
          <label htmlFor="name">Full name</label>
          <input id="name" className="auth-input" autoComplete="name" required minLength={2} maxLength={120}
            value={name} onChange={(e) => setName(e.target.value)} placeholder="As it should appear on your work" />
        </div>
        <div className="auth-field">
          <label htmlFor="email">Email</label>
          <input id="email" className="auth-input" type="email" autoComplete="email" inputMode="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div className="auth-field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" autoComplete="new-password" required maxLength={128} showRules
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="p-btn primary auth-btn" disabled={loading}>
          {loading ? 'Creating account…' : <>Create account <ArrowRight size={16} aria-hidden="true" /></>}
        </button>
      </form>
      <div className="auth-alt">Already have an account? <Link href="/login">Sign in</Link></div>
    </AuthShell>
  );
}
