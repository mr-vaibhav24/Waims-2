'use client';

import { useState, FormEvent } from 'react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-900 text-white">
        <div className="w-full max-w-md p-8 bg-slate-800 rounded-xl shadow-xl border border-slate-700 text-center">
          <h1 className="text-2xl font-bold mb-2">Check Your Email</h1>
          <p className="text-slate-400 text-sm mb-6">
            If an account exists for <span className="text-white font-medium">{email}</span>, we have sent instructions to reset your password.
          </p>
          <a
            href="/login"
            className="inline-block py-2.5 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition"
          >
            Back to Sign In
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-900 text-white">
      <div className="w-full max-w-md p-8 bg-slate-800 rounded-xl shadow-xl border border-slate-700">
        <h1 className="text-2xl font-bold mb-2">Reset Password</h1>
        <p className="text-sm text-slate-400 mb-6">
          Enter your registered email address to receive password reset instructions.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="author@university.edu"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition"
          >
            Send Reset Instructions
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-700 text-center text-sm text-slate-400">
          <a href="/login" className="text-emerald-400 hover:underline">
            Back to Sign In
          </a>
        </div>
      </div>
    </main>
  );
}
