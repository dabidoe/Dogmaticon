import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, FileCode2, Globe, Link2, Lock } from 'lucide-react';
import type { DogmaticonRecord, RubricDimensionScore } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';
import { SPECTRUM_RUBRIC } from '../../shared/spectrum.js';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

function RubricRow({ dim }: { dim: RubricDimensionScore }) {
  const [open, setOpen] = useState(false);
  const rubricDef = (SPECTRUM_RUBRIC.anchoredScales as Record<string, {
    summary: string;
    levels: Record<number, { label: string; criterion: string }>;
  }>)[dim.id];

  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-left text-sm font-medium text-[#1c1917] hover:text-[#b91c1c]"
          title="Click to inspect the explicit 1–5 scoring rubric"
        >
          {dim.label}
          <span className="ml-2 text-xs font-normal text-[#78716c]">
            {dim.levelLabel || 'Unscored'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <div className="flex gap-1" aria-label={`${dim.score ?? 0} out of ${dim.max}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={`h-2 w-4 rounded-full ${
                  dim.score !== null && n <= dim.score ? 'bg-[#1c1917]' : 'bg-[#e7e2d8]'
                }`}
              />
            ))}
          </div>
          <span className="w-7 text-right font-mono text-xs text-[#57534e]">
            {dim.score ?? '?'}/{dim.max}
          </span>
        </div>
      </div>

      {dim.evidenceNote && (
        <p className="mt-1 text-xs leading-relaxed text-[#57534e]">{dim.evidenceNote}</p>
      )}

      {open && rubricDef && (
        <div className="mt-2 rounded-sm bg-[#faf8f4] p-3 text-[11px] leading-relaxed text-[#57534e]">
          <p className="mb-1.5 text-[#1c1917]">{rubricDef.summary}</p>
          <ul className="space-y-0.5">
            {Object.entries(rubricDef.levels).map(([lvl, info]) => (
              <li key={lvl}>
                <span className="font-mono font-medium text-[#1c1917]">{lvl} · {info.label}:</span> {info.criterion}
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
    return <p className="font-editorial text-[15px] leading-relaxed text-[#292524]">“{text}”</p>;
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
    <p className="font-editorial text-[15px] leading-relaxed text-[#292524]">
      “
      {segments.map((seg, i) =>
        seg.label ? (
          <mark
            key={i}
            title={`Verified span · ${seg.label}`}
            className="rounded-xs bg-amber-100 px-0.5 text-[#1c1917] underline decoration-[#b91c1c]/50 underline-offset-2"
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
  const [showReceipts, setShowReceipts] = useState(false);
  const [showReply, setShowReply] = useState(false);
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

  const downloadJson = () => {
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
    <article className="rounded-sm border border-[#e7e2d8] bg-white">
      {/* Quiet Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efeae0] px-6 py-3 text-xs">
        <span className="text-[#78716c]">
          Argument X-Ray · {spectrum.archetypeTag} ·{' '}
          <span className="text-emerald-800">{g.verified}/{g.total} spans verified</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[#78716c]">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private'}
        </span>
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        <div>
          <h2 className="font-editorial text-2xl font-normal tracking-tight text-[#1c1917]">
            {record.title}
          </h2>
          {(analysis.source.author || analysis.source.work) && (
            <p className="mt-0.5 text-sm text-[#78716c]">
              {[analysis.source.author, analysis.source.work].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        {/* Verdict */}
        <p className="border-l-2 border-[#b91c1c]/60 pl-4 font-editorial text-lg italic leading-relaxed text-[#1c1917]">
          “{spectrum.verdict}”
        </p>

        {/* Source passage with verified highlights */}
        <div className="rounded-sm bg-[#faf8f4] p-4">
          <HighlightedSource text={analysis.source.text} spans={highlightSpans} />
        </div>

        {/* Explicit 1–5 Rubric Rows */}
        <div>
          <div className="mb-1 flex items-baseline justify-between text-xs text-[#78716c]">
            <span>Scored on explicit 1–5 rubric (click any row to inspect criteria)</span>
            <span className="font-mono text-[11px]">Explicit premises: {p.explicit}/{p.total}</span>
          </div>
          <div className="divide-y divide-[#efeae0]">
            <RubricRow dim={spectrum.rubricScores.epistemicRigidity} />
            <RubricRow dim={spectrum.rubricScores.rhetoricalHeat} />
            <RubricRow dim={spectrum.rubricScores.axiomVisibility} />
          </div>
        </div>

        {/* Clean Two-Column Summary: Verified vs Inferred */}
        <div className="grid gap-6 border-t border-[#efeae0] pt-5 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-medium text-emerald-800">Verified in text</h3>
            <ul className="space-y-2.5 text-xs leading-relaxed">
              {analysis.steps.map((step) => (
                <li key={step.order} className="border-l border-emerald-200 pl-3">
                  <span className="font-mono text-[11px] font-medium text-[#1c1917]">{step.operator}</span>
                  <p className="text-[#44403c]">{step.transformation}</p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-medium text-[#a16207]">Assumed underneath (inferred)</h3>
            <ul className="space-y-2 text-xs leading-relaxed text-[#44403c]">
              {spectrum.inferredInterpretations.hiddenAxioms.map((ax, idx) => (
                <li key={idx} className="border-l border-amber-200 pl-3">
                  {ax}
                </li>
              ))}
            </ul>
            {spectrum.inferredInterpretations.philosophicalAffinities.length > 0 && (
              <p className="mt-3 text-xs text-[#78716c]">
                Affinities:{' '}
                <span className="text-[#1c1917]">
                  {spectrum.inferredInterpretations.philosophicalAffinities.join(' · ')}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Progressive Disclosure: Deeper Receipts */}
        {showReceipts && (
          <div className="space-y-4 border-t border-[#efeae0] pt-5 text-xs leading-relaxed text-[#44403c]">
            {analysis.stoppingCondition.rule && (
              <div>
                <span className="font-medium text-[#1c1917]">
                  Stopping rule ({analysis.stoppingCondition.mode || 'unspecified'}):{' '}
                </span>
                {analysis.stoppingCondition.rule}
              </div>
            )}
            {spectrum.inferredInterpretations.valuePriorities.length > 0 && (
              <div>
                <span className="font-medium text-[#1c1917]">Implied value order: </span>
                {spectrum.inferredInterpretations.valuePriorities.join(' › ')}
              </div>
            )}
            {spectrum.inferredInterpretations.competingInterpretations.length > 0 && (
              <div>
                <span className="font-medium text-[#1c1917]">Competing readings: </span>
                {spectrum.inferredInterpretations.competingInterpretations.join(' / ')}
              </div>
            )}
          </div>
        )}

        {/* Progressive Disclosure: @dogmaticon Reply */}
        {showReply && (
          <div className="space-y-2 border-t border-[#efeae0] pt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#78716c]">@dogmaticon reply format</span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setReplyMode('compact')}
                  className={replyMode === 'compact' ? 'font-medium text-[#1c1917] underline underline-offset-4' : 'text-[#78716c]'}
                >
                  Short ({record.socialReply.compactChars}c)
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMode('detailed')}
                  className={replyMode === 'detailed' ? 'font-medium text-[#1c1917] underline underline-offset-4' : 'text-[#78716c]'}
                >
                  Full
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copy('reply', replyMode === 'compact' ? record.socialReply.compact : record.socialReply.detailed)
                  }
                  className="inline-flex items-center gap-1 font-medium text-[#1c1917] hover:text-[#b91c1c]"
                >
                  {copiedKey === 'reply' ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === 'reply' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap rounded-sm bg-[#faf8f4] p-3 font-mono text-xs leading-relaxed text-[#292524]">
              {replyMode === 'compact' ? record.socialReply.compact : record.socialReply.detailed}
            </pre>
          </div>
        )}
      </div>

      {/* Quiet Footer Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#efeae0] px-6 py-3 text-xs text-[#57534e]">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setShowReceipts((v) => !v)}
            className="inline-flex items-center gap-1 font-medium text-[#1c1917] hover:text-[#b91c1c]"
          >
            {showReceipts ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showReceipts ? 'Less detail' : 'Stopping rule & rival readings'}
          </button>

          <button type="button" onClick={() => setShowReply((v) => !v)} className="hover:text-[#1c1917]">
            {showReply ? 'Hide reply' : '@dogmaticon reply'}
          </button>

          <button
            type="button"
            onClick={() => downloadEditorialCardPng(record)}
            className="inline-flex items-center gap-1 hover:text-[#1c1917]"
          >
            <Download className="h-3.5 w-3.5" />
            PNG card
          </button>

          <button
            type="button"
            onClick={downloadJson}
            className="inline-flex items-center gap-1 hover:text-[#1c1917]"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            JSON
          </button>

          {record.visibility === 'public' && (
            <button
              type="button"
              onClick={() => copy('link', shareUrl)}
              className="inline-flex items-center gap-1 hover:text-[#1c1917]"
            >
              {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedKey === 'link' ? 'Copied link' : 'Share link'}
            </button>
          )}
        </div>

        {canManageVisibility && onToggleVisibility && (
          <button
            type="button"
            disabled={toggling}
            onClick={handleVisibility}
            className="inline-flex items-center gap-1 font-medium text-[#1c1917] hover:text-[#b91c1c] disabled:opacity-50"
          >
            {record.visibility === 'public' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
            {toggling ? 'Updating…' : record.visibility === 'public' ? 'Make private' : 'Make public'}
          </button>
        )}
      </div>
    </article>
  );
}
