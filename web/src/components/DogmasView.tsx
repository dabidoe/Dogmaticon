import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { CANONICAL_VALUE_MAP, CANONICAL_VALUES, WORLDVIEWS } from '../../shared/worldviews.js';
import { OPERATOR_MAP } from '../../shared/schema.js';
import { EDITORIAL_CASES } from '../content/cases';
import { getPlainOperator, getPlainValueExplainer } from '../lib/plainTerms';

type DogmaCategory = 'all' | 'classical' | 'political' | 'modern' | 'spiritual' | 'critical';

const DOGMA_CATEGORIES: Array<{ id: DogmaCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'classical', label: 'Classical' },
  { id: 'political', label: 'Political' },
  { id: 'modern', label: 'Modern' },
  { id: 'spiritual', label: 'Spiritual & Ethical' },
  { id: 'critical', label: 'Critical & Skeptical' },
];

const DOGMA_CATEGORY_BY_ID: Record<string, Exclude<DogmaCategory, 'all'>> = {
  stoicism: 'classical',
  epicureanism: 'classical',
  'virtue-ethics': 'classical',
  'classical-realism': 'classical',
  'honor-culture': 'classical',
  confucianism: 'classical',
  'liberal-constitutionalism': 'political',
  libertarianism: 'political',
  communitarianism: 'political',
  marxism: 'political',
  anarchism: 'political',
  realpolitik: 'political',
  populism: 'political',
  'civic-nationalism': 'political',
  traditionalism: 'political',
  'venture-capitalism': 'modern',
  'protestant-work-ethic': 'modern',
  utilitarianism: 'modern',
  pragmatism: 'modern',
  technocracy: 'modern',
  'institutional-legalism': 'modern',
  'deep-ecology': 'modern',
  'buddhist-detachment': 'spiritual',
  'agape-compassion': 'spiritual',
  taoism: 'spiritual',
  romanticism: 'spiritual',
  cynicism: 'critical',
  existentialism: 'critical',
  nihilism: 'critical',
  'analytic-rationalism': 'critical',
};

