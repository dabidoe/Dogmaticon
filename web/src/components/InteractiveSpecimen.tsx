import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { scoreWorldviewMix } from '../../shared/beliefIr.js';
import { OPERATOR_MAP, verifyQuoteSpan } from '../../shared/schema.js';
import type { EditorialCase, SpanPair } from '../content/cases';
import type { WorldviewMix } from '../lib/types';

function renderHighlightedText(
  text: string,
  pairs: SpanPair[],
  mode: 'original' | 'swapped',
  activePairId: string | null,
  onSelect: (id: string) => void,
) {
  const codepoints = [...text];
  const hits: Array<{ start: number; end: number; id: string }> = [];

  for (const pair of pairs) {
    const phrase = mode === 'original' ? pair.originalPhrase : pair.rewritePhrase;
    if (!phrase) continue;
    const span = verifyQuoteSpan(text, phrase);
    if (!span?.verified || span.start == null || span.end == null) continue;
    const overlaps = hits.some((h) => span.start < h.end && span.end > h.start);
    if (!overlaps) hits.push({ start: span.start, end: span.end, id: pair.id });
  }
  hits.sort((a, b) => a.start - b.start);

  if (!hits.length) return <span>{text}</span>;

  const nodes = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start > cursor) {
      nodes.push(<span key={`t-${cursor}`}>{codepoints.slice(cursor, hit.start).join('')}</span>);
    }
    const isActive = activePairId === hit.id;
    const cls = mode === 'original'
      ? `span-verbatim cursor-pointer ${isActive ? 'span-verbatim-active' : ''}`
      : `span-rewrite cursor-pointer ${isActive ? 'span-rewrite-active' : ''}`;
    nodes.push(
      <span
        key={`h-${hit.id}`}
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        onMouseEnter={() => onSelect(hit.id)}
        onClick={() => onSelect(hit.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(hit.id);
          }
        }}
        className={`${cls} inline`}
      >
        {codepoints.slice(hit.start, hit.end).join('')}
      </span>,
    );
    cursor = hit.end;
  }
  if (cursor < codepoints.length) {
    nodes.push(<span key="t-end">{codepoints.slice(cursor).join('')}</span>);
  }
  return <>{nodes}</>;
}

