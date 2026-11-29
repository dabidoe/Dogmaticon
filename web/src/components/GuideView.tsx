import { useEffect } from 'react';
import { ArrowLeft, GitPullRequest } from 'lucide-react';
import { OPERATOR_TAXONOMY } from '../../shared/schema.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../../shared/worldviews.js';

const SECTIONS = [
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'belief-ir', label: 'Belief IR Spec' },
  { id: 'scoring', label: 'How the % Works' },
  { id: 'operators', label: '12 Cognitive Operators' },
  { id: 'values', label: 'Canonical Values' },
  { id: 'worldviews', label: 'Worldview Models' },
  { id: 'lenses', label: 'Interpretive Lenses' },
];

export function GuideView({
  anchor,
  onBackToChat,
}: {
  anchor: string | null;
  onBackToChat: () => void;
}) {
  useEffect(() => {
    if (!anchor) return;
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [anchor]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 gap-8 py-6">
      {/* Sidebar TOC */}
      <aside className="hidden w-52 shrink-0 md:block">
        <div className="sticky top-20 space-y-1">
          <button
            type="button"
            onClick={onBackToChat}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534e] hover:text-[#1c1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Chat
          </button>
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
            Dogmaticon Guide
          </div>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => scrollTo(s.id)}
              className="block w-full rounded-sm px-2 py-1.5 text-left text-xs text-[#57534e] hover:bg-[#efeae0] hover:text-[#1c1917]"
            >
              {s.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Main Guide Content */}
      <article className="min-w-0 flex-1 space-y-12 pb-16 text-sm leading-relaxed text-[#292524]">
        <div className="md:hidden">
          <button
            type="button"
            onClick={onBackToChat}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534e] hover:text-[#1c1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Chat
          </button>
        </div>

        {/* 1. How It Works */}
        <section id="how-it-works" className="scroll-mt-20">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            Overview
          </div>
          <h1 className="mt-1 font-editorial text-3xl text-[#1c1917]">
            A compiler playground for human belief
          </h1>
          <p className="mt-3 text-[#57534e]">
            Dogmaticon is an open-source experimental framework for representing, analyzing, and
            transforming human reasoning. The website you’re using is the interactive demonstration;
            the underlying <strong>Belief Intermediate Representation (IR)</strong> and editable
            worldview models are the project.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-4">
            {[
              { step: '01', title: 'Natural language', desc: 'A post, essay, quote, link, or screenshot.' },
              { step: '02', title: 'Semantic parser', desc: 'LLM extracts axioms, values & moves; exact quotes are verified.' },
              { step: '03', title: 'Belief IR (JSON)', desc: 'Inspectable structure + deterministic worldview overlap math.' },
              { step: '04', title: 'Transformations', desc: 'Swap axioms, apply Agape, collide worldviews, or ask follow-ups.' },
            ].map((item) => (
              <div key={item.step} className="rounded-sm border border-[#e7e2d8] bg-white p-3">
                <div className="font-mono text-[10px] text-[#78716c]">{item.step}</div>
                <div className="mt-0.5 text-xs font-semibold text-[#1c1917]">{item.title}</div>
                <div className="mt-1 text-xs text-[#78716c]">{item.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Belief IR Spec */}
        <section id="belief-ir" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <h2 className="font-editorial text-2xl text-[#1c1917]">Belief IR Specification (v1)</h2>
          <p className="mt-2 text-[#57534e]">
            Every analyzed passage is compiled into a typed JSON object with four core fields. Click{' '}
            <span className="rounded-sm border border-[#e7e2d8] bg-white px-1.5 py-0.5 font-mono text-[11px]">
              Inspect IR
            </span>{' '}
            on any chat card to view the raw payload.
          </p>
          <ul className="mt-3 space-y-2 text-xs text-[#292524]">
            <li className="rounded-sm bg-white p-3 border border-[#e7e2d8]">
              <strong className="font-mono text-[#1c1917]">axioms[]</strong> — Foundational premises the
              argument relies on. Every axiom is tagged either{' '}
              <code className="rounded bg-emerald-50 px-1 text-emerald-900">explicit_in_text</code> (must
              pass deterministic substring verification against the raw passage) or{' '}
              <code className="rounded bg-amber-50 px-1 text-amber-900">reconstructed_assumption</code>{' '}
              (an unspoken premise smuggled in beneath the surface).
            </li>
            <li className="rounded-sm bg-white p-3 border border-[#e7e2d8]">
              <strong className="font-mono text-[#1c1917]">values[]</strong> — Canonical values from
              the 18-value vocabulary, each with a weight (<code>0.1–1.0</code>) and polarity (
              <code>promote</code> ↑ or <code>subordinate</code> ↓).
            </li>
            <li className="rounded-sm bg-white p-3 border border-[#e7e2d8]">
              <strong className="font-mono text-[#1c1917]">operators[]</strong> — Recurring reasoning
              moves from the 12-operator taxonomy (e.g., <code>REVALUE</code>, <code>DECOUPLE</code>,{' '}
              <code>DOUBT</code>), recording what concept was acted upon and how its state changed.
            </li>
            <li className="rounded-sm bg-white p-3 border border-[#e7e2d8]">
              <strong className="font-mono text-[#1c1917]">constraints[]</strong> — Conclusions,
              tactics, or postures the speaker explicitly rules out (e.g.{' '}
              <code>reject(waiting_for_permission)</code>).
            </li>
          </ul>
        </section>

        {/* 3. How the % Works */}
        <section id="scoring" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <h2 className="font-editorial text-2xl text-[#1c1917]">How the “This post is…” % works</h2>
          <p className="mt-2 text-[#57534e]">
            The LLM is <strong>never</strong> allowed to invent percentages like “72% Stoic.” Instead,
            after the parser produces the Belief IR, a deterministic JavaScript function (
            <code className="font-mono text-xs">scoreWorldviewMix</code>) scores the IR against each
            editable worldview model:
          </p>
          <div className="mt-3 rounded-sm border border-[#e7e2d8] bg-white p-4 font-mono text-xs text-[#1c1917]">
            score(IR, W) = 0.80 × cosine(IR.values, W.values) + 0.20 × overlap(IR.operators, W.operators)
          </div>
          <p className="mt-3 text-xs text-[#57534e]">
            Promoted values are positive (<code>+weight</code>) and subordinated/attacked values are
            negative (<code>−weight</code>). Only the top 3 worldviews with strictly positive alignment
            are normalized to 100%, and every bar shows the exact values it matched on. If you think a
            worldview’s weights are wrong, you can edit it directly in GitHub.
          </p>
        </section>

        {/* 4. 12 Cognitive Operators */}
        <section id="operators" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <h2 className="font-editorial text-2xl text-[#1c1917]">The 12 Cognitive Operators</h2>
          <p className="mt-2 text-[#57534e]">
            Reasoning moves that transform premises, links, or values — independent of ideological
            content.
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {OPERATOR_TAXONOMY.map((op) => (
              <div
                key={op.id}
                id={`op-${op.id}`}
                className={`scroll-mt-24 rounded-sm border bg-white p-3.5 ${
                  anchor === `op-${op.id}` ? 'border-[#1c1917] ring-1 ring-[#1c1917]' : 'border-[#e7e2d8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-sm bg-[#1c1917] px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {op.id}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#78716c]">{op.family}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-[#1c1917]">{op.label}</div>
                <p className="mt-0.5 text-xs text-[#57534e]">{op.shortDesc}</p>
                <div className="mt-1.5 font-mono text-[11px] text-[#78716c]">{op.effect}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Canonical Values */}
        <section id="values" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <h2 className="font-editorial text-2xl text-[#1c1917]">Canonical Values</h2>
          <p className="mt-2 text-[#57534e]">
            A compact 18-value coordinate system shared across both parsed posts and worldview models.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CANONICAL_VALUES.map((v) => (
              <div
                key={v.key}
                id={`val-${v.key}`}
                className={`scroll-mt-24 rounded-sm border bg-white p-3 ${
                  anchor === `val-${v.key}` ? 'border-[#1c1917] ring-1 ring-[#1c1917]' : 'border-[#e7e2d8]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1c1917]">{v.label}</span>
                  <span className="font-mono text-[10px] text-[#78716c]">{v.key}</span>
                </div>
                <p className="mt-1 text-xs text-[#57534e]">{v.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Worldview Models */}
        <section id="worldviews" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl text-[#1c1917]">Worldview Models</h2>
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#efeae0] px-2 py-1 text-[11px] text-[#57534e]">
              <GitPullRequest className="h-3 w-3" />
              Editable via GitHub PR
            </span>
          </div>
          <p className="mt-2 text-[#57534e]">
            Each worldview is an explicit, contested model — never an authoritative textbook definition.
            Disagree with how Stoicism weights comfort or how Founder-VC weights tradition? Fork and
            open a PR.
          </p>
          <div className="mt-4 space-y-3">
            {WORLDVIEWS.map((wv) => (
              <div
                key={wv.id}
                id={`wv-${wv.id}`}
                className={`scroll-mt-24 rounded-sm border bg-white p-4 ${
                  anchor === `wv-${wv.id}` ? 'border-[#1c1917] ring-1 ring-[#1c1917]' : 'border-[#e7e2d8]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: wv.color }}
                    />
                    <h3 className="text-sm font-semibold text-[#1c1917]">{wv.name}</h3>
                    <span className="font-mono text-[11px] text-[#78716c]">{wv.id}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {wv.operators.map((op) => (
                      <span
                        key={op}
                        className="rounded-sm bg-[#f3efe7] px-1.5 py-0.5 font-mono text-[10px] text-[#57534e]"
                      >
                        {op}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#57534e]">{wv.tagline}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {Object.entries(wv.values)
                    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                    .map(([k, val]) => (
                      <span
                        key={k}
                        className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] ${
                          val >= 0
                            ? 'bg-emerald-50 text-emerald-900'
                            : 'bg-rose-50 text-rose-900'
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

        {/* 7. Interpretive Lenses */}
        <section id="lenses" className="scroll-mt-20 border-t border-[#efeae0] pt-8">
          <h2 className="font-editorial text-2xl text-[#1c1917]">Interpretive Lenses</h2>
          <p className="mt-2 text-[#57534e]">
            Once a passage is compiled into a Belief IR, you can ask Dogmaticon in chat to apply
            explicit interpretive transformations:
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4">
              <div className="text-xs font-semibold text-[#1c1917]">Agape Lens</div>
              <p className="mt-1 text-xs text-[#57534e]">
                Preserves emotional intensity and underlying human needs while suspending hostile
                attribution and moral condemnation. Translates raw anger or alienation into the human
                need underneath it.
              </p>
            </div>
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4">
              <div className="text-xs font-semibold text-[#1c1917]">Perspective Swap</div>
              <p className="mt-1 text-xs text-[#57534e]">
                Holds the speaker’s cognitive operators and rhetorical cadence constant while
                substituting the axioms and value hierarchy of a different worldview.
              </p>
            </div>
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4">
              <div className="text-xs font-semibold text-[#1c1917]">Steelman &amp; Counterargument</div>
              <p className="mt-1 text-xs text-[#57534e]">
                Targets the most fragile reconstructed assumption in the Belief IR, or rebuilds the
                strongest possible version of the argument.
              </p>
            </div>
            <div className="rounded-sm border border-[#e7e2d8] bg-white p-4">
              <div className="text-xs font-semibold text-[#1c1917]">Worldview Collision</div>
              <p className="mt-1 text-xs text-[#57534e]">
                Pits two or more incompatible worldviews against the same passage or dilemma without
                flattening them into a mushy compromise.
              </p>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
