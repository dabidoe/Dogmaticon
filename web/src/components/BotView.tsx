import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';
import { BOT_PHRASE_LIBRARY, formatXBotReply } from '../../shared/voice.js';

export function BotView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const hustleCase = EDITORIAL_CASES.find((c) => c.slug === 'slow-tax') || EDITORIAL_CASES[0];
  const sampleXReply = formatXBotReply(hustleCase.ir, hustleCase.worldviewMix, { maxChars: 280 });

  const [copied, setCopied] = useState(false);

  const handleCopySample = async () => {
    try {
      await navigator.clipboard.writeText(sampleXReply);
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
          @DOGMATICON · MINIMAL X POC (APPROVAL-GATED)
        </div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
          Examines arguments, not souls.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
          A minimal-cost X proof of concept running on the existing Belief IR compiler. Live automated replies remain <strong className="font-semibold text-[#0a0a0a]">disabled by default</strong> (<code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">dry-run</code>) until X grants prior written approval for AI-powered automated reply bots.
        </p>
      </header>

      {/* Primary Operation + URL-Free ≤280-char Reply */}
      <section className="grid gap-8 border-b border-[#e4e4e7] py-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="font-mono text-[11px] text-[#0044cc]">EXPLICIT SUMMON · ZERO URLS</div>
          <h2 className="mt-1 font-mono text-xl font-semibold text-[#0a0a0a]">@dogmaticon compile</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
            Polls mentions incrementally (<code className="font-mono text-xs">since_id</code>), ignores casual mentions, fetches only the parent argument when referenced, compiles it with the existing Belief IR pipeline, and returns a single plain-text reply under 280 characters.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-[#3f3f46]">
            <li>
              <strong className="text-[#0a0a0a]">Zero URLs in replies:</strong> X charges $0.20 for posts containing URLs vs. $0.01 for summoned replies. The canonical site (<span className="font-mono text-[#0a0a0a]">dogmaticon.org</span>) lives only in the account profile.
            </li>
            <li>
              <strong className="text-[#0a0a0a]">Opt-out &amp; loop safety:</strong> <span className="font-mono text-[#0a0a0a]">@dogmaticon opt-out</span> permanently blocks replies; self-mentions and duplicate mention IDs are ignored in D1.
            </li>
            <li>
              <strong className="text-[#0a0a0a]">Hard budget &amp; modes:</strong> Supports <span className="font-mono">dry-run</span>, <span className="font-mono">manual-approval</span>, and <span className="font-mono">live</span> (locked behind <span className="font-mono">X_BOT_APPROVED=true</span>) with a hard $5.00 initial X API cap (~$0.016/invocation).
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
              Test the compiler in Examine
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="md:col-span-7">
          <div className="flex items-center justify-between border border-b-0 border-[#0a0a0a] bg-[#f4f4f5] px-3.5 py-2">
            <span className="font-mono text-[11px] font-medium text-[#0a0a0a]">
              URL-FREE X REPLY ({sampleXReply.length}/280 CHARS)
            </span>
            <button
              type="button"
              onClick={handleCopySample}
              className="inline-flex items-center gap-1 border border-[#0a0a0a] bg-white px-2 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy reply'}
            </button>
          </div>
          <pre className="overflow-x-auto border border-[#0a0a0a] bg-white p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
            {sampleXReply}
          </pre>
          <p className="mt-2 font-mono text-[11px] text-[#71717a]">
            Priority order: Belief IR version → Top 3 worldview affinities → Highest-magnitude values → Cognitive operators → Optional diagnostic phrase. Zero URLs, zero images, zero threads.
          </p>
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
          <div className="font-mono text-[10px] uppercase text-[#71717a]">X Approval &amp; Policy</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Ready-to-submit developer use-case description is documented in <code className="font-mono">docs/x-bot-application.md</code>. Live posting stays locked until written approval is obtained.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Cost &amp; Rate Controls</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Hard $5.00 X API spend cap (<code className="font-mono">X_API_BUDGET_CENTS=500</code>), 3 replies/user/day limit, parent-post deduplication in D1, and zero profile or thread lookups.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Profile Link</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Canonical domain: <code className="font-mono text-[#0a0a0a]">dogmaticon.org</code> (placed in account bio, never in automated reply text).
          </p>
        </div>
      </section>
    </div>
  );
}
