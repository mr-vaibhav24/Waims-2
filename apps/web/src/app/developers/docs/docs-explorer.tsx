'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { API_KEY_TIER_LIMITS, type OpenApiDocument } from '@waims/types';

interface EndpointItem {
  id: string;
  method: string;
  path: string;
  tag: string;
  summary: string;
  description: string;
  requiredScope?: string;
  requiresAuth: boolean;
  parameters: Array<{
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: Record<string, unknown>;
  }>;
  responses: Record<string, { description?: string }>;
}

type CodeLang = 'curl' | 'javascript' | 'python';

function extractEndpoints(spec: OpenApiDocument): EndpointItem[] {
  const list: EndpointItem[] = [];
  const sharedParams = spec.components?.parameters ?? {};

  for (const [pathKey, methods] of Object.entries(spec.paths)) {
    for (const [methodKey, opValue] of Object.entries(methods)) {
      const op = opValue as Record<string, unknown>;
      const tags = (op.tags as string[] | undefined) ?? ['General'];
      const rawParams = (op.parameters as Array<Record<string, unknown>> | undefined) ?? [];

      const resolvedParams = rawParams.map((p) => {
        if (typeof p.$ref === 'string') {
          const refName = p.$ref.split('/').pop() ?? '';
          const target = sharedParams[refName] as Record<string, unknown> | undefined;
          return {
            name: String(target?.name ?? refName),
            in: String(target?.in ?? 'query'),
            required: Boolean(target?.required),
            description: target?.description ? String(target.description) : undefined,
            schema: (target?.schema as Record<string, unknown> | undefined) ?? undefined
          };
        }
        return {
          name: String(p.name ?? ''),
          in: String(p.in ?? 'query'),
          required: Boolean(p.required),
          description: p.description ? String(p.description) : undefined,
          schema: (p.schema as Record<string, unknown> | undefined) ?? undefined
        };
      });

      const opSecurity = op.security as Array<Record<string, unknown>> | undefined;
      const requiresAuth = opSecurity === undefined ? true : opSecurity.length > 0;

      list.push({
        id: `${methodKey.toUpperCase()} ${pathKey}`,
        method: methodKey.toUpperCase(),
        path: pathKey,
        tag: tags[0],
        summary: String(op.summary ?? pathKey),
        description: String(op.description ?? ''),
        requiredScope: op['x-required-scope'] ? String(op['x-required-scope']) : undefined,
        requiresAuth,
        parameters: resolvedParams,
        responses: (op.responses as Record<string, { description?: string }>) ?? {}
      });
    }
  }
  return list;
}

function buildResolvedPath(pathTemplate: string, values: Record<string, string>): string {
  let resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_, paramName: string) => {
    const val = values[paramName]?.trim();
    return encodeURIComponent(val || `{${paramName}}`);
  });

  const queryParts: string[] = [];
  for (const [k, v] of Object.entries(values)) {
    if (!pathTemplate.includes(`{${k}}`) && v.trim()) {
      queryParts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v.trim())}`);
    }
  }
  if (queryParts.length > 0) {
    resolved += `?${queryParts.join('&')}`;
  }
  return resolved;
}

function generateSnippet(
  lang: CodeLang,
  endpoint: EndpointItem,
  resolvedPath: string,
  apiKey: string
): string {
  const displayKey = apiKey.trim() || 'waims_live_YOUR_API_KEY';
  const url = `https://api.waims.org${resolvedPath}`;

  if (lang === 'curl') {
    const authLine = endpoint.requiresAuth ? ` \\\n  -H "X-API-Key: ${displayKey}"` : '';
    return `curl -X ${endpoint.method} "${url}"${authLine} \\\n  -H "Accept: application/json"`;
  }

  if (lang === 'javascript') {
    const headers = endpoint.requiresAuth
      ? `    'X-API-Key': '${displayKey}',\n    'Accept': 'application/json'`
      : `    'Accept': 'application/json'`;
    return `const res = await fetch('${url}', {\n  method: '${endpoint.method}',\n  headers: {\n${headers}\n  }\n});\nconst data = await res.json();\nconsole.log(res.headers.get('X-RateLimit-Remaining'), data);`;
  }

  const pyHeaders = endpoint.requiresAuth
    ? `    "X-API-Key": "${displayKey}",\n    "Accept": "application/json"`
    : `    "Accept": "application/json"`;
  return `import requests\n\nres = requests.${endpoint.method.toLowerCase()}(\n    "${url}",\n    headers={\n${pyHeaders}\n    },\n    timeout=15,\n)\nres.raise_for_status()\nprint(res.headers.get("X-RateLimit-Remaining"), res.json())`;
}

