'use client';

import { useId, useState, type InputHTMLAttributes } from 'react';
import { AlertCircle, Check, Eye, EyeOff } from 'lucide-react';

/* Same rules as PasswordSchema in @waims/types (server re-checks). */
export const PASSWORD_RULES: Array<{ label: string; test: (s: string) => boolean }> = [
  { label: '8+ characters', test: (s) => s.length >= 8 },
  { label: 'One uppercase letter', test: (s) => /[A-Z]/.test(s) },
  { label: 'One lowercase letter', test: (s) => /[a-z]/.test(s) },
  { label: 'One number', test: (s) => /[0-9]/.test(s) },
];
export const passwordOk = (s: string) => s.length <= 128 && PASSWORD_RULES.every((r) => r.test(s));

export function PasswordInput({ showRules, value, ...rest }: InputHTMLAttributes<HTMLInputElement> & { value: string; showRules?: boolean }) {
  const [shown, setShown] = useState(false);
  const rulesId = useId();
  return (
    <>
      <div className="auth-pw">
        <input {...rest} value={value} type={shown ? 'text' : 'password'} className="auth-input" aria-describedby={showRules ? rulesId : undefined} />
        <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}>
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {showRules && (
        <ul className="auth-rules" id={rulesId} aria-label="Password requirements">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.label} className={ok ? 'ok' : ''}>
                <Check size={13} aria-hidden="true" style={{ opacity: ok ? 1 : 0.35 }} />
                {r.label}<span className="sr-only">{ok ? ' (met)' : ' (not met)'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function AuthAlert({ children, tone = 'error' }: { children: React.ReactNode; tone?: 'error' | 'info' }) {
  return (
    <div className={`auth-alert${tone === 'info' ? ' info' : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
      <AlertCircle size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
      <div>{children}</div>
    </div>
  );
}
