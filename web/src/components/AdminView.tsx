import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AdminOverview, UsageBucket } from '../lib/types';
import { fetchAdminOverview } from '../lib/api';

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString();
}

function fmtDollars(cents: number): string {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function BucketCard({ label, bucket }: { label: string; bucket: UsageBucket }) {
  return (
    <div className="rounded-sm border border-[#e7e2d8] bg-white p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-[#1c1917]">
        {fmtNum(bucket.totalTokens)}
        <span className="ml-1 text-xs font-normal text-[#78716c]">tok</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#57534e]">
        <span>{fmtDollars(bucket.estimatedCents)} est.</span>
        <span>{fmtNum(bucket.requests)} reqs</span>
        {bucket.errors > 0 && <span className="text-rose-700">{bucket.errors} err</span>}
      </div>
      <div className="mt-1.5 font-mono text-[10px] text-[#78716c]">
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#efeae0] pb-4">
        <div>
          <button
            type="button"
            onClick={onBackToChat}
            className="mb-2 inline-flex items-center gap-1 text-xs text-[#78716c] hover:text-[#1c1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Chat
          </button>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#1c1917]" />
            <h1 className="font-editorial text-2xl text-[#1c1917]">Admin &amp; Token Telemetry</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(adminSecret)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#e7e2d8] bg-white px-3 py-1.5 text-xs text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading && !data && (
        <div className="flex items-center gap-2 py-12 text-xs text-[#78716c]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading telemetry…
        </div>
      )}

      {error && !data && (
        <div className="max-w-md rounded-sm border border-[#e7e2d8] bg-white p-5 text-xs">
          <div className="font-semibold text-[#1c1917]">Admin access required</div>
          <p className="mt-1 text-[#57534e]">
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
              className="flex-1 rounded-sm border border-[#d6d0c4] px-2.5 py-1.5 font-mono text-xs focus:border-[#1c1917] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-sm bg-[#1c1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#44403c]"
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

          {/* Global Budget Cap + Auth status */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
                Hosted Daily Cap
              </div>
              <div className="mt-1 font-mono text-lg text-[#1c1917]">
                {fmtDollars(data.budget.dailySpentCents)} / {fmtDollars(data.budget.dailyBudgetCents)}
              </div>
              <div className="mt-1 text-[#78716c]">{data.budget.dailyRequests} hosted requests today</div>
            </div>
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
                Hosted Monthly Cap
              </div>
              <div className="mt-1 font-mono text-lg text-[#1c1917]">
                {fmtDollars(data.budget.monthlySpentCents)} / {fmtDollars(data.budget.monthlyBudgetCents)}
              </div>
              <div className="mt-1 text-[#78716c]">{data.budget.monthlyRequests} hosted requests this month</div>
            </div>
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
                Signed-in Users
              </div>
              <div className="mt-1 font-mono text-lg text-[#1c1917]">{fmtNum(data.userCount)}</div>
              <div className="mt-1 text-[#78716c]">
                Firebase Auth: {data.authEnabled ? 'Enabled' : 'Not configured yet'}
              </div>
            </div>
          </div>

          {/* Model breakdown */}
          {data.models.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#78716c]">
                Usage by Model
              </h2>
              <div className="overflow-x-auto rounded-sm border border-[#e7e2d8] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#efeae0] bg-[#faf8f4] text-[11px] text-[#78716c]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Model</th>
                      <th className="px-3 py-2 font-medium">Requests</th>
                      <th className="px-3 py-2 font-medium">Total Tokens</th>
                      <th className="px-3 py-2 font-medium">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0ece3]">
                    {data.models.map((m) => (
                      <tr key={m.model}>
                        <td className="px-3 py-2 font-mono text-[#1c1917]">{m.model}</td>
                        <td className="px-3 py-2 font-mono">{fmtNum(m.requests)}</td>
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
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#78716c]">
              Users ({data.users.length})
            </h2>
            <div className="overflow-x-auto rounded-sm border border-[#e7e2d8] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#efeae0] bg-[#faf8f4] text-[11px] text-[#78716c]">
                  <tr>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Role</th>
                    <th className="px-3 py-2 font-medium">Runs</th>
                    <th className="px-3 py-2 font-medium">Tokens (in / out)</th>
                    <th className="px-3 py-2 font-medium">Est. Cost</th>
                    <th className="px-3 py-2 font-medium">Last Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ece3]">
                  {data.users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-[#78716c]">
                        No signed-in users recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.users.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-[#1c1917]">{u.email || u.uid}</div>
                          {u.display_name && <div className="text-[11px] text-[#78716c]">{u.display_name}</div>}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">{u.role}</td>
                        <td className="px-3 py-2 font-mono">{fmtNum(u.run_count)}</td>
                        <td className="px-3 py-2 font-mono">
                          {fmtNum(u.prompt_tokens)} / {fmtNum(u.completion_tokens)}
                        </td>
                        <td className="px-3 py-2 font-mono">{fmtDollars(u.estimated_cents)}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#78716c]">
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
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#78716c]">
              Recent Requests ({data.recentEvents.length})
            </h2>
            <div className="overflow-x-auto rounded-sm border border-[#e7e2d8] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#efeae0] bg-[#faf8f4] text-[11px] text-[#78716c]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">Caller</th>
                    <th className="px-3 py-2 font-medium">Endpoint</th>
                    <th className="px-3 py-2 font-medium">Model</th>
                    <th className="px-3 py-2 font-medium">Tokens</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ece3]">
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-[#78716c]">
                        No requests recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#78716c]">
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
