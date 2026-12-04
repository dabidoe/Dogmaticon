import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';
import { fetchGallery } from '../lib/api';
import { formatFitBand, getPlainValueExplainer } from '../lib/plainTerms';
import type { BeliefValue, DogmaticonRecord, WorldviewMatch } from '../lib/types';
import { verifyQuoteSpan } from '../../shared/schema.js';
import { CANONICAL_VALUE_MAP, WORLDVIEWS } from '../../shared/worldviews.js';

interface TargetDogmaProfile {
  id: string;
  name: string;
  tagline: string;
  values: Array<{ key: string; label: string; polarity: 'promote' | 'subordinate'; weight: number }>;
}

interface ResolvedSwapOption {
  targetLens: string;
  premiseTo: string | null;
  transformedText: string;
  dogma: TargetDogmaProfile | null;
  plateImage?: string | null;
}

const SOURCE_PORTRAIT_BY_SLUG: Record<string, string> = {
  'unexamined-life': '/images/portraits/socrates.webp',
  'feared-than-loved': '/images/portraits/machiavelli.webp',
  'butcher-brewer-baker': '/images/portraits/adam-smith.webp',
  'power-concedes-nothing': '/images/portraits/frederick-douglass.webp',
};

interface IndexEntry {
  slug: string;
  title: string;
  sourceLabel: string;
  sourcePortrait?: string | null;
  sourceText: string;
  hiddenPremise: string | null;
  premiseFrom: string | null;
  swapOptions: ResolvedSwapOption[];
  compositionSummary: string | null;
  worldviews: WorldviewMatch[];
  sharpestFoil: { id: string; name: string; tagline: string } | null;
  values: BeliefValue[];
  isCommunity: boolean;
}

const SWAP_LENS_TO_DOGMA_ID: Record<string, string> = {
  'founder / vc': 'venture-capitalism',
  'corporate hr': 'institutional-legalism',
  'marxist manifesto': 'marxism',
  'quiet quitter': 'cynicism',
  'civic solidarity': 'communitarianism',
  'agape lens': 'agape-compassion',
  'agape': 'agape-compassion',
  'stoicism': 'stoicism',
  'epicureanism': 'epicureanism',
  'realpolitik': 'realpolitik',
};

function resolveSwapDogma(swapLabel: string | null): TargetDogmaProfile | null {
  if (!swapLabel) return null;
  const norm = swapLabel.trim().toLowerCase();
  const mappedId = SWAP_LENS_TO_DOGMA_ID[norm];
  const wv =
    (mappedId ? WORLDVIEWS.find((w) => w.id === mappedId) : null) ||
    WORLDVIEWS.find(
      (w) =>
        w.id === norm ||
        w.name.toLowerCase() === norm ||
        w.shortName.toLowerCase() === norm ||
        norm.includes(w.shortName.toLowerCase()),
    );
  if (!wv) return null;

  const values = (Object.entries(wv.values) as Array<[string, number]>)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 5)
    .map(([key, w]) => ({
      key,
      label: CANONICAL_VALUE_MAP[key]?.label || key,
      polarity: (w >= 0 ? 'promote' : 'subordinate') as 'promote' | 'subordinate',
      weight: Math.abs(w),
    }));

  return {
    id: wv.id,
    name: wv.name,
    tagline: wv.tagline,
    values,
  };
}

