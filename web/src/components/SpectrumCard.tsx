import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Globe,
  HelpCircle,
  Link2,
  Lock,
  MessageSquareQuote,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DogmaticonRecord, RubricDimensionScore } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';
import { SPECTRUM_RUBRIC } from '../../shared/spectrum.js';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

function RubricBar({ dim }: { dim: RubricDimensionScore }) {
  const [showLegend, setShowLegend] = useState(false);
  const rubricDef = (SPECTRUM_RUBRIC.anchoredScales as Record<string, {
    summary: string;
    levels: Record<number, { label: string; criterion: string }>;
  }>)[dim.id];

  return (
    <div className="border border-[#d6cfc0] bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-wide text-[#141413]">
            {dim.label}
          </span>
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#57534e] underline decoration-dotted hover:text-[#141413]"
            title="Inspect explicit 1–5 scoring rubric"
          >
            <HelpCircle className="h-3 w-3" />
            Rubric
          </button>
        </div>
        <span className="font-mono text-xs font-bold text-[#c8372d]">
          {dim.score !== null ? `${dim.score}/${dim.max}` : 'Unscored'}
          {dim.levelLabel ? ` · ${dim.levelLabel}` : ''}
        </span>
      </div>

      {/* 5 discrete integer pips (never continuous arbitrary percentages) */}
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <div
            key={n}
            className={`flex h-5 items-center justify-center border border-[#141413] font-mono text-[10px] font-bold ${
              dim.score !== null && n <= dim.score
                ? 'bg-[#c8372d] text-[#faf7f0]'
                : 'bg-[#f4efe3] text-[#78716c]'
            }`}
          >
            {n}
          </div>
        ))}
      </div>

      {dim.evidenceNote && (
        <p className="mt-2 text-xs leading-relaxed text-[#44403c]">{dim.evidenceNote}</p>
      )}
      {dim.levelCriterion && (
        <p className="mt-1 font-mono text-[10px] text-[#78716c]">
          Level {dim.score} criterion: {dim.levelCriterion}
        </p>
      )}

      {showLegend && rubricDef && (
        <div className="mt-2.5 border-t border-[#e5dfd1] pt-2 text-[11px] text-[#57534e]">
          <p className="mb-1.5 font-medium text-[#141413]">{rubricDef.summary}</p>
          <ul className="space-y-1">
            {Object.entries(rubricDef.levels).map(([lvl, info]) => (
              <li key={lvl}>
                <strong className="font-mono text-[#141413]">{lvl} ({info.label}):</strong> {info.criterion}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function HighlightedSource({
  text,
  spans,
}: {
  text: string;
  spans: Array<{ start: number; end: number; label: string }>;
}) {
  const chars = [...text];
  const valid = spans
    .filter((s) => s.start >= 0 && s.end > s.start && s.end <= chars.length)
    .sort((a, b) => a.start - b.start);

  if (!valid.length) {
    return <p className="font-editorial text-base leading-relaxed text-[#141413]">“{text}”</p>;
  }

  const segments: Array<{ text: string; label: string | null }> = [];
  let cursor = 0;
  for (const sp of valid) {
    if (sp.start < cursor) continue;
    if (sp.start > cursor) {
      segments.push({ text: chars.slice(cursor, sp.start).join(''), label: null });
    }
    segments.push({ text: chars.slice(sp.start, sp.end).join(''), label: sp.label });
    cursor = sp.end;
  }
  if (cursor < chars.length) {
    segments.push({ text: chars.slice(cursor).join(''), label: null });
  }

  return (
    <p className="font-editorial text-base leading-relaxed text-[#141413]">
      “
      {segments.map((seg, i) =>
        seg.label ? (
          <mark
            key={i}
            title={`Verified span · ${seg.label}`}
            className="rounded-xs bg-amber-200/80 px-0.5 text-[#141413] underline decoration-[#c8372d] decoration-2 underline-offset-2"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
      ”
    </p>
  );
}

export function SpectrumCard({ record, canManageVisibility = false, onToggleVisibility }: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [replyMode, setReplyMode] = useState<'compact' | 'detailed'>('compact');
  const [toggling, setToggling] = useState(false);

  const analysis = record.analysis;
  const spectrum = record.spectrum;
  if (!analysis || !spectrum) return null;

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleVisibility = async () => {
    if (!onToggleVisibility || toggling) return;
    setToggling(true);
    try {
      await onToggleVisibility(record.visibility === 'public' ? 'private' : 'public');
    } finally {
      setToggling(false);
    }
  };

  const downloadJsonl = () => {
    const blob = new Blob([`${JSON.stringify(record, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dogmaticon-${record.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const highlightSpans = analysis.steps
    .filter((s) => s.span?.verified && s.span.start !== null && s.span.end !== null)
    .map((s) => ({
      start: s.span!.start!,
      end: s.span!.end!,
      label: s.operator,
    }));

  const g = spectrum.deterministicMetrics.evidenceGrounding;
  const p = spectrum.deterministicMetrics.premiseExplicitness;
  const shareUrl = `${window.location.origin}/s/${record.slug}`;

  return (
    <article className="border-2 border-[#141413] bg-[#fcfaf4] shadow-[6px_6px_0_0_#141413]">
      {/* Masthead */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141413] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#faf7f0]">
        <span>DOGMATICON · ARGUMENT X-RAY &amp; PHILOSOPHICAL SPECTRUM</span>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-white/15 px-2 py-0.5">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private Draft'}
        </span>
      </div>

      {/* Headline + Verdict */}
      <div className="border-b border-[#d6cfc0] p-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="bg-[#c8372d] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#faf7f0]">
            {spectrum.archetypeTag}
          </span>
          <span className="inline-flex items-center gap-1 border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
            <ShieldCheck className="h-3.5 w-3.5" />
            {g.verified}/{g.total} spans verified
          </span>
          <span className="border border-[#d6cfc0] bg-[#f4efe3] px-2 py-0.5 font-mono text-[11px] text-[#44403c]">
            Explicit premises: {p.explicit}/{p.total}
          </span>
          {spectrum.deterministicMetrics.stoppingMode && (
            <span className="border border-[#d6cfc0] bg-[#f4efe3] px-2 py-0.5 font-mono text-[11px] text-[#44403c]">
              Stopping: {spectrum.deterministicMetrics.stoppingMode}
            </span>
          )}
        </div>

        <h2 className="font-editorial text-2xl font-bold text-[#141413]">{record.title}</h2>
        {(analysis.source.author || analysis.source.work) && (
          <p className="mt-0.5 text-sm text-[#57534e]">
            {[analysis.source.author, analysis.source.work].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* @dogmaticon Verdict */}
        <div className="mt-4 border-l-4 border-[#c8372d] bg-[#f4efe3] p-4">
          <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#c8372d]">
            @dogmaticon Verdict
          </div>
          <p className="font-editorial text-lg italic leading-snug text-[#141413]">
            “{spectrum.verdict}”
          </p>
        </div>
      </div>

      {/* Source with Verified Highlights */}
      <div className="border-b border-[#d6cfc0] bg-[#f4efe3]/70 p-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534e]">
            Source Passage (Highlighted = Verified Character Offsets)
          </span>
        </div>
        <HighlightedSource text={analysis.source.text} spans={highlightSpans} />
      </div>

      {/* Rubric-Backed Spectrum Scales (Explicit 1-5) */}
      <div className="border-b border-[#d6cfc0] p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
            Rubric-Backed Spectrum (Explicit 1–5 Anchored Scales · No Arbitrary %)
          </h3>
          <span className="font-mono text-[10px] text-[#78716c]">
            Rubric v{spectrum.rubricVersion} · Click “Rubric” on any scale to inspect criteria
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <RubricBar dim={spectrum.rubricScores.epistemicRigidity} />
          <RubricBar dim={spectrum.rubricScores.rhetoricalHeat} />
          <RubricBar dim={spectrum.rubricScores.axiomVisibility} />
        </div>
      </div>

      {/* Strict Two-Column Separation: Verified Evidence vs Inferred Interpretations */}
      <div className="grid divide-y divide-[#d6cfc0] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* LEFT: VERIFIED TEXTUAL EVIDENCE */}
        <div className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-800" />
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-950">
              Verified Textual Evidence (Explicit in Text)
            </h3>
          </div>

          <div className="space-y-3">
            {analysis.steps.map((step) => (
              <div key={step.order} className="border border-[#d6cfc0] bg-white p-3 text-xs">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-[#141413] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#faf7f0]">
                    {step.order}. {step.operator}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      step.span?.verified ? 'text-emerald-800' : 'text-amber-700'
                    }`}
                  >
                    {step.span?.verified
                      ? `Verified [${step.span.start}:${step.span.end}]`
                      : 'Unverified — treat as inferred'}
                  </span>
                </div>
                <p className="font-semibold text-[#141413]">{step.target}</p>
                <p className="mt-0.5 text-[#44403c]">{step.transformation}</p>
                {step.span?.matchedText && (
                  <p className="mt-1.5 border-l-2 border-emerald-600 pl-2 font-editorial italic text-[#57534e]">
                    “{step.span.matchedText}”
                  </p>
                )}
              </div>
            ))}

            {spectrum.verifiedTextualSignals.explicitPremises.length > 0 && (
              <div className="border border-emerald-900/20 bg-emerald-50/50 p-3 text-xs">
                <div className="mb-1 font-mono text-[10px] font-bold uppercase text-emerald-900">
                  Explicit Entering Premises
                </div>
                <ul className="list-disc space-y-1 pl-4 text-[#141413]">
                  {spectrum.verifiedTextualSignals.explicitPremises.map((item, idx) => (
                    <li key={idx}>{item.claim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: INFERRED INTERPRETATIONS */}
        <div className="bg-[#faf6ec] p-6">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#a16207]" />
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#78350f]">
              Inferred Interpretations (Reconstructed — Not Verbatim)
            </h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-[#57534e]">
                Philosophical Affinities
              </div>
              <div className="flex flex-wrap gap-1.5">
                {spectrum.inferredInterpretations.philosophicalAffinities.map((aff, idx) => (
                  <span
                    key={idx}
                    className="border border-[#141413] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#141413]"
                  >
                    {aff}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-[#57534e]">
                Implied Value Priority Order
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-[#141413]">
                {spectrum.inferredInterpretations.valuePriorities.map((v, idx) => (
                  <li key={idx}>{v}</li>
                ))}
              </ol>
            </div>

            <div>
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-[#a16207]">
                Hidden Axioms (Reconstructed Assumptions)
              </div>
              <ul className="space-y-1.5">
                {spectrum.inferredInterpretations.hiddenAxioms.map((ax, idx) => (
                  <li key={idx} className="border-l-2 border-[#a16207] bg-white px-2.5 py-1.5 text-[#141413]">
                    {ax}
                  </li>
                ))}
              </ul>
            </div>

            {analysis.stoppingCondition.rule && (
              <div className="border border-[#d6cfc0] bg-white p-3">
                <div className="mb-0.5 font-mono text-[10px] font-bold uppercase text-[#57534e]">
                  Stopping Rule ({analysis.stoppingCondition.mode || 'unspecified'})
                </div>
                <p className="text-[#141413]">{analysis.stoppingCondition.rule}</p>
                {analysis.stoppingCondition.bedrock && (
                  <p className="mt-1 text-[#57534e]">
                    <strong>Bedrock:</strong> {analysis.stoppingCondition.bedrock}
                  </p>
                )}
              </div>
            )}

            {spectrum.inferredInterpretations.competingInterpretations.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-[#1d4ed8]">
                  Competing Interpretations
                </div>
                <ul className="space-y-1.5">
                  {spectrum.inferredInterpretations.competingInterpretations.map((alt, idx) => (
                    <li key={idx} className="border border-blue-200 bg-blue-50/50 p-2 text-[#1e3a8a]">
                      {alt}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* @dogmaticon Social Reply Preview */}
      <div className="border-t border-[#d6cfc0] bg-[#efe9da] p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
            <MessageSquareQuote className="h-4 w-4 text-[#c8372d]" />
            <span>@dogmaticon Reply Format (Manual Test &amp; Publish)</span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setReplyMode('compact')}
              className={`border border-[#141413] px-2 py-0.5 ${
                replyMode === 'compact' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-[#fcfaf4] text-[#141413]'
              }`}
            >
              ≤280 ({record.socialReply.compactChars}c)
            </button>
            <button
              type="button"
              onClick={() => setReplyMode('detailed')}
              className={`border border-[#141413] px-2 py-0.5 ${
                replyMode === 'detailed' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-[#fcfaf4] text-[#141413]'
              }`}
            >
              Full Card
            </button>
          </div>
        </div>
        <pre className="whitespace-pre-wrap border border-[#d6cfc0] bg-[#fcfaf4] p-3 font-mono text-xs leading-relaxed text-[#141413]">
          {replyMode === 'compact' ? record.socialReply.compact : record.socialReply.detailed}
        </pre>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#141413] bg-[#fcfaf4] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadEditorialCardPng(record)}
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-[#141413] px-3 py-1.5 font-mono text-xs font-bold text-[#faf7f0] hover:bg-[#c8372d] hover:border-[#c8372d]"
          >
            <Download className="h-3.5 w-3.5" />
            Download PNG Card
          </button>

          <button
            type="button"
            onClick={() =>
              copy('reply', replyMode === 'compact' ? record.socialReply.compact : record.socialReply.detailed)
            }
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#141413] hover:bg-[#ede7d8]"
          >
            {copiedKey === 'reply' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedKey === 'reply' ? 'Copied Reply' : 'Copy @dogmaticon Reply'}
          </button>

          <button
            type="button"
            onClick={downloadJsonl}
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#141413] hover:bg-[#ede7d8]"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Export JSON
          </button>

          {record.visibility === 'public' && (
            <button
              type="button"
              onClick={() => copy('link', shareUrl)}
              className="inline-flex items-center gap-1.5 border border-[#141413] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#141413] hover:bg-[#ede7d8]"
            >
              {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedKey === 'link' ? 'Copied Link' : 'Copy Share Link'}
            </button>
          )}
        </div>

        {canManageVisibility && onToggleVisibility && (
          <button
            type="button"
            disabled={toggling}
            onClick={handleVisibility}
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-[#ede7d8] px-3 py-1.5 font-mono text-xs font-bold text-[#141413] hover:bg-[#141413] hover:text-[#faf7f0] disabled:opacity-50"
          >
            {record.visibility === 'public' ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
            {toggling
              ? 'Updating…'
              : record.visibility === 'public'
                ? 'Make Private'
                : 'Publish Share Link'}
          </button>
        )}
      </div>
    </article>
  );
}
