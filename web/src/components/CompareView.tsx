import { useMemo, useState } from 'react';
import { ArrowLeft, Scale } from 'lucide-react';
import { SPECIMENS, SPECIMEN_MAP, compareSpecimens } from '../../shared/specimens.js';

export function CompareView({
  initialA,
  initialB,
  onNavigate,
}: {
  initialA?: string | null;
  initialB?: string | null;
  onNavigate: (path: string) => void;
}) {
  const [idA, setIdA] = useState<string>(() => (initialA && SPECIMEN_MAP[initialA] ? initialA : 'bernie-sanders'));
  const [idB, setIdB] = useState<string>(() => (initialB && SPECIMEN_MAP[initialB] ? initialB : 'pope-francis'));

  const specA = SPECIMEN_MAP[idA] || SPECIMENS[0];
  const specB = SPECIMEN_MAP[idB] || SPECIMENS[1];

  const comp = useMemo(() => compareSpecimens(specA, specB), [specA, specB]);

  const updatePair = (nextA: string, nextB: string) => {
    setIdA(nextA);
    setIdB(nextB);
    window.history.replaceState({}, '', `/compare/${nextA}/${nextB}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <button
        type="button"
        onClick={() => onNavigate('/specimens')}
        className="mb-6 inline-flex items-center gap-1.5 text-xs text-[#71717a] hover:text-[#0a0a0a]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Philosophical Atlas
      </button>

      <header className="mb-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a6b32]">
          Specimen Comparison · {comp.comparisonMode === 'direct_shared_dilemma' ? 'Direct Shared-Dilemma' : 'Indirect 21-Value Proximity'}
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0a0a0a]">
          {specA.name} vs. {specB.name}
        </h1>
      </header>

      {/* Picker Bar */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 rounded-xl border border-[#e5dfd2] bg-[#f7f5f0] p-4">
        <select
          value={idA}
          onChange={(e) => updatePair(e.target.value, idB)}
          className="rounded-lg border border-[#d4d4d8] bg-white px-3 py-2 text-sm text-[#0a0a0a]"
        >
          {SPECIMENS.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.era})</option>
          ))}
        </select>
        <select
          value={idB}
          onChange={(e) => updatePair(idA, e.target.value)}
          className="rounded-lg border border-[#d4d4d8] bg-white px-3 py-2 text-sm text-[#0a0a0a]"
        >
          {SPECIMENS.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.era})</option>
          ))}
        </select>
      </div>

      {/* Alignment Summary */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e4e4e7] bg-white p-4">
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Overall Alignment</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#0a0a0a]">{comp.combinedCosine.toFixed(2)}</div>
          <div className="text-xs text-[#52525b]">{comp.band}</div>
        </div>
        <div className="rounded-xl border border-[#e4e4e7] bg-white p-4">
          <div className="font-mono text-[10px] uppercase text-[#2b5863]">Professed (Say) Cosine</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#0a0a0a]">
            {comp.professedCosine !== null ? comp.professedCosine.toFixed(2) : '—'}
          </div>
          <div className="text-xs text-[#52525b]">Rhetorical / stated commitments</div>
        </div>
        <div className="rounded-xl border border-[#e4e4e7] bg-white p-4">
          <div className="font-mono text-[10px] uppercase text-[#9a6b32]">Enacted (Do) Cosine</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#0a0a0a]">
            {comp.enactedCosine !== null ? comp.enactedCosine.toFixed(2) : '—'}
          </div>
          <div className="text-xs text-[#52525b]">Documented decisions &amp; governance</div>
        </div>
      </div>

      {/* Shared Ground vs Sharpest Clashes */}
      <div className="grid gap-6 sm:grid-cols-2 mb-8">
        <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-3">
            Shared Positive Commitments
          </div>
          {comp.sharedPositives.length ? (
            <div className="space-y-2.5">
              {comp.sharedPositives.map((v) => (
                <div key={v.key} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#0a0a0a]">{v.label}</span>
                  <span className="font-mono text-xs text-[#2b5863]">
                    {v.a.toFixed(2)} / {v.b.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#71717a]">No major shared positive value peaks.</p>
          )}
        </div>

        <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-3">
            Sharpest Value Clashes
          </div>
          <div className="space-y-2.5">
            {comp.sharpestClashes.map((v) => (
              <div key={v.key} className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#0a0a0a]">{v.label}</span>
                <span className="font-mono text-xs text-[#9a6b32]">
                  {v.a.toFixed(2)} vs. {v.b.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Side-by-side Top Dogmas */}
      <div className="grid gap-6 sm:grid-cols-2">
        {[
          { spec: specA, prof: comp.profA },
          { spec: specB, prof: comp.profB },
        ].map(({ spec, prof }) => (
          <div key={spec.id} className="rounded-xl border border-[#e4e4e7] bg-[#f7f5f0] p-5">
            <button
              type="button"
              onClick={() => onNavigate(`/specimens/${spec.id}`)}
              className="font-serif text-lg font-semibold text-[#0a0a0a] hover:underline"
            >
              {spec.name}
            </button>
            <div className="text-xs text-[#71717a] mb-3">{spec.role}</div>
            <div className="space-y-1.5 text-xs">
              {(prof.combined?.foundational || []).slice(0, 3).map((m) => (
                <div key={m.id} className="flex justify-between">
                  <button type="button" onClick={() => onNavigate(`/dogmas/${m.id}`)} className="hover:underline text-[#18181b]">
                    {m.name}
                  </button>
                  <span className="font-mono text-[#52525b]">{m.score.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={() => onNavigate('/quiz')}
          className="inline-flex items-center gap-2 rounded-full bg-[#18181b] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#27272a]"
        >
          <Scale className="h-3.5 w-3.5" /> Take Quick Dogma to See Where You Stand
        </button>
      </div>
    </div>
  );
}