function trimSnippet(str: string, max = 340): string {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Render the quote cleanly without inline badge clutter.
 * Analyzed phrases get a subtle colored underline; hovering or clicking a phrase
 * (or hovering a value pill below) lights it up and reveals its tag cleanly.
 */
function renderDynamicAnnotatedText(
  text: string,
  values: BeliefValue[],
  activeKey: string | null,
  onSelectKey: (key: string | null) => void,
) {
  const codepoints = [...text];
  const hits: Array<{
    start: number;
    end: number;
    value: BeliefValue;
  }> = [];

  const ordered = activeKey
    ? [
        ...values.filter((v) => v.key === activeKey),
        ...values.filter((v) => v.key !== activeKey),
      ]
    : values;

  for (const v of ordered) {
    const span =
      v.span?.verified && v.span.start != null && v.span.end != null
        ? v.span
        : v.quote
          ? verifyQuoteSpan(text, v.quote)
          : null;
    if (!span?.verified || span.start == null || span.end == null) continue;
    if (span.end > codepoints.length) continue;
    const overlaps = hits.some((h) => span.start! < h.end && span.end! > h.start);
    if (!overlaps) {
      hits.push({ start: span.start, end: span.end, value: v });
    }
  }

  hits.sort((a, b) => a.start - b.start);
  if (!hits.length) return <>{text}</>;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start > cursor) {
      nodes.push(<span key={`t-${cursor}`}>{codepoints.slice(cursor, hit.start).join('')}</span>);
    }
    const isPromote = hit.value.polarity === 'promote';
    const isActive = activeKey === hit.value.key;
    const snippet = codepoints.slice(hit.start, hit.end).join('');
    nodes.push(
      <span
        key={`v-${hit.value.key}-${hit.start}`}
        role="button"
        tabIndex={0}
        onMouseEnter={() => onSelectKey(hit.value.key)}
        onMouseLeave={() => onSelectKey(null)}
        onClick={() => onSelectKey(isActive ? null : hit.value.key)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectKey(isActive ? null : hit.value.key);
          }
        }}
        className={`relative cursor-pointer rounded-xs transition-colors duration-150 underline decoration-[1.5px] underline-offset-[3px] ${
          isPromote
            ? isActive
              ? 'bg-emerald-100/95 text-emerald-950 decoration-emerald-600'
              : 'decoration-emerald-400/75 hover:bg-emerald-50/80'
            : isActive
              ? 'bg-rose-100/95 text-rose-950 decoration-rose-600'
              : 'decoration-rose-400/75 hover:bg-rose-50/80'
        }`}
      >
        {snippet}
        {isActive && (
          <span
            className={`pointer-events-none absolute -top-6 left-0 z-30 whitespace-nowrap rounded-xs px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white shadow-xs ${
              isPromote ? 'bg-emerald-700' : 'bg-rose-700'
            }`}
          >
            {isPromote ? '↑' : '↓'} {hit.value.label}
          </span>
        )}
      </span>,
    );
    cursor = hit.end;
  }
  if (cursor < codepoints.length) {
    nodes.push(<span key="t-end">{codepoints.slice(cursor).join('')}</span>);
  }
  return <>{nodes}</>;
}

function recordToEntry(rec: DogmaticonRecord): IndexEntry | null {
  const sourceText = rec.ir?.source?.text || rec.swap?.source?.text || rec.analysis?.source?.text || '';
  if (!sourceText) return null;

  const axioms = rec.ir?.axioms || rec.analysis?.before || [];
  const hidden =
    axioms.find((a) => a.provenance === 'reconstructed_assumption')?.claim ||
    axioms[0]?.claim ||
    rec.ir?.summary ||
    null;

  const foil = rec.worldviewMix?.opposites?.[0];
  const swapLabel = rec.transform?.targetLens || rec.swap?.targetFramework || null;
  const swapText = rec.transform?.transformedText ? trimSnippet(rec.transform.transformedText, 340) : null;
  const swapOptions: ResolvedSwapOption[] =
    swapLabel && swapText
      ? [
          {
            targetLens: swapLabel,
            premiseTo: rec.transform?.axiomFlip?.to || null,
            transformedText: swapText,
            dogma: resolveSwapDogma(swapLabel),
          },
        ]
      : [];

  return {
    slug: rec.slug,
    title: rec.title || rec.ir?.title || 'Examined passage',
    sourceLabel: rec.ir?.source?.author || rec.analysis?.source?.author || 'Published analysis',
    sourceText: trimSnippet(sourceText, 340),
    hiddenPremise: hidden ? trimSnippet(hidden, 165) : null,
    premiseFrom: rec.transform?.axiomFlip?.from || null,
    swapOptions,
    compositionSummary: rec.worldviewMix?.composition?.summary || null,
    worldviews: (rec.worldviewMix?.matches || []).slice(0, 3),
    sharpestFoil: foil ? { id: foil.id, name: foil.name, tagline: foil.tagline } : null,
    values: (rec.ir?.values || []).slice(0, 5),
    isCommunity: !rec.curated,
  };
}

