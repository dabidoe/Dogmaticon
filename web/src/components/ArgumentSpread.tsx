import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Copy, Globe, Lock } from 'lucide-react';
import { scoreWorldviewMix } from '../../shared/beliefIr.js';
import { formatStructuredAnalysisCard } from '../../shared/voice.js';
import type { BeliefIr, TransformResult, WorldviewMix, VerifiedSpan, XrayAnalysis } from '../lib/types';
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
  const [showWhy, setShowWhy] = useState(false);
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
                <div className="flex flex-wrap items-center gap-1">
                  {transform.keptOperators.map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => onOpenMethod?.(`op-${op}`)}
                      className="rounded-none bg-[#e4e4e7] px-1.5 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
                      title={`Inspect ${op} in Method`}
                    >
                      {op}
                    </button>
                  ))}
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
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <AnalysisTerm definition={OPERATOR_MAP[activePair.operator]?.shortDesc || activePair.operator}>
                      <span className="bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[10px] text-[#f4f4f5]">{activePair.operator}</span>
                    </AnalysisTerm>
                    {onOpenMethod && (
                      <button type="button" aria-label={`Read ${activePair.operator} in Method`} onClick={() => onOpenMethod(`op-${activePair.operator}`)} className="text-xs text-[#0044cc]">↗</button>
                    )}
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">
                      Verbatim phrase → Rewrite counterpart
                    </span>
                  </div>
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

      <ArgumentStructure ir={ir} analysis={analysis} excerpt={renderExcerpt} onOpenMethod={onOpenMethod} />
      {argumentActions && <div className="space-y-6 py-6">{argumentActions}</div>}
      {!displaySeam && ir?.verdict && (
        <details className="border-b border-[#e4e4e7] py-4 text-sm text-[#3f3f46]">
          <summary className="cursor-pointer text-xs font-medium">Where the seam shows</summary>
          <p className="mt-2 border-l-2 border-[#0044cc] pl-3 font-reading text-base italic">{ir.verdict}</p>
        </details>
      )}

      {/* Collapsible "Why this match?" Evidence & Uncertainty Panel */}
      {ir && (
        <section className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowWhy((v) => !v)}
              aria-expanded={showWhy}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0a0a0a] hover:text-[#0044cc]"
            >
              {showWhy ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              Worldview affinities
            </button>

            <button
              type="button"
              onClick={() => onOpenMethod?.('scoring')}
              className="font-mono text-[11px] text-[#71717a] underline decoration-[#e4e4e7] underline-offset-2 hover:text-[#0a0a0a]"
            >
              Read scoring method →
            </button>
          </div>

          {showWhy && (
            <div className="mt-4 grid gap-6 border-t border-[#e4e4e7] pt-4 md:grid-cols-12">
              {/* Left: Worldview Alignment Bars (honest about relative share vs raw fit) */}
              <div className="md:col-span-6">
                <div className="mb-2 flex items-center justify-between text-[11px] text-[#71717a]">
                  <span className="font-mono uppercase tracking-wider">Suggested Worldview Fits</span>
                  <span className="font-mono">
                    {liveMix?.signalEngine ? `Signals: ${liveMix.signalEngine}` : '85% values · 15% moves'}
                  </span>
                </div>

                {liveMix && liveMix.matches.length > 0 ? (
                  <div className="space-y-3">
                    {liveMix.isWeakMatch && liveMix.diagnosticNote && (
                      <div className="border-l-2 border-[#0a0a0a] bg-[#f4f4f5] px-2.5 py-1.5 font-mono text-[11px] text-[#3f3f46]">
                        {liveMix.diagnosticNote}
                      </div>
                    )}
                    {liveMix.matches.map((m) => (
                      <div key={m.id}>
                        <div className="mb-1 flex items-baseline justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => onOpenMethod?.(`wv-${m.id}`)}
                            className="font-medium text-[#0a0a0a] underline decoration-[#e4e4e7] underline-offset-2 hover:decoration-[#0a0a0a]"
                          >
                            {m.name}
                          </button>
                          <span className="font-mono text-[11px] text-[#71717a]">
                            <strong className="text-[#0a0a0a]">{m.percent}%</strong> share · raw {m.rawScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden bg-[#e4e4e7]">
                          <div
                            className="h-full bg-[#0a0a0a] transition-all"
                            style={{ width: `${Math.min(100, Math.round(m.rawScore * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    <p className="text-[11px] text-[#71717a]">
                      Bar width shows <AnalysisTerm definition="Cosine similarity of the value signals, adjusted by cognitive operator overlap."><strong>absolute fit</strong></AnalysisTerm> (0–1 cosine + move overlap); percentages are relative shares of the top matches above the 0.18 floor.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#71717a]">
                    {liveMix?.note || 'No worldview cleared the 0.18 alignment floor.'}
                  </p>
                )}
              </div>

              {/* Right: Interactive Value Signals (toggle any disputed signal to recompute locally!) */}
              <div className="md:col-span-6">
                <div className="mb-2 flex items-center justify-between text-[11px] text-[#71717a]">
                  <span className="font-mono uppercase tracking-wider">Value Signals (click to exclude)</span>
                  {excludedKeys.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludedKeys([])}
                      className="underline hover:text-[#0a0a0a]"
                    >
                      Reset ({excludedKeys.length} excluded)
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ir.values.map((v) => {
                    const excluded = excludedKeys.includes(v.key);
                    return (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => toggleExcluded(v.key)}
                        className={`inline-flex items-center gap-1 rounded-none border px-2 py-0.5 text-xs transition ${
                          excluded
                            ? 'border-[#e4e4e7] bg-transparent text-[#a1a1aa] line-through'
                            : v.polarity === 'promote'
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:border-emerald-500'
                              : 'border-rose-200 bg-rose-50/70 text-rose-950 hover:border-rose-500'
                        }`}
                        aria-pressed={!excluded}
                        title="Click to toggle this signal and recompute fit locally"
                      >
                        <span>{v.polarity === 'promote' ? '↑' : '↓'}</span>
                        <span>{v.label}</span>
                        <span className="font-mono text-[10px] opacity-70">{v.weight.toFixed(2)}</span>
                      </button>
                    );
                  })}
                </div>

              </div>
            </div>
          )}
        </section>
      )}
      {ir && (
        <details className="border-t border-[#e4e4e7] py-4 text-xs text-[#3f3f46]" onToggle={(event) => setShowJson(event.currentTarget.open)}>
          <summary className="cursor-pointer font-mono">Inspect Belief IR JSON</summary>
          {showJson && (
            <pre className="mt-2 max-h-64 overflow-auto bg-[#0a0a0a] p-3 font-mono text-[11px] text-[#e4e4e7]">
              {JSON.stringify({ ir, worldviewMix: liveMix }, null, 2)}
            </pre>
          )}
        </details>
      )}
    </article>
  );
}
