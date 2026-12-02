import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, Copy, Globe, Lock } from 'lucide-react';
import { scoreWorldviewMix } from '../../shared/beliefIr.js';
import { formatStructuredAnalysisCard } from '../../shared/voice.js';
import type { BeliefIr, TransformResult, WorldviewMix, VerifiedSpan, XrayAnalysis } from '../lib/types';
import { formatFitBand, getPlainOperator } from '../lib/plainTerms';
import { AnalysisTerm } from './AnalysisTerm';
import { ArgumentStructure, sourceExcerpt } from './ArgumentStructure';
import { OPERATOR_MAP, verifyQuoteSpan } from '../../shared/schema.js';
import type { SpanPair } from '../content/cases';

interface ArgumentSpreadProps {
  issueNumber?: string;
  headline: string;
  dek?: string | null;
  sourceLabel?: string | null;
  sourceText: string;
  plateImage?: string | null;
  plateCaption?: string | null;
  provenanceNote?: string | null;
  premiseQuestion?: string | null;
  premiseFrom?: string | null;
  premiseTo?: string | null;
  seamNote?: string | null;
  spanPairs?: SpanPair[];
  ir: BeliefIr | null;
  worldviewMix: WorldviewMix | null;
  analysis?: XrayAnalysis | null;
  argumentActions?: ReactNode;
  transform?: TransformResult | null;
  compactReply?: string | null;
  slug?: string | null;
  visibility?: 'private' | 'public' | null;
  canManageVisibility?: boolean;
  onToggleVisibility?: () => Promise<void>;
  onTryAnotherPremise?: () => void;
  onOpenMethod?: (anchor?: string) => void;
}

/**
 * Render `text` with interactive underlined spans for every phrase in `phrases`.
 */
function renderAnnotatedPassage(
  text: string,
  phrases: Array<{ id: string; phrase: string; span?: VerifiedSpan | null }>,
  activeId: string | null,
  onSelect: (id: string | null) => void,
  variant: 'original' | 'rewrite',
) {
  if (!phrases.length) return <span>{text}</span>;

  const codepoints = [...text];
  const hits: Array<{ start: number; end: number; id: string }> = [];
  // Give a selected excerpt first use of its range so overlapping evidence remains traceable.
  const selected = phrases.find((phrase) => phrase.id === activeId);
  const ordered = selected ? [selected, ...phrases.filter((phrase) => phrase !== selected)] : phrases;
  for (const item of ordered) {
    if (!item.phrase) continue;
    const span = item.span || verifyQuoteSpan(text, item.phrase);
    if (!sourceExcerpt(codepoints, span) || span.start == null || span.end == null) continue;
    const { start, end } = span;
    const overlaps = hits.some((h) => start < h.end && end > h.start);
    if (!overlaps) hits.push({ start, end, id: item.id });
  }
  hits.sort((a, b) => a.start - b.start);

  if (!hits.length) return <span>{text}</span>;

  const nodes = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start > cursor) {
      nodes.push(<span key={`t-${cursor}`}>{codepoints.slice(cursor, hit.start).join('')}</span>);
    }
    const isActive = activeId === hit.id;
    const cls = variant === 'original'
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
    nodes.push(<span key={`t-end`}>{codepoints.slice(cursor).join('')}</span>);
  }
  return <>{nodes}</>;
}

