import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';
import { BOT_PHRASE_LIBRARY, formatStructuredAnalysisCard } from '../../shared/voice.js';

export function BotView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const hustleCase = EDITORIAL_CASES.find((c) => c.slug === 'slow-tax') || EDITORIAL_CASES[0];
  const sampleCard = formatStructuredAnalysisCard(hustleCase.ir, hustleCase.worldviewMix, {
    shareUrl: `https://dogmaticon.davebaereastridge.workers.dev/s/${hustleCase.slug}`,
  });

  const [copied, setCopied] = useState(false);

  const handleCopySample = async () => {
    try {
      await navigator.clipboard.writeText(sampleCard);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl py-10">
      <header className="border-b border-[#0a0a0a] pb-6">
        <div className="font-mono text-[11px] text-[#71717a]">
          @DOGMATICON · PLANNED SOCIAL INTERFACE
        </div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
          Examines arguments, not souls.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
          Dogmaticon’s social output format works for manual sharing today via <strong className="font-semibold text-[#0a0a0a]">Copy IR card</strong> and permanent <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">/s/:slug</code> URLs. Automated <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">@dogmaticon</code> bot invocation on X is staged and intentionally paused until API access, pricing, and automation policies are finalized.
        </p>
      </header>

      {/* Primary Operation + Structured Social Card */}
      <section className="grid gap-8 border-b border-[#e4e4e7] py-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="font-mono text-[11px] text-[#0044cc]">PRIMARY OPERATION · EXAMINE</div>
          <h2 className="mt-1 font-mono text-xl font-semibold text-[#0a0a0a]">@dogmaticon</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
            The initial invocation workflow focuses on one operation: compile a source argument into Belief IR, compute deterministic worldview affinity, and return a permanent link to the full interactive analysis.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-[#3f3f46]">
            <li>
              <strong className="text-[#0a0a0a]">Computed vs. Commentary:</strong> Worldview affinity, value coordinates, and operators come strictly from the Belief IR pipeline. Commentary is optional and visually separated.
            </li>
            <li>
              <strong className="text-[#0a0a0a]">Manual-first sharing:</strong> Every public receipt supports one-click <span className="font-mono text-[#0a0a0a]">Copy IR card</span> independently of any automated bot.
            </li>
            <li>
              <strong className="text-[#0a0a0a]">Future commands:</strong> Premise-substitution commands (e.g. substituting one load-bearing axiom or target worldview) will follow once single-operation examine is validated.
            </li>
          </ul>
          <div className="mt-5">
            <a
              href="/examine"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                onNavigate('/examine');
              }}
              className="inline-flex items-center gap-1.5 bg-[#0a0a0a] px-3.5 py-2 font-mono text-xs text-white hover:bg-[#0044cc]"
            >
              Generate a card in Examine
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="md:col-span-7">
          <div className="flex items-center justify-between border border-b-0 border-[#0a0a0a] bg-[#f4f4f5] px-3.5 py-2">
            <span className="font-mono text-[11px] font-medium text-[#0a0a0a]">
              STRUCTURED ANALYSIS FORMAT (GENERATED FROM LIVE IR)
            </span>
            <button
              type="button"
              onClick={handleCopySample}
              className="inline-flex items-center gap-1 border border-[#0a0a0a] bg-white px-2 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy as text'}
            </button>
          </div>
          <pre className="overflow-x-auto border border-[#0a0a0a] bg-white p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
            {sampleCard}
          </pre>
        </div>
      </section>

      {/* Bot Temperament & Selective Phrase Library */}
      <section className="border-b border-[#e4e4e7] py-8">
        <div className="font-mono text-[11px] text-[#71717a]">VOICE &amp; DIAGNOSTICS</div>
        <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
          Context-sensitive phrase library
        </h2>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#3f3f46]">
          Phrases are selected strictly from analytical state—never attached randomly as catchphrases. Affinity is not identity; classification is not adjudication.
        </p>

        <div className="mt-5 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { title: 'Compilation', items: BOT_PHRASE_LIBRARY.compilation },
              { title: 'Diagnostics', items: BOT_PHRASE_LIBRARY.diagnostics },
              { title: 'Counterfactual', items: BOT_PHRASE_LIBRARY.counterfactual },
              { title: 'Epistemic Humility', items: BOT_PHRASE_LIBRARY.humility },
            ] as const
          ).map((group) => (
            <div key={group.title} className="bg-white p-4">
              <div className="font-mono text-[10px] font-medium uppercase text-[#0044cc]">
                {group.title}
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-[#3f3f46]">
                {group.items.map((line) => (
                  <li key={line} className="leading-snug">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Operational & Policy Safeguards */}
      <section className="grid gap-6 py-8 text-sm md:grid-cols-3">
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Visibility &amp; URLs</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Web analyses in Examine default to <strong className="text-[#0a0a0a]">private</strong>. Published receipts receive permanent, versioned <code className="font-mono">/s/:slug</code> URLs.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Cost &amp; Abuse Controls</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Parent-post deduplication in D1 prevents redundant compilation on viral threads; per-handle daily caps and global spend limits remain enforced before any external posting is enabled.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Specification</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Full brand voice guidelines and the pre-bot artifact roadmap live in <code className="font-mono">docs/brand-and-voice.md</code>.
          </p>
        </div>
      </section>
    </div>
  );
}
