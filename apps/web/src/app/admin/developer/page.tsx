import { defaultApiKeyManager } from '@waims/db';
import { ApiKeyScopeSchema, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';
import { CreateKeyForm, RevokeButton } from './key-forms';

/* Developer portal (P7-T04 UI): API keys for the public read-only API. Lists only keys the user may manage. */
export const dynamic = 'force-dynamic';

export default async function DeveloperPage() {
  const access = await getPanelAccess();
  const user = { id: access.user.id, role: access.user.role as UserRole };
  let keys: ReturnType<typeof defaultApiKeyManager.listKeys> = [];
  try { keys = defaultApiKeyManager.listKeys(user); } catch { keys = []; }
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const TONE: Record<string, string> = { active: 'ok', revoked: 'danger', expired: '' };

  return (
    <>
      <div className="p-head"><div><h1>Developer API</h1><p className="sub">Read-only access to the public catalogue, authors, institutions and Qrate cards.</p></div></div>
      <div className="p-layout">
        <div className="main">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Create a key</h3></div>
            <CreateKeyForm scopes={ApiKeyScopeSchema.options} />
          </section>
          <section className="p-card solid !p-0 overflow-x-auto">
            <div className="p-card-title px-4 pt-4"><h3>Your keys</h3><span className="text-[12px] text-ink-2">{keys.length}</span></div>
            {keys.length === 0 ? <p className="px-4 pb-5 text-[13px] text-ink-2">No keys yet. Create one above to start calling the API.</p> : (
              <table className="p-table">
                <thead><tr><th>Name</th><th>Key</th><th>Scopes</th><th>Requests</th><th>Last used</th><th>Status</th><th /></tr></thead>
                <tbody>{keys.map((k) => (
                  <tr key={k.id}>
                    <td className="font-semibold text-ink">{k.name}<span className="block text-[11.5px] font-normal capitalize text-ink-2">{k.environment} · {k.tier}</span></td>
                    <td className="font-mono text-[12.5px]">{k.keyPrefix}…{k.lastFour}</td>
                    <td className="max-w-[200px] truncate text-[12px] text-ink-2" title={k.scopes.join(', ')}>{k.scopes.join(', ')}</td>
                    <td className="tabular-nums">{k.requestCount.toLocaleString('en-IN')}</td>
                    <td className="text-ink-2">{fmt(k.lastUsedAt)}</td>
                    <td><span className={`p-badge ${TONE[k.status] ?? ''} capitalize`}>{k.status}</span></td>
                    <td>{k.status === 'active' && <RevokeButton keyId={k.id} name={k.name} />}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="aside">
          <section className="p-card glass">
            <div className="p-card-title"><h3>Quick start</h3></div>
            <pre className="overflow-x-auto rounded-[8px] bg-[#0F0F10] p-3 font-mono text-[11.5px] leading-relaxed text-[#E4E4E7]">{`curl https://<your-domain>/api/v1/catalog \\
  -H "Authorization: Bearer <key>"`}</pre>
            <ul className="mt-2 grid gap-1 text-[12.5px] text-ink-2">
              <li>Keys are hashed; we cannot show them again.</li>
              <li>Use test keys while building, live keys in production.</li>
              <li>Rate limits depend on your tier.</li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
