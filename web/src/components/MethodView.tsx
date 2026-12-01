import { useEffect, useState } from 'react';
import { ArrowLeft, GitPullRequest } from 'lucide-react';
import { OPERATOR_TAXONOMY } from '../../shared/schema.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../../shared/worldviews.js';
import { SCORING_CONFIG } from '../../shared/beliefIr.js';

const SECTIONS = [
  { id: 'worked-method', label: '01 Pipeline' },
  { id: 'scoring', label: '02 Scoring & Uncertainty' },
  { id: 'benchmark', label: '03 Audited Benchmark' },
  { id: 'belief-ir', label: '04 Belief IR Spec' },
  { id: 'operators', label: '05 Cognitive Operators' },
  { id: 'values', label: '06 Canonical Values' },
  { id: 'worldviews', label: '07 Worldview Models' },
];

export function MethodView({
  anchor,
  onNavigate,
}: {
  anchor: string | null;
  onNavigate: (path: string) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(anchor || 'worked-method');

  useEffect(() => {
    if (!anchor) return;
    setActiveId(anchor);
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [anchor]);

  const jumpTo = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      window.history.replaceState({}, '', `/method#${id}`);
    } catch {
      // Ignore history errors
    }
  };

  const valPct = Math.round(SCORING_CONFIG.valueWeight * 100);
  const opPct = Math.round(SCORING_CONFIG.operatorWeight * 100);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 py-10 md:flex-row">
      {/* Desktop Sidebar TOC */}
      <aside className="hidden w-56 shrink-0 md:block">
        <div className="sticky top-20 space-y-1 border-r border-[#e4e4e7] pr-4">
          <a
            href="/examine"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              onNavigate('/examine');
            }}
            className="mb-5 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#3f3f46] hover:text-[#0044cc]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Examine Workbench
          </a>
          <div className="px-2 pb-1.5 font-mono text-[10px] font-medium uppercase text-[#71717a]">
            Specification
          </div>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpTo(s.id)}
              className={`block w-full px-2 py-1.5 text-left font-mono text-[11px] transition ${
                activeId === s.id
                  ? 'bg-[#0a0a0a] font-medium text-white'
                  : 'text-[#3f3f46] hover:bg-[#f4f4f5] hover:text-[#0a0a0a]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Main Technical Reference */}
      <article className="min-w-0 flex-1 space-y-14 pb-16 text-sm leading-relaxed text-[#3f3f46]">
        {/* Mobile jump bar */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#e4e4e7] pb-3 md:hidden">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpTo(s.id)}
              className="shrink-0 border border-[#e4e4e7] bg-white px-2.5 py-1 font-mono text-[11px] text-[#3f3f46]"
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* 1. Worked Method */}
        <section id="worked-method" className="scroll-mt-20">
          <div className="font-mono text-[11px] text-[#71717a]">01 / ARCHITECTURE</div>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
            What is quoted, inferred, scored, and rewritten
          </h1>
          <p className="mt-3 text-[#3f3f46]">
            Dogmaticon separates <strong className="font-semibold text-[#0a0a0a]">structured judgment</strong> from{' '}
            <strong className="font-semibold text-[#0a0a0a]">prose generation</strong>. TypeSafe’s System One model (
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">jev-1.14.0</code>) evaluates 18 canonical values, 12 cognitive operators, and irony in parallel (~150ms). Meta Muse extracts explicit vs. unspoken axioms, verifies quotes, and writes rewrites. Deterministic JavaScript computes every worldview score.
          </p>
          <div className="mt-5 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: '01', title: 'Verbatim span check', desc: 'Every explicit premise is checked against exact Unicode offsets. Fabricated quotes are downgraded to reconstructed_assumption.' },
              { step: '02', title: 'Jev signal fan-out', desc: '30 parallel Choice & Noul judgments score values, operators, and deadpan irony.' },
              { step: '03', title: 'Deterministic fit', desc: `${valPct}% value cosine + ${opPct}% move overlap against ${WORLDVIEWS.length} open-source worldview models.` },
              { step: '04', title: 'Premise rewrite', desc: 'Holds the speaker’s reasoning moves constant while flipping only the foundational premise.' },
            ].map((item) => (
              <div key={item.step} className="bg-white p-4">
                <div className="font-mono text-xs font-medium text-[#0044cc]">{item.step}</div>
                <div className="mt-1 text-xs font-semibold text-[#0a0a0a]">{item.title}</div>
                <div className="mt-1 text-xs text-[#3f3f46]">{item.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Scoring & Uncertainty */}
        <section id="scoring" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="font-mono text-[11px] text-[#71717a]">02 / DETERMINISTIC SCORING</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Scoring &amp; Uncertainty
          </h2>
          <p className="mt-2 text-[#3f3f46]">
            The generative model is <strong className="font-semibold text-[#0a0a0a]">never</strong> asked to invent percentages. After values and operators are extracted,{' '}
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">scoreWorldviewMix</code> computes each worldview’s raw fit directly from the live constants in{' '}
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">web/shared/beliefIr.js</code>:
          </p>
          <div className="mt-3 border border-[#0a0a0a] bg-[#f4f4f5] p-4 font-mono text-xs text-[#0a0a0a]">
            rawScore(IR, W) = {SCORING_CONFIG.valueWeight.toFixed(2)} × cos(IR.values, W.values) + {SCORING_CONFIG.operatorWeight.toFixed(2)} × overlap(IR.operators, W.operators)
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-[#3f3f46]">
            <li>Operator overlap only counts when value cosine exceeds <code className="font-mono text-[#0a0a0a]">{SCORING_CONFIG.minValueCosineForOpBonus}</code>.</li>
            <li><strong className="text-[#0a0a0a]">Abstention floor:</strong> any worldview scoring below <code className="font-mono text-[#0a0a0a]">{SCORING_CONFIG.abstentionFloor}</code> is dropped so neutral text (like a grocery list or weather report) abstains instead of inflating to 100%.</li>
            <li><strong className="text-[#0a0a0a]">Honest bars:</strong> In “Why this match?”, bar widths show <em>absolute fit</em> (<code className="font-mono">rawScore</code>), while percentages show relative share among the top matches. You can click any value pill to exclude it and recompute locally.</li>
          </ul>
          <div className="mt-4 border-l-2 border-[#0a0a0a] bg-[#f4f4f5] p-3.5 text-xs leading-relaxed text-[#3f3f46]">
            <strong className="font-mono uppercase text-[#0a0a0a]">Methodological scope:</strong>{' '}
            Signal extraction (value coordinates, cognitive operators, reconstructed axioms) is performed by probabilistic language models; only the downstream cosine/overlap fit and Unicode span checks are deterministic. Deterministic scoring does not eliminate interpretive subjectivity upstream. Worldview affinity percentages are <em>relative similarity measures</em>—not probabilities of ideological membership or psychological assessments of an author.
          </div>
        </section>

        {/* 3. Preliminary Empirical Evaluation */}
        <section id="benchmark" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="font-mono text-[11px] text-[#71717a]">03 / PRELIMINARY EMPIRICAL EVALUATION</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Preliminary Evaluation (jev-1.14.0)
          </h2>
          <p className="mt-2 text-[#3f3f46]">
            Worldview vectors are calibrated and evaluated on a preliminary corpus of 44 verbatim primary-source and negative-control passages (
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">web/tests/eval-worldviews.mjs</code>), split into calibration and held-out sets. Treat these numbers as an initial empirical check rather than proof of general validity:
          </p>
          <div className="mt-4 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-4">
            <div className="bg-white p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717a]">Held-Out Top-1</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">11 / 13</div>
              <div className="mt-0.5 text-[11px] text-[#71717a]">85% on unseen primary texts</div>
            </div>
            <div className="bg-white p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717a]">Negative Controls</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">0 / 5</div>
              <div className="mt-0.5 text-[11px] text-[#71717a]">0% false positives on neutral prose</div>
            </div>
            <div className="bg-white p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717a]">Max Cosine</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">0.786</div>
              <div className="mt-0.5 text-[11px] text-[#71717a]">0 collinear pairs &gt; 0.80</div>
            </div>
            <div className="bg-white p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717a]">EULA Flip</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#0044cc]">PASS</div>
              <div className="mt-0.5 text-[11px] text-[#71717a]">Legalist → Marxist #1</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-[#71717a]">
            <strong className="text-[#0a0a0a]">Known misses (2/13 held-out):</strong> Peter Singer’s <em>Famine, Affluence, and Morality</em> (phrased in duty language, scored as Work Ethic/Stoicism) and Ambrose Bierce’s deadpan satire on “respectability” (literal polarity inverted by irony — now flagged by Jev’s <code className="font-mono text-[#0a0a0a]">meta_ironic</code> detector).
          </p>
        </section>

        {/* 4. Belief IR Spec */}
        <section id="belief-ir" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="font-mono text-[11px] text-[#71717a]">04 / INTERMEDIATE REPRESENTATION</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Belief IR Specification (v1)
          </h2>
          <ul className="mt-4 divide-y divide-[#e4e4e7] border border-[#e4e4e7] text-xs text-[#3f3f46]">
            <li className="bg-white p-3.5">
              <strong className="font-mono text-[#0a0a0a]">axioms[]</strong> — Tagged{' '}
              <code className="bg-emerald-50 px-1 font-mono text-emerald-900">explicit_in_text</code> (must pass deterministic substring verification) or{' '}
              <code className="bg-amber-50 px-1 font-mono text-amber-900">reconstructed_assumption</code> (inferred).
            </li>
            <li className="bg-white p-3.5">
              <strong className="font-mono text-[#0a0a0a]">values[]</strong> — Signed weights across 18 canonical values (<code className="font-mono">promote</code> + or <code className="font-mono">subordinate</code> −).
            </li>
            <li className="bg-white p-3.5">
              <strong className="font-mono text-[#0a0a0a]">operators[]</strong> — Reasoning moves from the 12-operator taxonomy.
            </li>
            <li className="bg-white p-3.5">
              <strong className="font-mono text-[#0a0a0a]">constraints[]</strong> — Conclusions or postures the speaker explicitly rules out.
            </li>
          </ul>
        </section>

        {/* 5. 12 Cognitive Operators */}
        <section id="operators" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="font-mono text-[11px] text-[#71717a]">05 / TAXONOMY</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            {OPERATOR_TAXONOMY.length} Cognitive Operators
          </h2>
          <div className="mt-4 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2">
            {OPERATOR_TAXONOMY.map((op) => (
              <div
                key={op.id}
                id={`op-${op.id}`}
                className={`scroll-mt-24 bg-white p-4 ${
                  anchor === `op-${op.id}` ? 'ring-2 ring-inset ring-[#0044cc]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {op.id}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#71717a]">{op.family}</span>
                </div>
                <div className="mt-2 text-xs font-semibold text-[#0a0a0a]">{op.label}</div>
                <p className="mt-0.5 text-xs text-[#3f3f46]">{op.shortDesc}</p>
                <div className="mt-1.5 font-mono text-[11px] text-[#71717a]">{op.effect}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. 18 Canonical Values */}
        <section id="values" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="font-mono text-[11px] text-[#71717a]">06 / VALUE COORDINATES</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            {CANONICAL_VALUES.length} Canonical Values
          </h2>
          <div className="mt-4 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-3">
            {CANONICAL_VALUES.map((v) => (
              <div
                key={v.key}
                id={`val-${v.key}`}
                className={`scroll-mt-24 bg-white p-3.5 ${
                  anchor === `val-${v.key}` ? 'ring-2 ring-inset ring-[#0044cc]' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0a0a0a]">{v.label}</span>
                  <span className="font-mono text-[10px] text-[#71717a]">{v.key}</span>
                </div>
                <p className="mt-1 text-xs text-[#3f3f46]">{v.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Worldview Models */}
        <section id="worldviews" className="scroll-mt-20 border-t border-[#e4e4e7] pt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] text-[#71717a]">07 / WORLDVIEW VECTORS</div>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                {WORLDVIEWS.length} Worldview Models
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 border border-[#e4e4e7] bg-[#f4f4f5] px-2.5 py-1 font-mono text-[11px] text-[#3f3f46]">
              <GitPullRequest className="h-3 w-3" />
              Editable via GitHub PR
            </span>
          </div>
          <p className="mt-2 text-[#3f3f46]">
            Each worldview is an explicit, contested vector in{' '}
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">web/shared/worldviews.js</code>—never a textbook decree.
          </p>
          <div className="mt-4 divide-y divide-[#e4e4e7] border border-[#e4e4e7]">
            {WORLDVIEWS.map((wv) => (
              <div
                key={wv.id}
                id={`wv-${wv.id}`}
                className={`scroll-mt-24 bg-white p-4 ${
                  anchor === `wv-${wv.id}` ? 'ring-2 ring-inset ring-[#0044cc]' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#0a0a0a]">{wv.name}</h3>
                    <span className="font-mono text-[11px] text-[#71717a]">{wv.id}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {wv.operators.map((op) => (
                      <span key={op} className="bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[10px] text-[#3f3f46]">
                        {op}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#3f3f46]">{wv.tagline}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {Object.entries(wv.values)
                    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                    .map(([k, val]) => (
                      <span
                        key={k}
                        className={`px-1.5 py-0.5 font-mono text-[10px] ${
                          val >= 0 ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'
                        }`}
                      >
                        {val >= 0 ? `+${val.toFixed(2)}` : val.toFixed(2)} {k}
                      </span>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