export function InteractiveSpecimen({
  cases,
  onNavigate,
}: {
  cases: EditorialCase[];
  onNavigate: (path: string) => void;
}) {
  const [selectedSlug, setSelectedSlug] = useState(cases[0]?.slug || '');
  const [mode, setMode] = useState<'original' | 'swapped'>('original');
  const [activePairId, setActivePairId] = useState<string | null>(cases[0]?.spanPairs[0]?.id || null);
  const [excludedKeys, setExcludedKeys] = useState<string[]>([]);

  const activeCase = cases.find((c) => c.slug === selectedSlug) || cases[0];

  const selectCase = (c: EditorialCase) => {
    setSelectedSlug(c.slug);
    setMode('original');
    setActivePairId(c.spanPairs[0]?.id || null);
    setExcludedKeys([]);
  };

  const liveMix = useMemo<WorldviewMix | null>(() => {
    if (!activeCase) return null;
    if (!excludedKeys.length) return activeCase.worldviewMix;
    const filteredIr = {
      ...activeCase.ir,
      values: activeCase.ir.values.filter((v) => !excludedKeys.includes(v.key)),
    };
    return scoreWorldviewMix(filteredIr) as unknown as WorldviewMix;
  }, [activeCase, excludedKeys]);

  if (!activeCase) return null;

  const activePair = activeCase.spanPairs.find((p) => p.id === activePairId) || activeCase.spanPairs[0] || null;
  const activeOpMeta = activePair ? OPERATOR_MAP[activePair.operator] : null;
  const attribution = activeCase.sourceAuthor && activeCase.sourceAuthor !== activeCase.sourceLabel
    ? `${activeCase.sourceAuthor} · ${activeCase.sourceLabel}`
    : (activeCase.sourceAuthor || activeCase.sourceLabel);

  const toggleValue = (key: string) => {
    setExcludedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const navClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <section className="border-b border-[#e4e4e7] py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Try a live specimen
          </h2>
          <p className="mt-1 text-sm text-[#52525b]">
            Hover underlined phrases to trace reasoning moves, flip the underlying premise, or toggle value signals to recompute alignment live.
          </p>
        </div>
        <a
          href="/cases"
          onClick={navClick('/cases')}
          className="text-sm font-medium text-[#0044cc] hover:underline"
        >
          All {cases.length === 3 ? '6' : cases.length} cases →
        </a>
      </div>

      {/* Specimen Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {cases.map((c) => {
          const active = c.slug === activeCase.slug;
          const shortTitle = c.slug === 'dichotomy-of-control'
            ? 'Marcus Aurelius · Meditations'
            : c.slug === 'software-terms'
              ? 'Software Terms of Service'
              : c.sourceLabel;
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => selectCase(c)}
              className={`rounded-sm border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-[#0a0a0a] bg-[#0a0a0a] text-white'
                  : 'border-[#e4e4e7] bg-white text-[#52525b] hover:border-[#0a0a0a] hover:text-[#0a0a0a]'
              }`}
            >
              {shortTitle}
            </button>
          );
        })}
      </div>

      {/* Interactive Two-Column Workbench */}
      <div className="mt-4 grid border border-[#e4e4e7] bg-white lg:grid-cols-12">
        {/* Left: Annotated Passage + Premises */}
        <div className="flex flex-col justify-between border-b border-[#e4e4e7] p-6 lg:col-span-7 lg:border-b-0 lg:border-r">
          <div>
            {/* Original vs Swapped Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-sm border border-[#e4e4e7] bg-[#fafafa] p-0.5">
                <button
                  type="button"
                  onClick={() => setMode('original')}
                  className={`rounded-xs px-2.5 py-1 text-xs font-medium transition ${
                    mode === 'original'
                      ? 'bg-[#0a0a0a] text-white'
                      : 'text-[#52525b] hover:text-[#0a0a0a]'
                  }`}
                >
                  Original passage
                </button>
                <button
                  type="button"
                  onClick={() => setMode('swapped')}
                  className={`rounded-xs px-2.5 py-1 text-xs font-medium transition ${
                    mode === 'swapped'
                      ? 'bg-[#0044cc] text-white'
                      : 'text-[#52525b] hover:text-[#0a0a0a]'
                  }`}
                >
                  Swapped → {activeCase.transform.targetLens}
                </button>
              </div>

              <span className="text-xs text-[#71717a]">
                Click or hover underlined text
              </span>
            </div>

            {/* Passage Display */}
            <div className="mt-5">
              <blockquote className="text-xl leading-relaxed text-[#0a0a0a] sm:text-[22px] sm:leading-[1.5]">
                “
                {renderHighlightedText(
                  mode === 'original' ? activeCase.sourceText : activeCase.transform.transformedText,
                  activeCase.spanPairs,
                  mode,
                  activePair?.id || null,
                  (id) => setActivePairId(id),
                )}
                ”
              </blockquote>
              <div className="mt-3 text-xs text-[#71717a]">
                {mode === 'original'
                  ? `— ${attribution}`
                  : `— Same reasoning moves, rewritten under ${activeCase.transform.targetLens}`}
              </div>
            </div>

            {/* Active Reasoning Move Trace */}
            {activePair && (
              <div className="mt-5 rounded-sm border border-[#e4e4e7] bg-[#fafafa] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#0a0a0a]">
                      {activeOpMeta?.label || activePair.operator}
                    </span>
                    <span className="text-xs text-[#71717a]">
                      {activeOpMeta?.shortDesc}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {activeCase.spanPairs.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePairId(p.id)}
                        className={`h-5 w-5 rounded-xs text-[11px] font-medium tabular-nums transition ${
                          p.id === activePair.id
                            ? 'bg-[#0a0a0a] text-white'
                            : 'border border-[#e4e4e7] bg-white text-[#52525b] hover:border-[#0a0a0a]'
                        }`}
                        aria-label={`Inspect move ${idx + 1}`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
                  {activePair.note}
                </p>
              </div>
            )}

            {/* Premises: Explicit vs Inferred */}
            <div className="mt-6 border-t border-[#f4f4f5] pt-5">
              <h3 className="text-xs font-semibold text-[#52525b]">
                Premises separated by evidence
              </h3>
              <ul className="mt-3 space-y-2.5">
                {activeCase.ir.axioms.slice(0, 4).map((ax) => {
                  const isVerbatim = Boolean(ax.span?.verified);
                  const isExplicit = ax.provenance === 'explicit_in_text';
                  const tierLabel = isVerbatim ? 'Verbatim' : isExplicit ? 'Explicit' : 'Inferred';
                  const tierCls = isVerbatim
                    ? 'border-[#d4d4d8] bg-[#f4f4f5] text-[#0a0a0a]'
                    : 'border-[#e4e4e7] bg-white text-[#71717a]';
                  return (
                    <li key={ax.id} className="flex items-start gap-2.5 text-sm leading-snug text-[#27272a]">
                      <span className={`mt-0.5 shrink-0 rounded-xs border px-1.5 py-0.5 text-[11px] font-medium ${tierCls}`}>
                        {tierLabel}
                      </span>
                      <span>{ax.claim}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-[#f4f4f5] pt-4 text-xs">
            <a
              href={`/s/${activeCase.slug}`}
              onClick={navClick(`/s/${activeCase.slug}`)}
              className="inline-flex items-center gap-1 font-medium text-[#0044cc] hover:underline"
            >
              Open full spread
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={`/examine?from=${activeCase.slug}`}
              onClick={navClick(`/examine?from=${activeCase.slug}`)}
              className="text-[#52525b] hover:text-[#0a0a0a] hover:underline"
            >
              Try a custom premise swap →
            </a>
          </div>
        </div>

        {/* Right: Interactive Deterministic Math + Premise Flip */}
        <div className="flex flex-col justify-between bg-[#fafafa] p-6 lg:col-span-5">
          <div className="space-y-6">
            {/* Compact Illustration + Premise Flip */}
            <div className="flex items-start gap-4 border-b border-[#e4e4e7] pb-5">
              <img
                src={activeCase.plateImage}
                alt={activeCase.headline}
                className="h-20 w-28 shrink-0 border border-[#e4e4e7] bg-white object-contain p-1.5"
              />
              <div className="min-w-0 text-xs">
                <div className="font-medium text-[#52525b]">Premise swapped</div>
                <div className="mt-1 text-[#71717a] line-through">{activeCase.premiseFrom}</div>
                <div className="mt-0.5 font-medium text-[#0a0a0a]">→ {activeCase.premiseTo}</div>
              </div>
            </div>

            {/* Interactive Value Signals */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#52525b]">
                  Value signals (click to perturb)
                </h3>
                {excludedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExcludedKeys([])}
                    className="inline-flex items-center gap-1 text-xs text-[#0044cc] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {activeCase.ir.values.map((v) => {
                  const excluded = excludedKeys.includes(v.key);
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => toggleValue(v.key)}
                      aria-pressed={!excluded}
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-xs transition ${
                        excluded
                          ? 'border-[#e4e4e7] bg-transparent text-[#a1a1aa] line-through'
                          : v.polarity === 'promote'
                            ? 'border-[#d4d4d8] bg-white text-[#0a0a0a] hover:border-[#0a0a0a]'
                            : 'border-[#e4e4e7] bg-[#f4f4f5] text-[#52525b] hover:border-[#0a0a0a] hover:text-[#0a0a0a]'
                      }`}
                    >
                      <span>{v.polarity === 'promote' ? '↑' : '↓'}</span>
                      <span>{v.label}</span>
                      <span className="font-mono text-[10px] text-[#71717a] tabular-nums">
                        {v.weight.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Recomputed Worldview Alignment */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#52525b]">
                  Worldview alignment
                </h3>
                <span className="text-[11px] text-[#71717a]">
                  {excludedKeys.length > 0 ? 'Recomputed live' : 'Deterministic vector fit'}
                </span>
              </div>

              {liveMix && liveMix.matches.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {liveMix.matches.slice(0, 3).map((m) => (
                    <div key={m.id} className="text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <a
                          href={`/method#wv-${m.id}`}
                          onClick={navClick(`/method#wv-${m.id}`)}
                          className="font-medium text-[#0a0a0a] hover:text-[#0044cc]"
                        >
                          {m.name}
                        </a>
                        <span className="font-mono text-[11px] text-[#52525b] tabular-nums">
                          <strong className="text-[#0a0a0a]">{m.percent}%</strong> · fit {m.rawScore.toFixed(2)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full bg-[#e4e4e7]">
                        <div
                          className="h-full bg-[#0a0a0a] transition-all duration-200"
                          style={{ width: `${Math.min(100, Math.round(m.rawScore * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#71717a]">
                  Below the 0.18 alignment floor — the scorer abstains rather than guessing.
                </p>
              )}
            </div>
          </div>

          {/* Where the seam shows */}
          <div className="mt-6 border-l-2 border-[#0044cc] pl-3 text-xs leading-relaxed text-[#3f3f46]">
            <div className="font-medium text-[#0044cc]">Where the seam shows</div>
            <p className="mt-1 italic">{activeCase.seamNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