export default function DocsExplorer({ spec }: { spec: OpenApiDocument }) {
  const endpoints = useMemo(() => extractEndpoints(spec), [spec]);
  const tags = useMemo(() => ['All', ...spec.tags.map((t) => t.name)], [spec.tags]);

  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(endpoints[3]?.id ?? endpoints[0]?.id ?? '');
  const [codeLang, setCodeLang] = useState<CodeLang>('curl');
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<boolean>(false);

  const [tryLoading, setTryLoading] = useState<boolean>(false);
  const [tryResult, setTryResult] = useState<{
    status: number;
    latencyMs: number;
    headers: Record<string, string>;
    body: string;
  } | null>(null);

  const filteredEndpoints = useMemo(
    () => (selectedTag === 'All' ? endpoints : endpoints.filter((e) => e.tag === selectedTag)),
    [endpoints, selectedTag]
  );

  const activeEndpoint =
    endpoints.find((e) => e.id === selectedId) ?? filteredEndpoints[0] ?? endpoints[0];

  const resolvedPath = activeEndpoint
    ? buildResolvedPath(activeEndpoint.path, paramValues)
    : '/api/v1/health';

  const snippet = activeEndpoint
    ? generateSnippet(codeLang, activeEndpoint, resolvedPath, apiKeyInput)
    : '';

  function selectEndpoint(id: string) {
    setSelectedId(id);
    setParamValues({});
    setTryResult(null);
  }

  async function handleCopySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in headless contexts
    }
  }

  async function handleTryIt() {
    if (!activeEndpoint) return;
    setTryLoading(true);
    setTryResult(null);
    const start = performance.now();

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (apiKeyInput.trim()) {
        headers['X-API-Key'] = apiKeyInput.trim();
      }
      const res = await fetch(resolvedPath, {
        method: activeEndpoint.method,
        headers
      });
      const latencyMs = Math.round(performance.now() - start);
      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep raw YAML / text output
      }

      const interestingHeaders: Record<string, string> = {};
      for (const h of [
        'x-ratelimit-limit',
        'x-ratelimit-remaining',
        'x-ratelimit-reset',
        'x-request-id',
        'retry-after',
        'content-type'
      ]) {
        const val = res.headers.get(h);
        if (val) interestingHeaders[h] = val;
      }

      setTryResult({
        status: res.status,
        latencyMs,
        headers: interestingHeaders,
        body: formatted
      });
    } catch (err) {
      setTryResult({
        status: 0,
        latencyMs: Math.round(performance.now() - start),
        headers: {},
        body: err instanceof Error ? err.message : 'Network request failed'
      });
    } finally {
      setTryLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 mb-1">
              <span>OPENAPI {spec.openapi}</span>
              <span>·</span>
              <span>v{spec.info.version}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">{spec.info.title}</h1>
            <p className="text-slate-400 mt-1 max-w-2xl">{spec.info.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/v1/openapi.json"
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 transition"
            >
              openapi.json
            </a>
            <a
              href="/api/v1/openapi.yaml"
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 transition"
            >
              openapi.yaml
            </a>
            <Link
              href="/developers/keys"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white transition"
            >
              Manage API Keys →
            </Link>
          </div>
        </header>

        {/* Authentication & Rate Limit Overview */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-6">
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Authentication
            </h2>
            <p className="text-sm text-slate-400 mb-3">
              Authenticate Public API v1 requests using a hashed WAIMS API key in either header.
              Query-string keys are rejected to prevent secret leakage in logs.
            </p>
            <div className="space-y-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300">
                X-API-Key: waims_live_&lt;64-hex-chars&gt;
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sky-300">
                Authorization: Bearer waims_live_&lt;64-hex-chars&gt;
              </div>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Rate Limits &amp; Tiers
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {Object.entries(API_KEY_TIER_LIMITS).map(([tier, cfg]) => (
                <div
                  key={tier}
                  className="p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <div className="font-semibold text-white capitalize">{tier}</div>
                  <div className="text-emerald-400 font-mono mt-0.5">
                    {cfg.rateLimitPerMinute}/min
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {cfg.dailyQuota.toLocaleString()}/day
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-3 font-mono">
              Headers: X-RateLimit-Limit · X-RateLimit-Remaining · X-RateLimit-Reset · Retry-After
            </p>
          </div>
        </section>

        {/* Tag Filters */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tags.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
                selectedTag === tag
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Interactive Reference Split View */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Endpoint Sidebar */}
          <aside className="lg:col-span-4 space-y-2">
            {filteredEndpoints.map((ep) => {
              const isSelected = activeEndpoint?.id === ep.id;
              const methodColor =
                ep.method === 'GET'
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  : ep.method === 'POST'
                    ? 'bg-sky-950 text-sky-300 border-sky-800'
                    : 'bg-rose-950 text-rose-300 border-rose-800';
              return (
                <button
                  key={ep.id}
                  onClick={() => selectEndpoint(ep.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    isSelected
                      ? 'bg-slate-800/90 border-emerald-500/70'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${methodColor}`}
                    >
                      {ep.method}
                    </span>
                    <span className="font-mono text-xs text-white truncate">{ep.path}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1.5 line-clamp-1">{ep.summary}</div>
                </button>
              );
            })}
          </aside>

          {/* Active Endpoint Details + Live Playground */}
          {activeEndpoint && (
            <section className="lg:col-span-8 space-y-5">
              <div className="p-6 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                    {activeEndpoint.method}
                  </span>
                  <code className="text-sm font-mono text-white">{activeEndpoint.path}</code>
                  {activeEndpoint.requiredScope && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-amber-950/70 text-amber-300 border border-amber-800">
                      scope: {activeEndpoint.requiredScope}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-semibold text-white">{activeEndpoint.summary}</h3>
                {activeEndpoint.description && (
                  <p className="text-sm text-slate-400 mt-1">{activeEndpoint.description}</p>
                )}

                {/* Parameters */}
                {activeEndpoint.parameters.length > 0 && (
                  <div className="mt-5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Parameters
                    </h4>
                    <div className="space-y-2">
                      {activeEndpoint.parameters.map((param) => (
                        <div
                          key={`${param.in}-${param.name}`}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                        >
                          <div className="sm:col-span-5">
                            <span className="font-mono text-xs text-white">{param.name}</span>
                            <span className="ml-2 text-[10px] uppercase text-slate-500">
                              {param.in}
                            </span>
                            {param.required && (
                              <span className="ml-1.5 text-[10px] text-rose-400">required</span>
                            )}
                            {param.description && (
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {param.description}
                              </p>
                            )}
                          </div>
                          <div className="sm:col-span-7">
                            <input
                              type="text"
                              value={paramValues[param.name] ?? ''}
                              onChange={(e) =>
                                setParamValues((prev) => ({
                                  ...prev,
                                  [param.name]: e.target.value
                                }))
                              }
                              placeholder={`Enter ${param.name}...`}
                              className="w-full px-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Responses */}
                <div className="mt-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Responses
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(activeEndpoint.responses).map(([code, resp]) => (
                      <div
                        key={code}
                        className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-xs"
                      >
                        <span className="font-mono font-semibold text-emerald-400">{code}</span>
                        {resp.description && (
                          <span className="text-slate-400 ml-1.5">{resp.description}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Code Examples */}
              <div className="p-6 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {(['curl', 'javascript', 'python'] as CodeLang[]).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => setCodeLang(lang)}
                        className={`px-2.5 py-1 rounded text-xs font-mono transition ${
                          codeLang === lang
                            ? 'bg-slate-800 text-emerald-300 border border-slate-700'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={handleCopySnippet}
                    className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition"
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <pre className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-200 overflow-x-auto">
                  {snippet}
                </pre>
              </div>

              {/* Live Try-It Runner */}
              <div className="p-6 rounded-xl bg-slate-900 border border-slate-800">
                <h4 className="text-sm font-semibold text-white mb-3">Try It Live</h4>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Paste your X-API-Key (waims_live_...)"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    onClick={handleTryIt}
                    disabled={tryLoading}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                  >
                    {tryLoading ? 'Sending...' : `Send ${activeEndpoint.method}`}
                  </button>
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-2">
                  Target: {resolvedPath}
                </div>

                {tryResult && (
                  <div className="mt-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          tryResult.status >= 200 && tryResult.status < 300
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-rose-950 text-rose-300'
                        }`}
                      >
                        HTTP {tryResult.status}
                      </span>
                      <span className="text-slate-400">{tryResult.latencyMs}ms</span>
                      {Object.entries(tryResult.headers).map(([k, v]) => (
                        <span key={k} className="text-slate-400">
                          {k}: <span className="text-slate-200">{v}</span>
                        </span>
                      ))}
                    </div>
                    <pre className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-96">
                      {tryResult.body}
                    </pre>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
