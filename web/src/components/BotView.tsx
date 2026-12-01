import { ArrowRight } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';

export function BotView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const eulaCase = EDITORIAL_CASES[0];

  return (
    <div className="mx-auto w-full max-w-5xl py-10">
      <header className="border-b border-[#0a0a0a] pb-6">
        <div className="font-mono text-[11px] text-[#71717a]">@DOGMATICON · X INTERFACE</div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
          Two commands. Public receipts.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
          Reply to any public post on X and mention <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-[#0a0a0a]">@dogmaticon</code>. Every bot reply fits within 280 characters and links to a public annotated receipt on this site so anyone can audit the Belief IR or substitute another premise.
        </p>
      </header>

      <section className="grid gap-8 border-b border-[#e4e4e7] py-8 md:grid-cols-2">
        <div>
          <div className="font-mono text-[11px] text-[#71717a]">COMMAND 01 / DEFAULT</div>
          <h2 className="mt-1 font-mono text-xl font-semibold text-[#0a0a0a]">@dogmaticon</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
            A bare mention compiles the parent post into Belief IR, scores it against 13 calibrated worldview models, names the hidden premise, and replies with a public receipt link.
          </p>
          <pre className="mt-4 overflow-x-auto border border-[#e4e4e7] bg-[#f4f4f5] p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
{`This post is:
47% Founder / VC · 27% Libertarian · 26% Work Ethic
Hidden axiom: Unrealized potential is a moral failure.
— Calvinism with a standing desk.
Receipts: dogmaticon.davebaereastridge.workers.dev/s/slow-tax`}
          </pre>
        </div>

        <div>
          <div className="font-mono text-[11px] text-[#0044cc]">COMMAND 02 / PREMISE SUBSTITUTION</div>
          <h2 className="mt-1 font-mono text-xl font-semibold text-[#0a0a0a]">
            @dogmaticon &lt;target&gt;
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
            Add any worldview, institution, or interpretive lens after the mention. Dogmaticon holds the speaker’s cognitive operators constant while substituting the underlying axioms.
          </p>
          <pre className="mt-4 overflow-x-auto border border-[#e4e4e7] bg-[#f4f4f5] p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
            {eulaCase.compactReply}
          </pre>
        </div>
      </section>

      <section className="grid gap-6 py-8 text-sm md:grid-cols-3">
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Visibility</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Web drafts created in Examine stay <strong className="text-[#0a0a0a]">private</strong> by default. Bot replies on X are <strong className="text-[#0a0a0a]">public</strong> so anyone reading the thread can inspect the receipt.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Rate &amp; Safety Guards</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Viral parent posts are cached in D1 (zero duplicate LLM spend), handles are capped at 3 replies/day, and Jev screens transform instructions for prompt injection before calling Muse.
          </p>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[#71717a]">Run Directly</div>
          <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">
            Paste any X link or screenshot into Examine to compile the Belief IR and generate the same ≤280-char reply locally.
          </p>
          <a
            href="/examine"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              onNavigate('/examine');
            }}
            className="mt-2 inline-flex items-center gap-1 font-mono text-xs text-[#0044cc] hover:underline"
          >
            Open Examine
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>
    </div>
  );
}
