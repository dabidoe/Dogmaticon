import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AdminOverview, UsageBucket } from '../lib/types';
import { fetchAdminOverview } from '../lib/api';

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString();
}

function fmtDollars(cents: number): string {
  const dollars = Number(cents || 0) / 100;
  if (dollars > 0 && dollars < 0.01) return `$${dollars.toFixed(4)}`;
  return `$${dollars.toFixed(2)}`;
}

function BucketCard({ label, bucket }: { label: string; bucket: UsageBucket }) {
  return (
    <div className="rounded-none border border-[#e4e4e7] bg-white p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">
        {fmtNum(bucket.totalTokens)}
        <span className="ml-1 text-xs font-normal text-[#71717a]">tok</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#3f3f46]">
        <span>{fmtDollars(bucket.estimatedCents)} est.</span>
        <span>{fmtNum(bucket.requests)} reqs</span>
        {bucket.errors > 0 && <span className="text-rose-700">{bucket.errors} err</span>}
      </div>
      <div className="mt-1.5 font-mono text-[10px] text-[#71717a]">
        signed-in {bucket.signedInRequests} · anon {bucket.anonymousRequests} · byok {bucket.byokRequests}
      </div>
    </div>
  );
}

export function AdminView({
  adminSecret,
  onSaveAdminSecret,
  onBackToChat,
}: {
  adminSecret: string;
  onSaveAdminSecret: (secret: string) => void;
  onBackToChat: () => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [secretDraft, setSecretDraft] = useState(adminSecret);

  const load = async (secret = adminSecret) => {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminOverview(secret);
      setData(overview);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Admin access required.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(adminSecret);
  }, [adminSecret]);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e4e7] pb-4">
        <div>
          <button
            type="button"
            onClick={onBackToChat}
            className="mb-2 inline-flex items-center gap-1 text-xs text-[#71717a] hover:text-[#0a0a0a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Chat
          </button>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0a0a0a]" />
            <h1 className="font-editorial text-2xl text-[#0a0a0a]">Admin &amp; Token Telemetry</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(adminSecret)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-none border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs text-[#3f3f46] hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading && !data && (
        <div className="flex items-center gap-2 py-12 text-xs text-[#71717a]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading telemetry…
        </div>
      )}

      {error && !data && (
        <div className="max-w-md rounded-none border border-[#e4e4e7] bg-white p-5 text-xs">
          <div className="font-semibold text-[#0a0a0a]">Admin access required</div>
          <p className="mt-1 text-[#3f3f46]">
            Sign in with an email listed in <code className="font-mono">ADMIN_EMAILS</code>, or enter
            your dev <code className="font-mono">ADMIN_SECRET</code> below.
          </p>
          <p className="mt-2 text-rose-700">{error}</p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onSaveAdminSecret(secretDraft.trim());
            }}
          >
            <input
              type="password"
              value={secretDraft}
              onChange={(e) => setSecretDraft(e.target.value)}
              placeholder="Optional ADMIN_SECRET"
              className="flex-1 rounded-none border border-[#d4d4d8] px-2.5 py-1.5 font-mono text-xs focus:border-[#0a0a0a] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-none bg-[#0a0a0a] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#44403c]"
            >
              Unlock
            </button>
          </form>
        </div>
      )}

      {data && (
        <div className="space-y-8">
          {/* Period KPI grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <BucketCard label="Last 24 hours" bucket={data.totals.today} />
            <BucketCard label="Last 7 days" bucket={data.totals.last7d} />
            <BucketCard label="Last 30 days" bucket={data.totals.last30d} />
            <BucketCard label="All time" bucket={data.totals.allTime} />
          </div>

          {/* Quota Policy + Auth status */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-none border border-[#e4e4e7] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Anonymous Free Tier
              </div>
              <div className="mt-1 font-mono text-lg text-[#0a0a0a]">
                {data.quotas?.anonFreeLimit ?? 3} free runs
              </div>
              <div className="mt-1 text-[#71717a]">Prompts Firebase Google sign-in after limit</div>
            </div>
            <div className="rounded-none border border-[#e4e4e7] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Signed-In Daily Quota
              </div>
              <div className="mt-1 font-mono text-lg text-[#0a0a0a]">
                {data.quotas?.userDailyLimit ?? 10} runs / day
              </div>
              <div className="mt-1 text-[#71717a]">BYOK users bypass quotas ($0 hosted spend)</div>
            </div>
            <div className="rounded-none border border-[#e4e4e7] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Signed-in Users
              </div>
              <div className="mt-1 font-mono text-lg text-[#0a0a0a]">{fmtNum(data.userCount)}</div>
              <div className="mt-1 text-[#71717a]">
                Firebase Auth: {data.authEnabled ? 'Enabled' : 'Not configured yet'}
              </div>
            </div>
          </div>

          {/* Model breakdown */}
          {data.models.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#71717a]">
                Usage by Model
              </h2>
              <div className="overflow-x-auto rounded-none border border-[#e4e4e7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#e4e4e7] bg-[#f4f4f5] text-[11px] text-[#71717a]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Model</th>
                      <th className="px-3 py-2 font-medium">Requests</th>
                      <th className="px-3 py-2 font-medium">Input / Output</th>
                      <th className="px-3 py-2 font-medium">Total Tokens</th>
                      <th className="px-3 py-2 font-medium">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e4e7]">
                    {data.models.map((m) => (
                      <tr key={m.model}>
                        <td className="px-3 py-2 font-mono text-[#0a0a0a]">{m.model}</td>
                        <td className="px-3 py-2 font-mono">{fmtNum(m.requests)}</td>
                        <td className="px-3 py-2 font-mono">
                          {fmtNum(m.promptTokens || 0)} / {fmtNum(m.completionTokens || 0)}
                        </td>
                        <td className="px-3 py-2 font-mono">{fmtNum(m.totalTokens)}</td>
                        <td className="px-3 py-2 font-mono">{fmtDollars(m.estimatedCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Users table */}
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#71717a]">
              Users ({data.users.length})
            </h2>
            <div className="overflow-x-auto rounded-none border border-[#e4e4e7] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4e4e7] bg-[#f4f4f5] text-[11px] text-[#71717a]">
                  <tr>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Role</th>
                    <th className="px-3 py-2 font-medium">Runs</th>
                    <th className="px-3 py-2 font-medium">Tokens (in / out)</th>
                    <th className="px-3 py-2 font-medium">Est. Cost</th>
                    <th className="px-3 py-2 font-medium">Last Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e7]">
                  {data.users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-[#71717a]">
                        No signed-in users recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.users.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-[#0a0a0a]">{u.email || u.uid}</div>
                          {u.display_name && <div className="text-[11px] text-[#71717a]">{u.display_name}</div>}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">{u.role}</td>
                        <td className="px-3 py-2 font-mono">{fmtNum(u.run_count)}</td>
                        <td className="px-3 py-2 font-mono">
                          {fmtNum(u.prompt_tokens)} / {fmtNum(u.completion_tokens)}
                        </td>
                        <td className="px-3 py-2 font-mono">{fmtDollars(u.estimated_cents)}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#71717a]">
                          {u.last_seen_at?.slice(0, 19).replace('T', ' ')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Events */}
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#71717a]">
              Recent Requests ({data.recentEvents.length})
            </h2>
            <div className="overflow-x-auto rounded-none border border-[#e4e4e7] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4e4e7] bg-[#f4f4f5] text-[11px] text-[#71717a]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">Caller</th>
                    <th className="px-3 py-2 font-medium">Endpoint</th>
                    <th className="px-3 py-2 font-medium">Model</th>
                    <th className="px-3 py-2 font-medium">Tokens</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e7]">
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-[#71717a]">
                        No requests recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#71717a]">
                          {ev.created_at?.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-3 py-2">
                          {ev.email || (ev.uid ? ev.uid.slice(0, 8) : 'anonymous')}
                          {ev.is_byok ? <span className="ml-1 rounded bg-emerald-50 px-1 font-mono text-[10px] text-emerald-800">BYOK</span> : null}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">{ev.endpoint}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">{ev.model || '—'}</td>
                        <td className="px-3 py-2 font-mono">{fmtNum(ev.total_tokens)}</td>
                        <td className="px-3 py-2 font-mono">
                          <span className={ev.status >= 400 ? 'text-rose-700' : 'text-emerald-800'}>
                            {ev.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