function cosineBetween(a: Record<string, number | undefined>, b: Record<string, number | undefined>): number {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const k of keys) {
    const va = Number(a[k] || 0);
    const vb = Number(b[k] || 0);
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export function DogmasView({
  focusId,
  onNavigate,
}: {
  focusId?: string | null;
  onNavigate: (path: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DogmaCategory>('all');
  const [filterValue, setFilterValue] = useState<string | null>(null);
  const [filterPolarity, setFilterPolarity] = useState<'all' | 'promote' | 'subordinate'>('all');

  useEffect(() => {
    if (!focusId) return;
    const el = document.getElementById(`dogma-${focusId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusId]);

  // Precompute deterministic neighbors & opposites for every dogma
  const relations = useMemo(() => {
    const map = new Map<
      string,
      {
        neighbors: Array<{ id: string; name: string; score: number }>;
        opposites: Array<{ id: string; name: string; score: number }>;
      }
    >();
    for (const wv of WORLDVIEWS) {
      const pairs = WORLDVIEWS.filter((other) => other.id !== wv.id).map((other) => ({
        id: other.id,
        name: other.name,
        score: cosineBetween(wv.values, other.values),
      }));
      const neighbors = pairs
        .filter((p) => p.score >= 0.25)
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);
      const opposites = pairs
        .filter((p) => p.score <= -0.25)
        .sort((a, b) => a.score - b.score)
        .slice(0, 2);
      map.set(wv.id, { neighbors, opposites });
    }
    return map;
  }, []);

  // Map each dogma to curated cases that echo it
  const casesByDogma = useMemo(() => {
    const map = new Map<string, Array<{ slug: string; label: string }>>();
    for (const c of EDITORIAL_CASES) {
      for (const m of c.worldviewMix?.matches || []) {
        if (m.rawScore < 0.25) continue;
        const list = map.get(m.id) || [];
        if (!list.some((item) => item.slug === c.slug)) {
          list.push({ slug: c.slug, label: c.sourceAuthor });
        }
        map.set(m.id, list);
      }
    }
    return map;
  }, []);

  const visibleDogmas = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORLDVIEWS.filter((wv) => {
      if (category !== 'all' && DOGMA_CATEGORY_BY_ID[wv.id] !== category) {
        return false;
      }
      if (filterValue) {
        const weight = (wv.values as Record<string, number | undefined>)[filterValue];
        if (weight === undefined) return false;
        if (filterPolarity === 'promote' && weight <= 0) return false;
        if (filterPolarity === 'subordinate' && weight >= 0) return false;
      }
      if (!q) return true;
      const hay = [
        wv.name,
        wv.shortName,
        wv.tagline,
        ...wv.axioms,
        ...Object.keys(wv.values),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, category, filterValue, filterPolarity]);

  const jumpToDogma = (id: string) => {
    setQuery('');
    setCategory('all');
    setFilterValue(null);
    setFilterPolarity('all');
    onNavigate(`/dogmas/${id}`);
    setTimeout(() => {
      document.getElementById(`dogma-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  return (
    <div className="mx-auto w-full max-w-5xl py-10">
      <header className="border-b border-[#e4e4e7] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#0a0a0a] sm:text-4xl">
              Dogma Catalog
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52525b]">
              An anatomical glossary of {WORLDVIEWS.length} base belief systems — broken down by their load-bearing premises, what they prize and push down, and their sharpest philosophical opposites.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#a1a1aa]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dogmas or premises…"
              className="w-full rounded-sm border border-[#d4d4d8] bg-white py-1.5 pr-7 pl-8 text-xs text-[#0a0a0a] placeholder:text-[#a1a1aa] focus:border-[#0a0a0a] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-[#71717a] hover:text-[#0a0a0a]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          {DOGMA_CATEGORIES.map((cat) => {
            const count =
              cat.id === 'all'
                ? WORLDVIEWS.length
                : WORLDVIEWS.filter((w) => DOGMA_CATEGORY_BY_ID[w.id] === cat.id).length;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-[#0a0a0a] text-white'
                    : 'bg-[#f4f4f5] text-[#52525b] hover:bg-[#e4e4e7] hover:text-[#0a0a0a]'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Filter by Value */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#71717a]">Filter by value:</span>
          {CANONICAL_VALUES.map((v) => {
            const active = filterValue === v.key;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => {
                  if (active) {
                    setFilterValue(null);
                    setFilterPolarity('all');
                  } else {
                    setFilterValue(v.key);
                    setFilterPolarity('all');
                  }
                }}
                className={`rounded-sm border px-2 py-0.5 text-xs transition ${
                  active
                    ? 'border-[#0a0a0a] bg-[#0a0a0a] font-medium text-white'
                    : 'border-[#e4e4e7] bg-white text-[#52525b] hover:border-[#a1a1aa] hover:text-[#0a0a0a]'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>

        {filterValue && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#71717a]">
              Showing dogmas engaging <strong className="text-[#0a0a0a]">{CANONICAL_VALUE_MAP[filterValue]?.label}</strong>:
            </span>
            {(['all', 'promote', 'subordinate'] as const).map((pol) => (
              <button
                key={pol}
                type="button"
                onClick={() => setFilterPolarity(pol)}
                className={`rounded-sm px-2 py-0.5 font-medium transition ${
                  filterPolarity === pol
                    ? pol === 'promote'
                      ? 'bg-emerald-700 text-white'
                      : pol === 'subordinate'
                        ? 'bg-rose-700 text-white'
                        : 'bg-[#0a0a0a] text-white'
                    : 'bg-[#f4f4f5] text-[#52525b] hover:text-[#0a0a0a]'
                }`}
              >
                {pol === 'all' ? 'Either' : pol === 'promote' ? '↑ Prizes' : '↓ Pushes down'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setFilterValue(null);
                setFilterPolarity('all');
              }}
              className="ml-1 text-[#0044cc] hover:underline"
            >
              Reset
            </button>
          </div>
        )}
      </header>

      {visibleDogmas.length > 0 ? (
        <div className="mt-6 space-y-5">
          {visibleDogmas.map((wv) => {
            const entries = Object.entries(wv.values) as Array<[string, number]>;
            const prized = entries.filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]);
            const pushedDown = entries.filter(([, w]) => w < 0).sort((a, b) => a[1] - b[1]);
            const rel = relations.get(wv.id);
            const relatedCases = casesByDogma.get(wv.id) || [];
            const isFocused = focusId === wv.id;

            return (
              <article
                key={wv.id}
                id={`dogma-${wv.id}`}
                className={`scroll-mt-24 rounded-sm border bg-white transition ${
                  isFocused ? 'border-[#0044cc] ring-1 ring-[#0044cc]' : 'border-[#e4e4e7]'
                }`}
              >
                {/* Main 2-column specimen layout: Illustration plate + Dogma details */}
                <div className="grid md:grid-cols-12">
                  {/* Left: Editorial spot illustration plate */}
                  <div className="flex flex-col items-center justify-between border-b border-[#f4f4f5] bg-white p-5 md:col-span-3 md:border-b-0 md:border-r">
                    <div className="flex w-full items-center justify-center">
                      <img
                        src={`/images/dogmas/${wv.id}.webp`}
                        alt={wv.name}
                        loading="lazy"
                        className="aspect-square w-full max-w-[176px] object-contain"
                      />
                    </div>
                    <div className="mt-3 w-full border-t border-[#f4f4f5] pt-2 text-center font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717a]">
                      {DOGMA_CATEGORY_BY_ID[wv.id] || 'dogma'}
                    </div>
                  </div>

                  {/* Right: Title, operators, premises, and values */}
                  <div className="flex flex-col md:col-span-9">
                    <div className="border-b border-[#f4f4f5] bg-[#fafafa]/70 px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                          {wv.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {wv.operators.map((op) => {
                            const plain = getPlainOperator(op, OPERATOR_MAP[op]?.label, OPERATOR_MAP[op]?.shortDesc);
                            return (
                              <span key={op} className="analysis-term relative inline-flex">
                                <span className="cursor-help rounded-sm border border-[#e4e4e7] bg-white px-2 py-0.5 text-[11px] text-[#52525b]">
                                  {plain.label}
                                </span>
                                <span role="tooltip" className="analysis-definition" data-open="false">
                                  <span className="block text-[12px] leading-[1.45] text-[#18181b]">
                                    {plain.explainer}
                                  </span>
                                  <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                    Signature move · {plain.formalLabel} ({op})
                                  </span>
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#52525b]">{wv.tagline}</p>
                    </div>

                    {/* Body: Core Premises + Value Hierarchy */}
                    <div className="grid flex-1 gap-6 p-5 md:grid-cols-12">
                  <div className="md:col-span-6">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                      Core premises
                    </div>
                    <ul className="mt-2 space-y-2 text-sm leading-relaxed text-[#18181b]">
                      {wv.axioms.map((ax, i) => (
                        <li key={i} className="border-l-2 border-[#e4e4e7] pl-3">
                          {ax}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4 md:col-span-6">
                    {prized.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-800">
                          ↑ Prizes
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {prized.map(([key, weight]) => {
                            const pips = weight >= 0.8 ? 3 : weight >= 0.55 ? 2 : 1;
                            const label = CANONICAL_VALUE_MAP[key]?.label || key;
                            return (
                              <span key={key} className="analysis-term relative inline-flex">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFilterValue(key);
                                    setFilterPolarity('promote');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 bg-emerald-50/75 px-2 py-0.5 text-xs font-medium text-emerald-950 transition hover:border-emerald-500"
                                >
                                  <span>{label}</span>
                                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                                    {[1, 2, 3].map((dot) => (
                                      <span
                                        key={dot}
                                        className={`h-1 w-1 rounded-full ${
                                          dot <= pips ? 'bg-emerald-600' : 'bg-emerald-200'
                                        }`}
                                      />
                                    ))}
                                  </span>
                                </button>
                                <span role="tooltip" className="analysis-definition" data-open="false">
                                  <span className="block text-[12px] leading-[1.45] text-[#18181b]">
                                    {getPlainValueExplainer(key, CANONICAL_VALUE_MAP[key]?.desc)}
                                  </span>
                                  <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                    Click to filter dogmas that prize {label}
                                  </span>
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {pushedDown.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-rose-800">
                          ↓ Pushes down
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {pushedDown.map(([key, weight]) => {
                            const mag = Math.abs(weight);
                            const pips = mag >= 0.8 ? 3 : mag >= 0.55 ? 2 : 1;
                            const label = CANONICAL_VALUE_MAP[key]?.label || key;
                            return (
                              <span key={key} className="analysis-term relative inline-flex">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFilterValue(key);
                                    setFilterPolarity('subordinate');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-sm border border-rose-200 bg-rose-50/75 px-2 py-0.5 text-xs font-medium text-rose-950 transition hover:border-rose-500"
                                >
                                  <span>{label}</span>
                                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                                    {[1, 2, 3].map((dot) => (
                                      <span
                                        key={dot}
                                        className={`h-1 w-1 rounded-full ${
                                          dot <= pips ? 'bg-rose-600' : 'bg-rose-200'
                                        }`}
                                      />
                                    ))}
                                  </span>
                                </button>
                                <span role="tooltip" className="analysis-definition" data-open="false">
                                  <span className="block text-[12px] leading-[1.45] text-[#18181b]">
                                    {getPlainValueExplainer(key, CANONICAL_VALUE_MAP[key]?.desc)}
                                  </span>
                                  <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                    Click to filter dogmas that push down {label}
                                  </span>
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                  </div>
                </div>

                {/* Footer: Neighbors, Sharpest Opposites, Related Cases */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f4f4f5] bg-[#fafafa]/60 px-5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {rel && rel.neighbors.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[#71717a]">Closest to:</span>
                        {rel.neighbors.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => jumpToDogma(n.id)}
                            className="font-medium text-emerald-900 underline decoration-emerald-300 underline-offset-2 hover:decoration-emerald-700"
                          >
                            {n.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {rel && rel.opposites.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[#71717a]">Opposes:</span>
                        {rel.opposites.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => jumpToDogma(o.id)}
                            className="font-medium text-rose-900 underline decoration-rose-300 underline-offset-2 hover:decoration-rose-700"
                          >
                            {o.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {relatedCases.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#71717a]">Seen in:</span>
                      {relatedCases.slice(0, 2).map((rc) => (
                        <button
                          key={rc.slug}
                          type="button"
                          onClick={() => onNavigate(`/s/${rc.slug}`)}
                          className="inline-flex items-center gap-0.5 font-medium text-[#0044cc] hover:underline"
                        >
                          {rc.label}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="py-12 text-center text-sm text-[#71717a]">
          No dogmas match that filter.{' '}
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilterValue(null);
              setFilterPolarity('all');
            }}
            className="text-[#0044cc] hover:underline"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
