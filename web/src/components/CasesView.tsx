import { ArrowRight } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';

export function CasesView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl py-10">
      <header className="border-b border-[#0a0a0a] pb-6">
        <div className="font-mono text-[11px] text-[#71717a]">WORKED ARCHIVE</div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
          Cases
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
          Each case compiles a real passage into Belief IR, verifies verbatim spans, computes deterministic worldview fit, and substitutes one foundational premise to inspect where the argument holds or fractures.
        </p>
      </header>

      <div className="divide-y divide-[#e4e4e7]">
        {EDITORIAL_CASES.map((c) => (
          <article key={c.slug} className="grid gap-6 py-8 md:grid-cols-12">
            <div className="md:col-span-3">
              <div className="font-mono text-xs font-medium text-[#0a0a0a]">{c.issueNumber}</div>
              <div className="mt-1 text-xs text-[#71717a]">{c.sourceLabel}</div>
              <div className="mt-3 font-mono text-[11px] text-[#3f3f46]">
                <span className="line-through text-[#71717a]">{c.premiseFrom}</span>
                <span className="mx-1.5 text-[#0044cc]">→</span>
                <span className="font-medium text-[#0a0a0a]">{c.premiseTo}</span>
              </div>
            </div>

            <div className="md:col-span-9">
              <a
                href={`/s/${c.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  onNavigate(`/s/${c.slug}`);
                }}
                className="group block"
              >
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a] group-hover:text-[#0044cc]">
                  {c.headline}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">{c.dek}</p>
                <p className="mt-3 border-l-2 border-[#0a0a0a] pl-3 text-sm text-[#0a0a0a]">
                  “{c.sourceText}”
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs text-[#0044cc] group-hover:underline">
                  Inspect annotated spread
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </a>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-6 border-t border-[#e4e4e7] pt-8">
        <a
          href="/examine"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate('/examine');
          }}
          className="inline-flex items-center gap-2 bg-[#0a0a0a] px-4 py-2 text-xs font-medium text-white hover:bg-[#0044cc]"
        >
          Compile your own passage
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