const CURATED_ENTRIES: IndexEntry[] = EDITORIAL_CASES.map((c) => {
  const hidden =
    c.ir.axioms.find((a) => a.provenance === 'reconstructed_assumption')?.claim ||
    c.ir.axioms[0]?.claim ||
    c.dek;
  const foil = c.worldviewMix?.opposites?.[0];
  const swapOptions: ResolvedSwapOption[] = [];
  if (c.transform?.targetLens && c.transform?.transformedText) {
    const primaryDogma = resolveSwapDogma(c.transform.targetLens);
    swapOptions.push({
      targetLens: c.transform.targetLens,
      premiseTo: c.premiseTo || c.transform.axiomFlip?.to || null,
      transformedText: c.transform.transformedText,
      dogma: primaryDogma,
      plateImage: c.plateImage || (primaryDogma ? `/images/dogmas/${primaryDogma.id}.webp` : null),
    });
  }
  for (const alt of c.altSwaps || []) {
    const altDogma = resolveSwapDogma(alt.targetLens);
    swapOptions.push({
      targetLens: alt.targetLens,
      premiseTo: alt.premiseTo,
      transformedText: alt.transformedText,
      dogma: altDogma,
      plateImage: alt.plateImage || (altDogma ? `/images/dogmas/${altDogma.id}.webp` : null),
    });
  }
  return {
    slug: c.slug,
    title: c.headline,
    sourceLabel: c.sourceLabel,
    sourcePortrait: SOURCE_PORTRAIT_BY_SLUG[c.slug] || null,
    sourceText: c.sourceText,
    hiddenPremise: hidden ? trimSnippet(hidden, 165) : null,
    premiseFrom: c.premiseFrom || c.transform?.axiomFlip?.from || null,
    swapOptions,
    compositionSummary: c.worldviewMix?.composition?.summary || null,
    worldviews: (c.worldviewMix?.matches || []).slice(0, 3),
    sharpestFoil: foil ? { id: foil.id, name: foil.name, tagline: foil.tagline } : null,
    values: (c.ir.values || []).slice(0, 5),
    isCommunity: false,
  };
});

