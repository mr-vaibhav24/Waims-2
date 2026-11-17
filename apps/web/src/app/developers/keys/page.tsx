'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ALL_API_KEY_SCOPES,
  API_KEY_TIER_LIMITS,
  type ApiKeyEnvironment,
  type ApiKeyScope,
  type ApiKeySummary,
  type ApiKeyTier
} from '@waims/types';

export default function DeveloperApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Form state
  const [name, setName] = useState<string>('');
  const [environment, setEnvironment] = useState<ApiKeyEnvironment>('live');
  const [tier, setTier] = useState<ApiKeyTier>('free');
  const [scopes, setScopes] = useState<ApiKeyScope[]>([
    'catalog:read',
    'authors:read',
    'institutions:read',
    'qrate:read',
    'search:read'
  ]);
  const [expiresInDays, setExpiresInDays] = useState<string>('90');
  const [creating, setCreating] = useState<boolean>(false);

  // One-time revealed secret
  const [revealedSecret, setRevealedSecret] = useState<{
    keyName: string;
    plaintextKey: string;
    warning: string;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState<boolean>(false);

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/developer/keys', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || 'Sign in with an eligible role to manage API keys.');
        setKeys([]);
      } else {
        setKeys(data.data || []);
      }
    } catch {
      setError('Unable to reach API key management service.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchKeys();
  }, [fetchKeys]);

  function toggleScope(scope: ApiKeyScope) {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setRevealedSecret(null);

    if (scopes.length === 0) {
      setError('Select at least one API scope.');
      return;
    }

    setCreating(true);
    try {
      const parsedExpiry = expiresInDays.trim() ? Number(expiresInDays) : null;
      const res = await fetch('/api/developer/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          environment,
          tier,
          scopes,
          expiresInDays: parsedExpiry
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || 'Failed to create API key.');
      } else {
        setRevealedSecret({
          keyName: data.apiKey.name,
          plaintextKey: data.plaintextKey,
          warning: data.warning
        });
        setName('');
        setStatusMessage(`Created API key "${data.apiKey.name}".`);
        await fetchKeys();
      }
    } catch {
      setError('Network error while creating API key.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRotateKey(keyId: string) {
    setError('');
    setStatusMessage('');
    try {
      const res = await fetch(`/api/developer/keys/${keyId}/rotate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || 'Failed to rotate API key.');
      } else {
        setRevealedSecret({
          keyName: data.apiKey.name,
          plaintextKey: data.plaintextKey,
          warning: data.warning
        });
        setStatusMessage(`Rotated API key "${data.apiKey.name}". Old key revoked immediately.`);
        await fetchKeys();
      }
    } catch {
      setError('Network error while rotating API key.');
    }
  }

  async function handleRevokeKey(keyId: string) {
    setError('');
    setStatusMessage('');
    try {
      const res = await fetch(`/api/developer/keys/${keyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Revoked from Developer Console' })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || 'Failed to revoke API key.');
      } else {
        setStatusMessage(`Revoked API key "${data.data.name}".`);
        await fetchKeys();
      }
    } catch {
      setError('Network error while revoking API key.');
    }
  }

  async function handleCopySecret() {
    if (!revealedSecret) return;
    try {
      await navigator.clipboard.writeText(revealedSecret.plaintextKey);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">API Key Management</h1>
            <p className="text-slate-400 mt-1">
              Provision, rotate, and revoke hashed keys for the WAIMS 2.0 Public REST API
            </p>
          </div>
          <Link
            href="/developers/docs"
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            ← View OpenAPI Docs
          </Link>
        </header>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-sm"
          >
            {error}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-800 text-emerald-200 text-sm"
          >
            {statusMessage}
          </div>
        )}

        {revealedSecret && (
          <div className="p-5 rounded-xl bg-amber-950/60 border border-amber-700 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-amber-200">
                New Secret Key — {revealedSecret.keyName}
              </h2>
              <button
                onClick={() => setRevealedSecret(null)}
                className="text-xs text-amber-300 hover:text-white"
              >
                Dismiss
              </button>
            </div>
            <p className="text-xs text-amber-200/90">{revealedSecret.warning}</p>
            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <code className="flex-1 p-3 rounded-lg bg-slate-950 border border-amber-800 font-mono text-xs text-emerald-300 break-all">
                {revealedSecret.plaintextKey}
              </code>
              <button
                onClick={handleCopySecret}
                className="px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white transition"
              >
                {copiedSecret ? 'Copied!' : 'Copy Secret'}
              </button>
            </div>
          </div>
        )}

        {/* Create New API Key Form */}
        <form
          onSubmit={handleCreateKey}
          className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4"
        >
          <h2 className="text-base font-semibold text-white">Create API Key</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Key Name</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., University Library Catalog Sync"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Environment</label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as ApiKeyEnvironment)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              >
                <option value="live">live (waims_live_)</option>
                <option value="test">test (waims_test_)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Rate Limit Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as ApiKeyTier)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              >
                {Object.entries(API_KEY_TIER_LIMITS).map(([t, cfg]) => (
                  <option key={t} value={t}>
                    {cfg.label} ({cfg.rateLimitPerMinute}/min)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="md:col-span-3">
              <span className="block text-xs text-slate-400 mb-2">Allowed Scopes</span>
              <div className="flex flex-wrap gap-2">
                {ALL_API_KEY_SCOPES.map((scope) => {
                  const checked = scopes.includes(scope);
                  return (
                    <label
                      key={scope}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition ${
                        checked
                          ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScope(scope)}
                        className="accent-emerald-500"
                      />
                      {scope}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Expires in (days, optional)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                placeholder="Never"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold text-white transition"
            >
              {creating ? 'Generating...' : 'Generate Hashed API Key'}
            </button>
          </div>
        </form>

        {/* Active & Revoked Keys Table */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Your API Keys</h2>
            <span className="text-xs text-slate-400">{keys.length} total</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-400">Loading keys...</div>
          ) : keys.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No API keys yet. Create one above to start calling <code>/api/v1/catalog</code>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400 bg-slate-900/50">
                    <th className="p-4">Name &amp; Masked Key</th>
                    <th className="p-4">Scopes</th>
                    <th className="p-4">Tier / Rate Limit</th>
                    <th className="p-4">Requests</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {keys.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-800/40 transition">
                      <td className="p-4">
                        <div className="font-medium text-white">{k.name}</div>
                        <div className="font-mono text-xs text-slate-400 mt-0.5">
                          {k.keyPrefix}...{k.lastFour}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1">
                          {k.scopes.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="capitalize text-slate-200">{k.tier}</div>
                        <div className="font-mono text-xs text-emerald-400">
                          {k.rateLimitPerMinute}/min
                        </div>
                      </td>
                      <td className="p-4 font-mono text-slate-300">{k.requestCount}</td>
                      <td className="p-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono border ${
                            k.status === 'active'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : k.status === 'revoked'
                                ? 'bg-rose-950 text-rose-300 border-rose-800'
                                : 'bg-amber-950 text-amber-300 border-amber-800'
                          }`}
                        >
                          {k.status}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-2">
                        {k.status === 'active' && (
                          <>
                            <button
                              onClick={() => handleRotateKey(k.id)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition"
                            >
                              Rotate
                            </button>
                            <button
                              onClick={() => handleRevokeKey(k.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-xs text-rose-100 transition"
                            >
                              Revoke
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