export function ArgumentSpread({
  issueNumber,
  headline,
  dek,
  sourceLabel,
  sourceText,
  plateImage,
  plateCaption,
  provenanceNote,
  premiseQuestion,
  premiseFrom,
  premiseTo,
  seamNote,
  spanPairs = [],
  ir,
  worldviewMix,
  analysis,
  argumentActions,
  transform,
  compactReply,
  slug,
  visibility,
  canManageVisibility = false,
  onToggleVisibility,
  onTryAnotherPremise,
  onOpenMethod,
}: ArgumentSpreadProps) {
  const [activeSpanId, setActiveSpanId] = useState<string | null>(spanPairs[0]?.id || null);
  const [activeTab, setActiveTab] = useState<'breakdown' | 'trace'>('breakdown');
  const [showJson, setShowJson] = useState(false);
  const [excludedKeys, setExcludedKeys] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [togglingVis, setTogglingVis] = useState(false);

  const originalRef = useRef<HTMLDivElement>(null);
  const source = useMemo(() => [...sourceText], [sourceText]);
  const findings = useMemo(() => [
    ...(ir?.axioms || analysis?.before || []).map((a) => ({ id: `ax-${a.id}`, label: a.claim, span: a.span })),
    ...(ir?.operators || []).map((o) => ({ id: `op-${o.order}`, label: `${o.label} · ${o.effect}`, span: o.span })),
    ...(analysis?.steps || []).map((o) => ({ id: `op-${o.order}`, label: `${OPERATOR_MAP[o.operator]?.label || o.operator} · ${o.transformation}`, span: o.span })),
    ...(ir?.values || []).map((v) => ({ id: `value-${v.key}`, label: v.label, span: v.span })),
    ...(analysis?.after || []).map((c) => ({ id: `after-${c.id}`, label: c.claim, span: c.span })),
  ], [ir, analysis]);
  const effectiveOriginalPhrases = [
    ...spanPairs.map((p) => ({ id: p.id, phrase: p.originalPhrase })),
    ...findings.flatMap(({ id, span }) => {
      const phrase = sourceExcerpt(source, span);
      return phrase ? [{ id, span, phrase }] : [];
    }),
  ];
  const renderExcerpt = (id: string, span: VerifiedSpan | null) => {
    const quote = sourceExcerpt(source, span);
    return quote && (
      <button
        type="button"
        className="mt-1 block max-w-full break-words text-left text-xs text-[#0044cc] underline decoration-[#0044cc]/40 underline-offset-2"
        aria-label={`Trace source excerpt: ${quote}`}
        onClick={() => {
          setActiveSpanId(id);
          originalRef.current?.focus();
        }}
      >
        “{quote}”
      </button>
    );
  };

  const effectiveRewritePhrases = useMemo(
    () => spanPairs.map((p) => ({ id: p.id, phrase: p.rewritePhrase, operator: p.operator })),
    [spanPairs],
  );

  // Allow readers to toggle off disputed value signals and watch the deterministic fit recompute live
  const liveMix = useMemo<WorldviewMix | null>(() => {
    if (!ir) return worldviewMix;
    if (!excludedKeys.length) return worldviewMix;
    const filteredIr = {
      ...ir,
      values: ir.values.filter((v) => !excludedKeys.includes(v.key)),
    };
    return scoreWorldviewMix(filteredIr) as unknown as WorldviewMix;
  }, [ir, worldviewMix, excludedKeys]);

  const activePair = spanPairs.find((p) => p.id === activeSpanId) || null;
  const activeFinding = findings.find((finding) => finding.id === activeSpanId);
  const relatedFindings = activeFinding?.span ? findings.filter((finding) =>
    finding.span?.verified && finding.span.start === activeFinding.span?.start && finding.span.end === activeFinding.span?.end
  ) : [];

  const toggleExcluded = (key: string) => {
    setExcludedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  // Separate Copy Reply from Publish Visibility (never silently publish on clipboard failure!)
  const handleCopyReply = async () => {
    const payload = compactReply || transform?.transformedText || '';
    if (!payload) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError('Clipboard unavailable — select and copy the reply below.');
    }
  };

  const handleCopyStructuredCard = async () => {
    if (!ir) return;
    setCopyError(null);
    const shareUrl = slug && visibility === 'public'
      ? `${window.location.origin}/s/${slug}`
      : null;
    const cardText = formatStructuredAnalysisCard(ir, liveMix, { shareUrl });
    try {
      await navigator.clipboard.writeText(cardText);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 1800);
    } catch {
      setCopyError('Clipboard unavailable — open Inspect JSON to copy.');
    }
  };

  const handleToggleVis = async () => {
    if (!onToggleVisibility) return;
    setTogglingVis(true);
    try {
      await onToggleVisibility();
    } finally {
      setTogglingVis(false);
    }
  };

  const displayPremiseFrom = premiseFrom || transform?.axiomFlip?.from || null;
  const displayPremiseTo = premiseTo || transform?.axiomFlip?.to || null;
  const displaySeam = seamNote || transform?.fractureNote || null;

  return (
    <article className="mx-auto w-full max-w-5xl">
      {/* Editorial Byline & Headline */}
      <header className="border-b border-[#e4e4e7] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#71717a]">
            {issueNumber && (
              <span className="font-mono text-[11px] font-medium uppercase text-[#0a0a0a]">
                {issueNumber}
              </span>
            )}
            {sourceLabel && (
              <>
                {issueNumber && <span className="text-[#e4e4e7]">/</span>}
                <span className="font-mono text-[11px]">{sourceLabel}</span>
              </>
            )}
            {worldviewMix?.ironyFlag && (
              <span className="rounded-none bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] text-amber-950">
                Irony detected
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {slug && visibility && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#71717a]">
                {visibility === 'public' ? <Globe className="h-3 w-3 text-emerald-700" /> : <Lock className="h-3 w-3" />}
                {visibility}
              </span>
            )}
            {canManageVisibility && onToggleVisibility && (
              <button
                type="button"
                disabled={togglingVis}
                onClick={handleToggleVis}
                className="rounded-none border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs font-medium text-[#0a0a0a] hover:border-[#0a0a0a] disabled:opacity-50"
              >
                {visibility === 'public' ? 'Make private' : 'Publish receipt'}
              </button>
            )}
            {ir && (
              <button
                type="button"
                onClick={handleCopyStructuredCard}
                className="inline-flex items-center gap-1 rounded-none border border-[#0a0a0a] bg-white px-2.5 py-1 font-mono text-[11px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
              >
                {copiedCard ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                {copiedCard ? 'Copied IR card' : 'Copy IR card'}
              </button>
            )}
            {compactReply && (
              <button
                type="button"
                onClick={handleCopyReply}
                className="inline-flex items-center gap-1 rounded-none border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs text-[#0a0a0a] hover:border-[#0a0a0a]"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : `Copy @dogmaticon (${compactReply.length}/280)`}
              </button>
            )}
          </div>
        </div>

        <h1 className="mt-4 font-display text-4xl leading-[1.06] tracking-tight text-[#0a0a0a] sm:text-5xl md:text-6xl">
          {headline}
        </h1>
        {dek && (
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#3f3f46]">
            {dek}
          </p>
        )}
        {provenanceNote && (
          <p className="mt-2 font-mono text-[11px] text-[#71717a]">
            Provenance: {provenanceNote}
          </p>
        )}
        {plateImage && (
          <figure className="mt-5 max-w-xl border border-[#e4e4e7] bg-white p-2.5">
            <img
              src={plateImage}
              alt={plateCaption || headline}
              className="aspect-[3/2] w-full bg-white object-contain"
            />
            {plateCaption && (
              <figcaption className="mt-2 border-t border-[#e4e4e7] pt-1.5 font-mono text-[10px] text-[#71717a]">
                {plateCaption}
              </figcaption>
            )}
          </figure>
        )}
        {copyError && (
          <p className="mt-2 text-xs text-[#0044cc]">{copyError}</p>
        )}
      </header>

      {/* Premise Substitution Strip — "Make the premise the control" */}
      {(displayPremiseFrom || displayPremiseTo) && (
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e4e7] py-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              {premiseQuestion || 'Premise substituted'}
            </span>
            <span className="font-reading text-base text-[#3f3f46] line-through decoration-[#0044cc]/50">
              {displayPremiseFrom}
            </span>
            <span className="font-mono text-xs text-[#0044cc]">→</span>
            <span className="font-reading text-base font-medium text-[#0a0a0a]">
              {displayPremiseTo}
            </span>
          </div>

          {onTryAnotherPremise && (
            <button
              type="button"
              onClick={onTryAnotherPremise}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0044cc] underline decoration-[#0044cc]/40 underline-offset-4 hover:decoration-[#0044cc]"
            >
              Try another premise
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      )}

      {/* The Side-by-Side Annotated Reading Spread */}
      <section className={`grid border-b border-[#e4e4e7] ${transform ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Left: Original Passage */}
        <div ref={originalRef} tabIndex={-1} aria-label="Original passage" className={`min-w-0 scroll-mt-4 py-7 ${transform ? 'md:border-r md:border-[#e4e4e7] md:pr-8' : ''}`}>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-[#71717a]">
              Original
            </span>
            {effectiveOriginalPhrases.length > 0 && (
              <span className="text-[11px] text-[#71717a]">
                Select underlined text to trace
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words font-reading text-[21px] leading-[1.58] text-[#0a0a0a]">
            “{renderAnnotatedPassage(sourceText, effectiveOriginalPhrases, activeSpanId, setActiveSpanId, 'original')}”
          </p>
        </div>

        {/* Right: Rewritten Passage */}
        {transform && (
          <div className="border-t border-[#e4e4e7] py-7 md:border-t-0 md:pl-8">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-[#0044cc]">
                Rewrite · {transform.targetLens}
              </span>
              {transform.keptOperators.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {transform.keptOperators.map((op) => {
                    const plain = getPlainOperator(op, OPERATOR_MAP[op]?.label, OPERATOR_MAP[op]?.shortDesc);
                    return (
                      <span
                        key={op}
                        className="rounded-sm border border-[#e4e4e7] bg-[#fafafa] px-2 py-0.5 text-[11px] text-[#3f3f46]"
                      >
                        <AnalysisTerm
                          definition={plain.explainer}
                          subnote={`Kept move · ${plain.formalLabel} (${op})`}
                        >
                          {plain.label}
                        </AnalysisTerm>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="whitespace-pre-wrap break-words font-reading text-[21px] leading-[1.58] text-[#0a0a0a]">
              “{renderAnnotatedPassage(transform.transformedText, effectiveRewritePhrases, activeSpanId, setActiveSpanId, 'rewrite')}”
            </p>
          </div>
        )}
      </section>

      {(activePair || activeFinding || displaySeam) && (
        <section className="grid gap-6 border-b border-[#e4e4e7] py-5 md:grid-cols-2">
          {(activePair || activeFinding) && (
            <div aria-live="polite" className="min-w-0">
              {activePair ? (
                <div className="text-sm leading-relaxed">
                  {(() => {
                    const plain = getPlainOperator(
                      activePair.operator,
                      OPERATOR_MAP[activePair.operator]?.label,
                      OPERATOR_MAP[activePair.operator]?.shortDesc,
                    );
                    return (
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className="rounded-sm bg-[#f4f4f5] px-2 py-0.5 text-xs font-medium text-[#0a0a0a]">
                          <AnalysisTerm
                            definition={plain.explainer}
                            subnote={`Formal name: ${plain.formalLabel} (${activePair.operator})`}
                          >
                            {plain.label}
                          </AnalysisTerm>
                        </span>
                        {onOpenMethod && (
                          <button
                            type="button"
                            aria-label={`Read ${plain.formalLabel} in Method`}
                            onClick={() => onOpenMethod(`op-${activePair.operator}`)}
                            className="text-xs text-[#71717a] hover:text-[#0044cc]"
                          >
                            ↗
                          </button>
                        )}
                        <span className="text-[11px] text-[#71717a]">
                          Original phrase → Rewrite counterpart
                        </span>
                      </div>
                    );
                  })()}
                  <p className="text-[#0a0a0a]">{activePair.note}</p>
                </div>
              ) : (
                <div className="space-y-1 text-sm">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Findings linked to this excerpt</div>
                  {relatedFindings.map((finding) => <p key={finding.id}>{finding.label}</p>)}
                </div>
              )}
            </div>
          )}
          {displaySeam && (
            <aside className="border-l-2 border-[#0044cc] pl-4">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#0044cc]">
                Where the seam shows
              </div>
              <p className="mt-1 font-reading text-base italic leading-relaxed text-[#27272a]">
                {displaySeam}
              </p>
            </aside>
          )}
        </section>
      )}

      {/* Clean 2-tab separation: readable Breakdown vs. under-the-hood Traditions & Trace */}
      {ir ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e4e7]">
          <div className="flex items-center gap-6" role="tablist" aria-label="Analysis views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'breakdown'}
              onClick={() => setActiveTab('breakdown')}
              className={`border-b-2 py-3 text-sm font-medium transition ${
                activeTab === 'breakdown'
                  ? 'border-[#0a0a0a] text-[#0a0a0a]'
                  : 'border-transparent text-[#71717a] hover:text-[#0a0a0a]'
              }`}
            >
              Breakdown
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'trace'}
              onClick={() => setActiveTab('trace')}
              className={`border-b-2 py-3 text-sm font-medium transition ${
                activeTab === 'trace'
                  ? 'border-[#0a0a0a] text-[#0a0a0a]'
                  : 'border-transparent text-[#71717a] hover:text-[#0a0a0a]'
              }`}
            >
              Dogmas &amp; Trace
            </button>
          </div>

          {onOpenMethod && (
            <button
              type="button"
              onClick={() => onOpenMethod('scoring')}
              className="text-xs text-[#71717a] transition hover:text-[#0a0a0a]"
            >
              How this is measured →
            </button>
          )}
        </div>
      ) : null}

      {activeTab === 'breakdown' && (
        <>
          <ArgumentStructure ir={ir} analysis={analysis} excerpt={renderExcerpt} onOpenMethod={onOpenMethod} />
          {!displaySeam && ir?.verdict && (
            <aside className="border-t border-[#f4f4f5] py-5">
              <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                Takeaway
              </div>
              <p className="mt-1.5 border-l-2 border-[#0044cc] pl-3.5 font-reading text-base italic leading-relaxed text-[#27272a]">
                {ir.verdict}
              </p>
            </aside>
          )}
          {argumentActions && <div className="space-y-6 border-t border-[#e4e4e7] py-6">{argumentActions}</div>}
        </>
      )}

      {activeTab === 'trace' && ir && (
        <section className="space-y-7 py-6" aria-label="Traditions and trace">
          {liveMix?.composition && (
            <div className="rounded-sm border border-[#e4e4e7] bg-[#fafafa] px-4 py-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                <AnalysisTerm
                  definition="A plain-language summary placing this passage against our 20 base traditions, plus any extra or diverging core traits."
                >
                  Compositional read
                </AnalysisTerm>
              </div>
              <p className="mt-1 text-base font-medium leading-snug text-[#0a0a0a]">
                {liveMix.composition.summary}
              </p>
              {(liveMix.composition.extraTraits.length > 0 || liveMix.composition.divergentTraits.length > 0) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  {liveMix.composition.extraTraits.map((t) => (
                    <span
                      key={t.key}
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${
                        t.polarity === 'promote'
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                          : 'border-rose-200 bg-rose-50/70 text-rose-950'
                      }`}
                    >
                      + {t.label} {t.polarity === 'promote' ? '↑' : '↓'}
                    </span>
                  ))}
                  {liveMix.composition.divergentTraits.map((d) => (
                    <span
                      key={d.key}
                      className="rounded-sm border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-900"
                    >
                      diverges on {d.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid gap-8 md:grid-cols-12">
            {/* Left: Closest Echoes (emerald) */}
            <div className="md:col-span-7 space-y-6">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-emerald-800">
                    <AnalysisTerm
                      definition="Belief systems or philosophies whose value hierarchy lines up with this passage — plus the exact shared values and moves."
                    >
                      Closest dogmas
                    </AnalysisTerm>
                  </h2>
                  {liveMix?.signalEngine && (
                    <span className="font-mono text-[11px] text-[#71717a] tabular-nums">
                      {liveMix.signalEngine}
                    </span>
                  )}
                </div>

                {liveMix && liveMix.matches.length > 0 ? (
                  <div className="space-y-3">
                    {liveMix.isWeakMatch && (
                      <p className="border-l-2 border-[#d4d4d8] bg-[#fafafa] px-3 py-2 text-xs leading-relaxed text-[#52525b]">
                        No strong match in our reference library — showing the closest loose echoes below.
                      </p>
                    )}
                    {liveMix.matches.map((m) => {
                      const band = formatFitBand(m.rawScore);
                      const pips = Math.max(1, Math.min(5, Math.round(m.rawScore * 5.5)));
                      return (
                        <div
                          key={m.id}
                          className="rounded-sm border border-[#e4e4e7] bg-white p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenMethod?.(`wv-${m.id}`)}
                              className="text-sm font-semibold text-[#0a0a0a] underline decoration-[#d4d4d8] underline-offset-2 hover:decoration-[#0a0a0a]"
                            >
                              {m.name}
                            </button>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-medium ${
                                  m.rawScore >= 0.48
                                    ? 'text-emerald-800'
                                    : m.rawScore >= 0.28
                                      ? 'text-[#3f3f46]'
                                      : 'text-[#71717a]'
                                }`}
                              >
                                {band.label}
                              </span>
                              <span
                                className="inline-flex items-center gap-0.5"
                                title={`Direct fit ${m.rawScore.toFixed(2)} of 1.00`}
                              >
                                {[1, 2, 3, 4, 5].map((dot) => (
                                  <span
                                    key={dot}
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      dot <= pips ? 'bg-emerald-600' : 'bg-[#e4e4e7]'
                                    }`}
                                  />
                                ))}
                              </span>
                            </div>
                          </div>

                          {(m.matchedValues?.length > 0 || m.matchedOperators?.length > 0) && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="text-[#71717a]">Shares:</span>
                              {m.matchedValues.map((mv) => (
                                <span
                                  key={mv.key}
                                  className={`rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                                    mv.polarity === 'promote'
                                      ? 'bg-emerald-50 text-emerald-900'
                                      : 'bg-rose-50 text-rose-900'
                                  }`}
                                >
                                  {mv.polarity === 'promote' ? '↑' : '↓'} {mv.label}
                                </span>
                              ))}
                              {m.matchedOperators.map((op) => {
                                const plain = getPlainOperator(op, OPERATOR_MAP[op]?.label, OPERATOR_MAP[op]?.shortDesc);
                                return (
                                  <span
                                    key={op}
                                    className="rounded-sm bg-[#f4f4f5] px-1.5 py-0.5 text-[11px] text-[#3f3f46]"
                                  >
                                    {plain.label}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {m.clashingValues && m.clashingValues.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-rose-800">
                              <span className="text-[#71717a]">Pulls apart on:</span>
                              {m.clashingValues.map((cv) => (
                                <span key={cv.key} className="font-medium">
                                  {cv.label}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-[#71717a]">
                    No tradition in our library cleared the match floor for this passage.
                  </p>
                )}
              </div>

              {/* Sharpest Foil (Most Opposed Tradition) */}
              {liveMix?.opposites && liveMix.opposites.length > 0 && (
                <div>
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-rose-800">
                    <AnalysisTerm
                      definition="The tradition whose value hierarchy most directly inverts this passage — often the sharpest premise to test in a swap."
                    >
                      Sharpest foil (most opposed)
                    </AnalysisTerm>
                  </h2>
                  <div className="space-y-2.5">
                    {liveMix.opposites.map((opp) => (
                      <div
                        key={opp.id}
                        className="rounded-sm border border-rose-200/80 bg-rose-50/35 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenMethod?.(`wv-${opp.id}`)}
                            className="text-sm font-semibold text-rose-950 underline decoration-rose-300 underline-offset-2 hover:decoration-rose-900"
                          >
                            {opp.name}
                          </button>
                          {onTryAnotherPremise && (
                            <button
                              type="button"
                              onClick={onTryAnotherPremise}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0044cc] hover:underline"
                            >
                              Swap a premise
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
                          {opp.tagline}
                        </p>
                        {opp.clashingValues.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-[#71717a]">Clashes on:</span>
                            {opp.clashingValues.map((cv) => (
                              <span
                                key={cv.key}
                                className="rounded-sm border border-rose-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-rose-900"
                              >
                                {cv.label} ({cv.traditionPolarity === 'promote' ? 'foil prizes' : 'foil pushes down'})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Interactive Value Signals (color-coded emerald/rose toggles) */}
            <div className="md:col-span-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                  <AnalysisTerm
                    definition="Click any value below to cross it out and see how the echoes and sharpest foil shift without it."
                  >
                    Test value sensitivity
                  </AnalysisTerm>
                </h2>
                {excludedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExcludedKeys([])}
                    className="text-xs text-[#0044cc] hover:underline"
                  >
                    Reset ({excludedKeys.length} excluded)
                  </button>
                )}
              </div>
              {ir.values.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {ir.values.map((v) => {
                    const excluded = excludedKeys.includes(v.key);
                    const isPromote = v.polarity === 'promote';
                    return (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => toggleExcluded(v.key)}
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition ${
                          excluded
                            ? 'border-[#e4e4e7] bg-transparent text-[#a1a1aa] line-through'
                            : isPromote
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:border-emerald-500'
                              : 'border-rose-200 bg-rose-50/70 text-rose-950 hover:border-rose-500'
                        }`}
                        aria-pressed={!excluded}
                        title="Click to exclude this value and recompute echoes locally"
                      >
                        <span className={excluded ? '' : isPromote ? 'text-emerald-700' : 'text-rose-700'}>
                          {isPromote ? '↑' : '↓'}
                        </span>
                        <span>{v.label}</span>
                        <span className="font-mono text-[10px] opacity-70">{v.weight.toFixed(2)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#71717a]">No value signals recorded.</p>
              )}

              {ir.verification && ir.verification.totalSpans > 0 && (
                <p className="mt-5 text-xs text-[#71717a]">
                  Quote check:{' '}
                  <span className="font-mono text-[#18181b]">
                    {ir.verification.verifiedSpans}/{ir.verification.totalSpans}
                  </span>{' '}
                  excerpts verified character-for-character against the source.
                </p>
              )}
            </div>
          </div>

          <details
            className="border-t border-[#e4e4e7] pt-4 text-xs text-[#3f3f46]"
            onToggle={(event) => setShowJson(event.currentTarget.open)}
          >
            <summary className="cursor-pointer font-mono text-[#52525b] hover:text-[#0a0a0a]">
              Raw structured output (JSON)
            </summary>
            {showJson && (
              <pre className="mt-3 max-h-72 overflow-auto rounded-sm bg-[#0a0a0a] p-3.5 font-mono text-[11px] text-[#e4e4e7]">
                {JSON.stringify({ ir, worldviewMix: liveMix }, null, 2)}
              </pre>
            )}
          </details>
        </section>
      )}
    </article>
  );
}
