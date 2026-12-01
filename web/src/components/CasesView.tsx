import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { EDITORIAL_CASES, type CaseCategory } from '../content/cases';

type FilterId = 'all' | CaseCategory;

function initialFilter(): FilterId {
  try {
    const f = new URLSearchParams(window.location.search).get('filter');
    if (f === 'core' || f === 'cross-pollination') return f;
  } catch {
    // Ignore
  }
  return 'all';
}

export function CasesView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [filter, setFilter] = useState<FilterId>(() => initialFilter());

  const applyFilter = (next: FilterId) => {
    setFilter(next);
    try {
      const qs = next === 'all' ? '/cases' : `/cases?filter=${next}`;
      window.history.replaceState({}, '', qs);
    } catch {
      // Ignore
    }
  };

  const visibleCases = filter === 'all'
    ? EDITORIAL_CASES
    : EDITORIAL_CASES.filter((c) => c.category === filter);

  return (
    <div className="mx-auto w-full max-w-6xl py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0a0a0a] pb-6">
        <div>
          <div className="font-mono text-[11px] text-[#71717a]">WORKED ARCHIVE</div>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
            Cases
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
            Core decompositions expose the hidden premise inside everyday claims. Cross-pollinations hold the same reasoning machinery constant and transplant it into an unexpected worldview.
          </p>
        </div>

        <div className="flex items-center border border-[#0a0a0a] bg-white">
          {(
            [
              { id: 'all', label: `All (${EDITORIAL_CASES.length})` },
              { id: 'core', label: 'Core' },
              { id: 'cross-pollination', label: 'Cross-Pollination' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => applyFilter(tab.id)}
              className={`px-3 py-1.5 font-mono text-xs transition ${
                filter === tab.id
                  ? 'bg-[#0a0a0a] text-white'
                  : 'text-[#3f3f46] hover:bg-[#f4f4f5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="divide-y divide-[#e4e4e7]">
        {visibleCases.map((c) => (
          <article key={c.slug} className="grid gap-6 py-8 md:grid-cols-12">
            {/* Deadpan Engineering Plate */}
            <div className="md:col-span-4">
              <a
                href={`/s/${c.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  onNavigate(`/s/${c.slug}`);
                }}
                className="block border border-[#e4e4e7] bg-white p-2 hover:border-[#0a0a0a]"
              >
                <img
                  src={c.plateImage}
                  alt={c.plateCaption}
                  className="aspect-[3/2] w-full bg-white object-contain"
                />
                <div className="mt-2 border-t border-[#e4e4e7] pt-1.5 font-mono text-[10px] text-[#71717a]">
                  {c.plateCaption}
                </div>
              </a>
            </div>

            <div className="flex flex-col justify-between md:col-span-8">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#71717a]">
                  <span className="bg-[#f4f4f5] px-1.5 py-0.5 font-medium text-[#0a0a0a]">
                    {c.issueNumber}
                  </span>
                  <span className="uppercase">
                    {c.category === 'core' ? 'Core Decomposition' : 'Cross-Pollination'}
                  </span>
                  <span>/</span>
                  <span>{c.sourceLabel}</span>
                </div>

                <a
                  href={`/s/${c.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    onNavigate(`/s/${c.slug}`);
                  }}
                  className="group mt-2 block"
                >
                  <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a] group-hover:text-[#0044cc]">
                    {c.headline}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3f3f46]">{c.dek}</p>
                </a>

                <p className="mt-3 border-l-2 border-[#0a0a0a] pl-3 text-sm text-[#0a0a0a]">
                  “{c.sourceText}”
                </p>

                {/* Quantified worldview mix */}
                <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  {c.worldviewMix.matches.map((m) => (
                    <a
                      key={m.id}
                      href={`/method#wv-${m.id}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                        e.preventDefault();
                        onNavigate(`/method#wv-${m.id}`);
                      }}
                      className="border border-[#e4e4e7] bg-[#f4f4f5] px-2 py-0.5 text-[#0a0a0a] hover:border-[#0044cc] hover:text-[#0044cc]"
                    >
                      {m.percent}% {m.name}
                    </a>
                  ))}
                  <span className="text-[#71717a]">·</span>
                  <span className="text-[#3f3f46]">
                    <span className="line-through text-[#71717a]">{c.premiseFrom}</span>
                    <span className="mx-1 text-[#0044cc]">→</span>
                    <span className="font-medium text-[#0a0a0a]">{c.premiseTo}</span>
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4e7] pt-3">
                <span className="text-xs italic text-[#3f3f46]">“{c.ir.verdict}”</span>
                <a
                  href={`/s/${c.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    onNavigate(`/s/${c.slug}`);
                  }}
                  className="inline-flex items-center gap-1 font-mono text-xs text-[#0044cc] hover:underline"
                >
                  Inspect full spread
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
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
          Analyze your own passage
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