export function PublicIndex({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [liveEntries, setLiveEntries] = useState<IndexEntry[]>([]);
  const [activeVal, setActiveVal] = useState<{ slug: string; key: string } | null>(null);
  const [selectedSwapIdx, setSelectedSwapIdx] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    fetchGallery('all')
      .then((res) => {
        if (cancelled) return;
        const mapped = (res.items || [])
          .filter((item) => !item.curated)
          .map(recordToEntry)
          .filter((e): e is IndexEntry => Boolean(e));
        setLiveEntries(mapped);
      })
      .catch(() => {
        // Silently fall back to curated entries when API is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allEntries = useMemo(() => {
    const seen = new Set<string>();
    const combined: IndexEntry[] = [];
    for (const entry of [...liveEntries, ...CURATED_ENTRIES]) {
      if (seen.has(entry.slug)) continue;
      seen.add(entry.slug);
      combined.push(entry);
    }
    return combined;
  }, [liveEntries]);

  return (
    <section className="py-12" aria-label="Public index of examined arguments">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e4e4e7] pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Examined &amp; Swapped
          </h2>
          <p className="mt-1 text-sm text-[#71717a]">
            Hover any underlined phrase, value, or dogma to trace how each argument is built—and what changes when you flip a premise.
          </p>
        </div>

        <a
          href="/dogmas"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate('/dogmas');
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#52525b] hover:text-[#0a0a0a]"
        >
          Dogma catalog ({WORLDVIEWS.length})
          <ArrowRight className="h-3 w-3" />
        </a>
      </div>

      <div className="mt-6 space-y-5">
        {allEntries.slice(0, 4).map((entry) => {
          const activeKeyForCard = activeVal?.slug === entry.slug ? activeVal.key : null;
          const swapIdx = selectedSwapIdx[entry.slug] || 0;
          const activeSwap = entry.swapOptions[swapIdx] || entry.swapOptions[0] || null;
          return (
            <article
              key={entry.slug}
              className="rounded-sm border border-[#e4e4e7] bg-white transition hover:border-[#a1a1aa]"
            >
              {/* Card Header: Source + Full Breakdown Link */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f4f4f5] bg-[#fafafa] px-5 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#0a0a0a]">{entry.sourceLabel}</span>
                  {entry.isCommunity && (
                    <span className="rounded-sm bg-[#e4e4e7] px-1.5 py-0.5 font-mono text-[10px] text-[#3f3f46]">
                      Public
                    </span>
                  )}
                </div>

                <a
                  href={`/s/${entry.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    onNavigate(`/s/${entry.slug}`);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0044cc] hover:underline"
                >
                  Full breakdown
                  <ArrowRight className="h-3 w-3" />
                </a>
              </div>

              {/* Clean 2-Panel Split: Original + Its Analytics | Swapped + New Values & Dogma */}
              <div className={`grid ${activeSwap ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                {/* LEFT PANEL: Original Quote + Unstated Premise + Values + Dogmas */}
                <div className={`flex flex-col justify-between ${activeSwap ? 'md:border-r md:border-[#e4e4e7]' : ''}`}>
                  <div className="px-5 py-4">
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                      Original
                    </div>
                    <div className="mt-2 flex flex-col items-start gap-4 sm:flex-row">
                      {entry.sourcePortrait && (
                        <img
                          src={entry.sourcePortrait}
                          alt={entry.sourceLabel}
                          loading="lazy"
                          className="aspect-square w-24 shrink-0 rounded-sm border border-[#e4e4e7] bg-white object-contain p-1 sm:w-28"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-reading text-[15px] leading-[1.68] text-[#0a0a0a]">
                          “
                          {renderDynamicAnnotatedText(
                            entry.sourceText,
                            entry.values,
                            activeKeyForCard,
                            (key) => setActiveVal(key ? { slug: entry.slug, key } : null),
                          )}
                          ”
                        </p>
                        {entry.hiddenPremise && (
                          <p className="mt-3 border-l-2 border-[#e4e4e7] pl-3 text-xs leading-relaxed text-[#52525b]">
                            <span className="font-semibold text-[#18181b]">Assumes: </span>
                            {entry.hiddenPremise}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Left Panel Analytics: Original Values + Dogmas */}
                  <div className="space-y-2 border-t border-[#f4f4f5] bg-[#fafafa]/70 px-5 py-3">
                    {entry.values.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.values.map((v) => {
                          const isPromote = v.polarity === 'promote';
                          const pips = v.weight >= 0.8 ? 3 : v.weight >= 0.55 ? 2 : 1;
                          const isActive = activeKeyForCard === v.key;
                          return (
                            <span key={v.key} className="analysis-term relative inline-flex">
                              <button
                                type="button"
                                onMouseEnter={() => setActiveVal({ slug: entry.slug, key: v.key })}
                                onMouseLeave={() => setActiveVal(null)}
                                onClick={() => setActiveVal(isActive ? null : { slug: entry.slug, key: v.key })}
                                className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium transition ${
                                  isPromote
                                    ? isActive
                                      ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                                      : 'border-emerald-200 bg-emerald-50/75 text-emerald-950 hover:border-emerald-400'
                                    : isActive
                                      ? 'border-rose-500 bg-rose-100 text-rose-950'
                                      : 'border-rose-200 bg-rose-50/75 text-rose-950 hover:border-rose-400'
                                }`}
                              >
                                <span className={isPromote ? 'text-emerald-700' : 'text-rose-700'}>
                                  {isPromote ? '↑' : '↓'}
                                </span>
                                <span>{v.label}</span>
                                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                                  {[1, 2, 3].map((dot) => (
                                    <span
                                      key={dot}
                                      className={`h-1 w-1 rounded-full ${
                                        dot <= pips
                                          ? isPromote
                                            ? 'bg-emerald-600'
                                            : 'bg-rose-600'
                                          : isPromote
                                            ? 'bg-emerald-200'
                                            : 'bg-rose-200'
                                      }`}
                                    />
                                  ))}
                                </span>
                              </button>
                              <span role="tooltip" className="analysis-definition" data-open="false">
                                <span className="block text-[12px] leading-[1.45] text-[#18181b]">
                                  {getPlainValueExplainer(v.key, CANONICAL_VALUE_MAP[v.key]?.desc)}
                                </span>
                                <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                  {isPromote ? 'Prizes this value' : 'Pushes this value down'}
                                </span>
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {(entry.worldviews.length > 0 || entry.sharpestFoil) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#71717a]">Dogmas:</span>
                        {entry.worldviews.map((wv) => {
                          const band = formatFitBand(wv.rawScore);
                          return (
                            <span key={wv.id} className="analysis-term relative inline-flex">
                              <button
                                type="button"
                                onClick={() => onNavigate(`/dogmas/${wv.id}`)}
                                className="inline-flex items-center gap-1.5 rounded-sm border border-[#d4d4d8] bg-white px-2 py-0.5 text-xs font-medium text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    wv.rawScore >= 0.48
                                      ? 'bg-emerald-600'
                                      : wv.rawScore >= 0.28
                                        ? 'bg-emerald-400'
                                        : 'bg-[#a1a1aa]'
                                  }`}
                                />
                                <span>{wv.name}</span>
                              </button>
                              <span role="tooltip" className="analysis-definition" data-open="false">
                                <span className="block font-medium text-[12px] text-[#0a0a0a]">
                                  {wv.name}
                                </span>
                                <span className="mt-0.5 block text-[12px] leading-[1.45] text-[#3f3f46]">
                                  {wv.tagline}
                                </span>
                                <span className="mt-1 block font-mono text-[10px] text-[#0044cc]">
                                  {band.label} · Click to open in Dogma Catalog →
                                </span>
                              </span>
                            </span>
                          );
                        })}

                        {entry.sharpestFoil && (
                          <span className="analysis-term relative inline-flex">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/dogmas/${entry.sharpestFoil!.id}`)}
                              className="inline-flex items-center gap-1 rounded-sm border border-rose-200/80 bg-rose-50/50 px-2 py-0.5 text-[11px] text-rose-900 transition hover:border-rose-400"
                            >
                              <span className="text-rose-700/80">Foil:</span>
                              <span className="font-medium">{entry.sharpestFoil.name}</span>
                            </button>
                            <span role="tooltip" className="analysis-definition" data-open="false">
                              <span className="block font-medium text-[12px] text-rose-950">
                                {entry.sharpestFoil.name}
                              </span>
                              <span className="mt-0.5 block text-[12px] leading-[1.45] text-[#3f3f46]">
                                {entry.sharpestFoil.tagline}
                              </span>
                              <span className="mt-1 block font-mono text-[10px] text-rose-700">
                                Most opposed dogma · Click to open →
                              </span>
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT PANEL: Swapped Rewrite + Selectable Lens Dropdown + New Values & Target Dogma */}
                {activeSwap && (
                  <div className="flex flex-col justify-between border-t border-[#e4e4e7] bg-[#fcfdff] md:border-t-0">
                    <div className="px-5 py-4">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0044cc]">
                          Swapped →
                        </span>
                        {entry.swapOptions.length > 1 ? (
                          <select
                            aria-label={`Select premise swap lens for ${entry.sourceLabel}`}
                            value={swapIdx}
                            onChange={(e) =>
                              setSelectedSwapIdx((prev) => ({
                                ...prev,
                                [entry.slug]: Number(e.target.value),
                              }))
                            }
                            className="cursor-pointer rounded-sm border border-[#bfdbfe] bg-white px-2 py-0.5 text-xs font-medium text-[#0044cc] focus:border-[#0044cc] focus:outline-none"
                          >
                            {entry.swapOptions.map((opt, idx) => (
                              <option key={opt.targetLens} value={idx}>
                                {opt.targetLens}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0044cc]">
                            {activeSwap.targetLens}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-col items-start gap-4 sm:flex-row">
                        {activeSwap.plateImage && (
                          <img
                            src={activeSwap.plateImage}
                            alt={`${entry.sourceLabel} as ${activeSwap.targetLens}`}
                            loading="lazy"
                            className="aspect-[3/2] w-full shrink-0 rounded-sm border border-[#e4e4e7] bg-white object-contain p-1.5 sm:w-36"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-reading text-[15px] leading-[1.68] text-[#18181b]">
                            “{activeSwap.transformedText}”
                          </p>
                          {activeSwap.premiseTo && (
                            <p className="mt-3 border-l-2 border-[#0044cc]/40 pl-3 text-xs leading-relaxed">
                              <span className="font-semibold text-[#0044cc]">New premise: </span>
                              <span className="text-[#18181b]">{activeSwap.premiseTo}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Panel Analytics: Target Values + Target Dogma */}
                    {activeSwap.dogma && (
                      <div className="space-y-2 border-t border-[#eef2ff] bg-[#f8faff]/75 px-5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeSwap.dogma.values.map((v) => {
                            const isPromote = v.polarity === 'promote';
                            const pips = v.weight >= 0.8 ? 3 : v.weight >= 0.55 ? 2 : 1;
                            return (
                              <span key={v.key} className="analysis-term relative inline-flex">
                                <span
                                  className={`inline-flex cursor-help items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium ${
                                    isPromote
                                      ? 'border-emerald-200 bg-emerald-50/75 text-emerald-950'
                                      : 'border-rose-200 bg-rose-50/75 text-rose-950'
                                  }`}
                                >
                                  <span className={isPromote ? 'text-emerald-700' : 'text-rose-700'}>
                                    {isPromote ? '↑' : '↓'}
                                  </span>
                                  <span>{v.label}</span>
                                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                                    {[1, 2, 3].map((dot) => (
                                      <span
                                        key={dot}
                                        className={`h-1 w-1 rounded-full ${
                                          dot <= pips
                                            ? isPromote
                                              ? 'bg-emerald-600'
                                              : 'bg-rose-600'
                                            : isPromote
                                              ? 'bg-emerald-200'
                                              : 'bg-rose-200'
                                        }`}
                                      />
                                    ))}
                                  </span>
                                </span>
                                <span role="tooltip" className="analysis-definition" data-open="false">
                                  <span className="block text-[12px] leading-[1.45] text-[#18181b]">
                                    {getPlainValueExplainer(v.key, CANONICAL_VALUE_MAP[v.key]?.desc)}
                                  </span>
                                  <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                    {activeSwap.targetLens} {isPromote ? 'prizes' : 'pushes down'} {v.label.toLowerCase()}
                                  </span>
                                </span>
                              </span>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[#71717a]">Target dogma:</span>
                          <span className="analysis-term relative inline-flex">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/dogmas/${activeSwap.dogma!.id}`)}
                              className="inline-flex items-center gap-1.5 rounded-sm border border-[#bfdbfe] bg-white px-2 py-0.5 text-xs font-medium text-[#0a0a0a] transition hover:border-[#0044cc]"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-[#0044cc]" />
                              <span>{activeSwap.dogma.name}</span>
                            </button>
                            <span role="tooltip" className="analysis-definition" data-open="false">
                              <span className="block font-medium text-[12px] text-[#0a0a0a]">
                                {activeSwap.dogma.name}
                              </span>
                              <span className="mt-0.5 block text-[12px] leading-[1.45] text-[#3f3f46]">
                                {activeSwap.dogma.tagline}
                              </span>
                              <span className="mt-1 block font-mono text-[10px] text-[#0044cc]">
                                Click to open in Dogma Catalog →
                              </span>
                            </span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4e4e7] pt-5 text-sm">
        <a
          href="/cases"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate('/cases');
          }}
          className="inline-flex items-center gap-1.5 font-medium text-[#0a0a0a] hover:text-[#0044cc]"
        >
          Browse all {allEntries.length} cases
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
        <a
          href="/method"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate('/method');
          }}
          className="text-xs text-[#71717a] hover:text-[#0a0a0a]"
        >
          How Dogmaticon works &amp; benchmark →
        </a>
      </div>
    </section>
  );
}
