import { useState } from 'react';
import { ArrowRight, Check, Link2 } from 'lucide-react';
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
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const copyShareLink = (slug: string) => {
    const url = `${window.location.origin}/s/${slug}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 1800);
  };

  const applyFilter = (next: FilterId) => {
    setFilter(next);
    try {
      const qs = next === 'all' ? '/cases' : `/cases?filter=${next}`;
      window.history.replaceState({}, '', qs);
    } catch {
      // Ignore
    }
  };

  const orderedCases = [
    ...EDITORIAL_CASES.filter((c) => Boolean(c.plateImage)),
    ...EDITORIAL_CASES.filter((c) => !c.plateImage),
  ];

  const visibleCases = filter === 'all'
    ? orderedCases
    : orderedCases.filter((c) => c.category === filter);

  return (
    <div className="mx-auto w-full max-w-5xl py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e4e4e7] pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
            Cases
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52525b]">
            Core examples expose the hidden premise inside everyday claims. Premise swaps hold the same reasoning structure constant and transplant it into another worldview.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-sm border border-[#e4e4e7] bg-white p-0.5">
          {(
            [
              { id: 'all', label: `All (${EDITORIAL_CASES.length})` },
              { id: 'core', label: 'Core' },
              { id: 'cross-pollination', label: 'Premise swaps' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => applyFilter(tab.id)}
              className={`rounded-xs px-3 py-1.5 text-xs font-medium transition ${
                filter === tab.id
                  ? 'bg-[#0a0a0a] text-white'
                  : 'text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#0a0a0a]'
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
            {/* Plate or Typographic Specimen Card */}
            <div className="md:col-span-4">
              <a
                href={`/s/${c.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  onNavigate(`/s/${c.slug}`);
                }}
                className="block border border-[#e4e4e7] bg-white p-3 hover:border-[#0a0a0a]"
              >
                {c.plateImage ? (
                  <>
                    <img
                      src={c.plateImage}
                      alt={c.plateCaption || c.headline}
                      className="aspect-[3/2] w-full bg-white object-contain"
                    />
                    {c.plateCaption && (
                      <div className="mt-2 border-t border-[#e4e4e7] pt-1.5 font-mono text-[10px] text-[#71717a]">
                        {c.plateCaption}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex aspect-[3/2] flex-col justify-between bg-[#fafafa] p-3.5">
                    <p className="line-clamp-4 font-reading text-sm leading-relaxed text-[#0a0a0a]">
                      “{c.sourceText}”
                    </p>
                    <div className="border-t border-[#e4e4e7] pt-2 font-mono text-[10px] text-[#71717a]">
                      {c.sourceAuthor} · {c.transform.targetLens}
                    </div>
                  </div>
                )}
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

                <div className="mt-2.5 border-l-2 border-[#0044cc] bg-[#fafafa] px-3 py-2 text-sm text-[#18181b]">
                  <span className="mr-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#0044cc]">
                    {c.transform.targetLens}:
                  </span>
                  “{c.transform.transformedText}”
                </div>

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
                <span className="text-xs italic text-[#3f3f46]">“{c.transform.verdict || c.ir.verdict}”</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => copyShareLink(c.slug)}
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#52525b] hover:text-[#0a0a0a]"
                    title={`Copy shareable link /s/${c.slug}`}
                  >
                    {copiedSlug === c.slug ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0044cc]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        Share link
                      </>
                    )}
                  </button>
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
