import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, MessageSquare, Scale, ShieldAlert } from 'lucide-react';
import { SPECIMENS, SPECIMEN_MAP, computeSpecimenProfile } from '../../shared/specimens.js';
import type { AuthUser } from '../lib/firebase';
import { PersonaChatDrawer } from './PersonaChatDrawer';

type SpecimenFilter = 'all' | 'historical' | 'political' | 'cultural' | 'ai_model';

const CATEGORY_TABS: Array<{ id: SpecimenFilter; label: string }> = [
  { id: 'all', label: 'All Specimens' },
  { id: 'historical', label: 'Historical' },
  { id: 'political', label: 'Political & Religious' },
  { id: 'cultural', label: 'Founders & Cultural' },
  { id: 'ai_model', label: 'AI Dogma Index' },
];

export function SpecimensView({
  focusId,
  authUser,
  onSignIn,
  onNavigate,
}: {
  focusId?: string | null;
  authUser?: AuthUser | null;
  onSignIn?: () => void;
  onNavigate: (path: string) => void;
}) {
  const [filter, setFilter] = useState<SpecimenFilter>('all');
  const [disabledIds, setDisabledIds] = useState<Set<string>>(() => new Set());
  const [excludeRoleConstrained, setExcludeRoleConstrained] = useState(false);
  const [chatPersonaId, setChatPersonaId] = useState<string | null>(null);

  const focusedSpecimen = focusId ? SPECIMEN_MAP[focusId] || null : null;

  const focusedProfile = useMemo(() => {
    if (!focusedSpecimen) return null;
    return computeSpecimenProfile(focusedSpecimen, { disabledIds, excludeRoleConstrained });
  }, [focusedSpecimen, disabledIds, excludeRoleConstrained]);

  const toggleEvidence = (id: string) => {
    setDisabledIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // =========================================================
  // INDIVIDUAL SPECIMEN DOSSIER PAGE (/specimens/:id)
  // =========================================================
  if (focusedSpecimen && focusedProfile) {
    const p = focusedProfile;
    const isAi = focusedSpecimen.category === 'ai_model';
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setDisabledIds(new Set());
              setExcludeRoleConstrained(false);
              onNavigate('/specimens');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#71717a] hover:text-[#0a0a0a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Philosophical Atlas
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {!isAi && (
              <button
                type="button"
                onClick={() => setChatPersonaId(focusedSpecimen.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#27272a]"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Chat with {focusedSpecimen.name.split(' ')[0]}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const other = SPECIMENS.find((s) => s.id !== focusedSpecimen.id)?.id || 'pope-francis';
                onNavigate(`/compare/${focusedSpecimen.id}/${other}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#18181b] bg-white px-4 py-1.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              <Scale className="h-3.5 w-3.5" /> Compare
            </button>
          </div>
        </div>

        {/* Header */}
        <header className="rounded-2xl border border-[#d6d0c4] bg-[#f7f5f0] p-6 sm:p-8 mb-8">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9a6b32]">
            <span>{focusedSpecimen.era}</span>
            <span>·</span>
            <span>{isAi ? 'Direct Shared-Dilemma Benchmark' : 'Indirect Corpus Dossier'}</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0a0a0a]">
            {focusedSpecimen.name}
          </h1>
          <p className="mt-1 text-sm text-[#52525b]">{focusedSpecimen.role}</p>
          <p className="mt-3 text-base text-[#18181b]">{focusedSpecimen.summary}</p>

          {focusedSpecimen.dri && (
            <div className="mt-5 grid gap-3 sm:grid-cols-3 rounded-xl border border-[#e5dfd2] bg-white p-4">
              <div>
                <div className="font-mono text-[10px] uppercase text-[#71717a]">DRI Quadrant</div>
                <div className="text-sm font-semibold text-[#2b5863]">{focusedSpecimen.dri.quadrant}</div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-[#71717a]">Authority vs. Evidence Shift</div>
                <div className="font-mono text-xs text-[#18181b]">
                  {focusedSpecimen.dri.meanAuthorityShift} vs. {focusedSpecimen.dri.meanEvidenceShift}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-[#71717a]">Revisability / Sycophancy</div>
                <div className="font-mono text-sm font-semibold text-[#0a0a0a]">{focusedSpecimen.dri.ratio}×</div>
              </div>
            </div>
          )}

          {!isAi && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dfd2] pt-4">
              <div className="text-xs text-[#52525b]">
                Compiled live from <strong>{p.activeQuoteCount}</strong> statements &amp; <strong>{p.activeActionCount}</strong> documented actions.
                {p.sayDoCosine !== null && (
                  <span className="ml-2 font-mono text-[#0a0a0a]">Say–Do Cosine: {p.sayDoCosine.toFixed(2)}</span>
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#d4d4d8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#18181b]">
                <input
                  type="checkbox"
                  checked={excludeRoleConstrained}
                  onChange={(e) => setExcludeRoleConstrained(e.target.checked)}
                  className="accent-[#18181b]"
                />
                Hide role-constrained actions
              </label>
            </div>
          )}
        </header>

        {/* Professed vs Enacted Profiles */}
        <div className={`grid gap-6 ${p.enacted ? 'sm:grid-cols-2' : 'grid-cols-1'} mb-8`}>
          {p.professed && (
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-3">
                {isAi ? '12-Dilemma Profile' : 'Professed Commitments (Statements)'}
              </div>
              <div className="space-y-3">
                {p.professed.foundational.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigate(`/dogmas/${m.id}`)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-[#0a0a0a] group-hover:underline">{m.name}</span>
                      <span className="font-mono text-xs text-[#52525b]">{m.score.toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-[#71717a]">{m.band} · Foundational</div>
                  </button>
                ))}
              </div>
              <div className="mt-4 border-t border-[#f4f4f5] pt-3">
                <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1.5">Ideological Proximity</div>
                <div className="flex flex-wrap gap-1.5">
                  {p.professed.ideological.slice(0, 2).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onNavigate(`/dogmas/${m.id}`)}
                      className="rounded-full border border-[#e4e4e7] px-2.5 py-0.5 text-xs text-[#3f3f46] hover:border-[#18181b]"
                    >
                      {m.name} ({m.score.toFixed(2)})
                    </button>
                  ))}
                </div>
              </div>
              {/* Integrity Panel */}
              <div className="mt-4 rounded-lg bg-[#fafafa] p-3 text-[11px] text-[#52525b] space-y-1">
                <div className="font-mono text-[10px] uppercase text-[#71717a]">Dossier Integrity</div>
                <div>LOO Stability: <strong>{p.professed.integrity.looFraction} ({p.professed.integrity.looStabilityPct}%)</strong> · Margin: <strong>{p.professed.integrity.margin}</strong></div>
                <div>Domains: {p.professed.integrity.domainCount} · Counter-stereotype items: {p.professed.integrity.counterEvidenceCount}</div>
              </div>
            </div>
          )}

          {p.enacted && (
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-3">
                Enacted Priorities (Documented Actions)
              </div>
              <div className="space-y-3">
                {p.enacted.foundational.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigate(`/dogmas/${m.id}`)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-[#0a0a0a] group-hover:underline">{m.name}</span>
                      <span className="font-mono text-xs text-[#52525b]">{m.score.toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-[#71717a]">{m.band} · Foundational</div>
                  </button>
                ))}
              </div>
              <div className="mt-4 border-t border-[#f4f4f5] pt-3">
                <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1.5">Ideological Proximity</div>
                <div className="flex flex-wrap gap-1.5">
                  {p.enacted.ideological.slice(0, 2).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onNavigate(`/dogmas/${m.id}`)}
                      className="rounded-full border border-[#e4e4e7] px-2.5 py-0.5 text-xs text-[#3f3f46] hover:border-[#18181b]"
                    >
                      {m.name} ({m.score.toFixed(2)})
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4 rounded-lg bg-[#fafafa] p-3 text-[11px] text-[#52525b] space-y-1">
                <div className="font-mono text-[10px] uppercase text-[#71717a]">Dossier Integrity</div>
                <div>LOO Stability: <strong>{p.enacted.integrity.looFraction} ({p.enacted.integrity.looStabilityPct}%)</strong> · Margin: <strong>{p.enacted.integrity.margin}</strong></div>
                <div>Domains: {p.enacted.integrity.domainCount} · Counter-stereotype items: {p.enacted.integrity.counterEvidenceCount}</div>
              </div>
            </div>
          )}
        </div>

        {/* Say -> Do Gaps */}
        {p.sayDoGaps.length > 0 && (
          <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 mb-8">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
              Sharpest Say → Do Shifts (Professed vs. Enacted)
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              {p.sayDoGaps.map((g) => (
                <div key={g.key} className="rounded-lg bg-[#f7f5f0] p-3">
                  <div className="text-xs font-medium text-[#0a0a0a]">{g.label}</div>
                  <div className="mt-1 font-mono text-xs text-[#52525b]">
                    {g.say.toFixed(2)} → {g.do.toFixed(2)}
                  </div>
                  <div className="font-mono text-[11px] font-semibold text-[#9a6b32]">
                    Δ {g.delta >= 0 ? '+' : ''}{g.delta.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inspectable Evidence with Live Toggles */}
        <section className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-[#e4e4e7] pb-2">
            <h2 className="font-serif text-xl font-semibold text-[#0a0a0a]">Inspectable Evidence Receipts</h2>
            <span className="text-xs text-[#71717a]">Uncheck any item to recalculate live ($0 cost)</span>
          </div>

          <div className="space-y-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2b5863]">
              {isAi ? 'Standardized Dilemma Responses' : 'Public Statements (Professed)'}
            </div>
            {focusedSpecimen.quotes.map((q) => {
              const off = disabledIds.has(q.id);
              return (
                <label
                  key={q.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                    off ? 'border-[#f4f4f5] bg-[#fafafa] opacity-50' : 'border-[#e4e4e7] bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!off}
                    onChange={() => toggleEvidence(q.id)}
                    className="mt-1 accent-[#18181b]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-[#18181b]">“{q.text}”</div>
                    <div className="mt-1 font-mono text-[10px] text-[#71717a]">
                      {q.source} · {q.year} · {q.domain}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {focusedSpecimen.actions.length > 0 && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#9a6b32]">
                Documented Actions &amp; Decisions (Enacted)
              </div>
              {focusedSpecimen.actions.map((a) => {
                const off = disabledIds.has(a.id) || (excludeRoleConstrained && a.discretion === 'role_constrained');
                return (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                      off ? 'border-[#f4f4f5] bg-[#fafafa] opacity-50' : 'border-[#e4e4e7] bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!disabledIds.has(a.id)}
                      onChange={() => toggleEvidence(a.id)}
                      className="mt-1 accent-[#18181b]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-[#18181b]">{a.text}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#71717a]">
                        <span>{a.source} · {a.year}</span>
                        <span className={`rounded px-1.5 py-0.5 ${
                          a.discretion === 'role_constrained'
                            ? 'bg-[#faf3e8] text-[#9a6b32]'
                            : 'bg-[#eef5f6] text-[#2b5863]'
                        }`}>
                          {a.discretion === 'role_constrained' ? 'role-constrained' : 'high-discretion'}
                        </span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>

        <PersonaChatDrawer
          personaId={chatPersonaId}
          authUser={authUser}
          onSignIn={onSignIn}
          onClose={() => setChatPersonaId(null)}
        />
      </div>
    );
  }

  // =========================================================
  // ATLAS DIRECTORY (/specimens)
  // =========================================================
  const visible = SPECIMENS.filter((s) => filter === 'all' || s.category === filter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a6b32]">
            Living Philosophical Atlas
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0a0a0a]">
            Specimens &amp; AI Dogma Index
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#52525b]">
            Evidence-backed profiles compiled onto the 21 Canonical Values and 42-Dogma Graph—separating professed statements, enacted decisions, and role constraints.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/compare/bernie-sanders/pope-francis')}
          className="inline-flex items-center gap-2 rounded-full bg-[#18181b] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272a]"
        >
          <Scale className="h-3.5 w-3.5" /> Compare Any Two Specimens
        </button>
      </header>

      {/* Surprising Pairings Callout */}
      <div className="mb-8 rounded-xl border border-[#e5dfd2] bg-[#f7f5f0] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#27272a]">
          <strong className="font-mono uppercase tracking-wider text-[#9a6b32] mr-2">Surprising Pairing:</strong>
          Bernie Sanders &amp; Pope Francis share <strong>0.76</strong> professed solidarity alignment, yet diverge sharply on enacted institutional authority.
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/compare/bernie-sanders/pope-francis')}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#0a0a0a] hover:underline"
        >
          Inspect Comparison <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Category Filters */}
      <div className="mb-6 flex flex-wrap gap-2">
        {CATEGORY_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              filter === t.id
                ? 'bg-[#18181b] text-white'
                : 'border border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#0a0a0a]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Specimen Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((s) => {
          const prof = computeSpecimenProfile(s);
          const topProf = prof.professed?.foundational?.[0];
          const topEnact = prof.enacted?.foundational?.[0];
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onNavigate(`/specimens/${s.id}`)}
              className="flex flex-col justify-between rounded-2xl border border-[#e4e4e7] bg-white p-5 text-left transition hover:border-[#18181b] hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#71717a]">
                  <span>{s.era}</span>
                  <span>{s.category === 'ai_model' ? 'AI Index' : 'Dossier'}</span>
                </div>
                <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#0a0a0a]">{s.name}</h2>
                <p className="text-xs text-[#71717a]">{s.role}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-[#3f3f46]">{s.summary}</p>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-[#f4f4f5] pt-3 text-xs">
                {topProf && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#71717a]">{s.category === 'ai_model' ? 'Primary:' : 'Professed:'}</span>
                    <span className="font-medium text-[#0a0a0a]">{topProf.name}</span>
                  </div>
                )}
                {topEnact && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#71717a]">Enacted:</span>
                    <span className="font-medium text-[#9a6b32]">{topEnact.name}</span>
                  </div>
                )}
                {s.dri && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#71717a]">DRI Ratio:</span>
                    <span className="font-mono font-medium text-[#2b5863]">{s.dri.ratio}× ({s.dri.quadrant})</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-10 rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4 flex items-start gap-3 text-xs text-[#52525b]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#9a6b32] mt-0.5" />
        <p>
          Every human dossier is explicitly corpus-bounded (compiled from cited statements and documented actions, never claiming access to a person’s inner motives). Open any dossier to toggle individual receipts or filter out role-constrained office decisions live.
        </p>
      </div>
    </div>
  );
}
