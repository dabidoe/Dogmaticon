import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, Globe, Link2, Lock } from 'lucide-react';
import type { DogmaticonRecord } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

export function EditorialSwapCard({ record, canManageVisibility = false, onToggleVisibility }: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showReply, setShowReply] = useState(false);
  const [replyMode, setReplyMode] = useState<'compact' | 'detailed'>('compact');
  const [toggling, setToggling] = useState(false);

  const swap = record.swap;
  if (!swap) return null;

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

  const shareUrl = `${window.location.origin}/s/${record.slug}`;
  const initials = (swap.parodyIdentity.archetypeTitle || 'DG')
    .replace(/^the\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <article className="rounded-sm border border-[#e7e2d8] bg-white">
      {/* Quiet, clear satire & privacy eyebrow */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efeae0] px-6 py-3 text-xs">
        <span className="text-[#b91c1c]">
          Satirical worldview remix · not a real quote
        </span>
        <span className="inline-flex items-center gap-1 text-[#78716c]">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private'}
        </span>
      </div>

      {/* Main Editorial Body */}
      <div className="space-y-6 p-6 sm:p-8">
        {/* Identity */}
        <div className="flex items-start gap-4">
          {swap.art?.imageDataUrl ? (
            <img
              src={swap.art.imageDataUrl}
              alt={`Stylized caricature of ${swap.parodyIdentity.archetypeTitle}`}
              className="h-16 w-16 shrink-0 rounded-sm border border-[#e7e2d8] object-cover"
            />
          ) : (
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm font-editorial text-lg font-semibold"
              style={{
                backgroundColor: swap.art?.palette?.bg || '#292524',
                color: swap.art?.palette?.ink || '#fafaf9',
              }}
            >
              {initials || 'DG'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#78716c]">
              {swap.originalStance || 'Original'} → {swap.targetFramework.split(' (')[0]}
            </p>
            <h2 className="mt-0.5 font-editorial text-2xl font-normal tracking-tight text-[#1c1917]">
              {swap.parodyIdentity.archetypeTitle}
            </h2>
            <p className="mt-0.5 text-sm text-[#57534e]">
              {swap.parodyIdentity.displayName}{' '}
              <span className="text-[#a8a29e]">{swap.parodyIdentity.handle}</span>
            </p>
          </div>
        </div>

        {/* The Swapped Take (Hero) */}
        <blockquote className="font-editorial text-xl leading-relaxed text-[#1c1917]">
          “{swap.swappedTake}”
        </blockquote>

        {/* Dogmaticon Verdict */}
        {swap.dogmaticonVerdict && (
          <p className="border-l-2 border-[#b91c1c]/60 pl-4 text-sm italic leading-relaxed text-[#44403c]">
            {swap.dogmaticonVerdict}
          </p>
        )}

        {/* Quiet Original Source */}
        <div className="border-t border-[#efeae0] pt-5">
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-[#78716c]">
            <span>Original · {swap.source.author}</span>
            {swap.source.title && <span className="truncate">{swap.source.title}</span>}
          </div>
          <p className="font-editorial text-[15px] leading-relaxed text-[#57534e]">
            “{swap.source.text}”
          </p>
        </div>

        {/* Progressive Disclosure: Receipts & Axiom Flips */}
        {showDetails && (
          <div className="space-y-6 border-t border-[#efeae0] pt-5 text-sm">
            {swap.fractureNote && (
              <div>
                <h3 className="mb-1 text-xs font-medium text-[#78716c]">Where the voice resists</h3>
                <p className="leading-relaxed text-[#44403c]">{swap.fractureNote}</p>
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="text-xs font-medium text-[#78716c]">Moves held constant</h3>
                  <span className="font-mono text-[11px] text-emerald-800">
                    {swap.verification.verifiedSpans}/{swap.verification.totalSpans} spans verified
                  </span>
                </div>
                <ul className="space-y-3">
                  {swap.preservedMoves.map((m, i) => (
                    <li key={i} className="border-l border-[#e7e2d8] pl-3 text-xs leading-relaxed">
                      <span className="font-mono text-[11px] font-medium text-[#1c1917]">{m.operator}</span>
                      {m.span?.verified && (
                        <span className="ml-2 font-mono text-[10px] text-emerald-700">
                          verified [{m.span.start}:{m.span.end}]
                        </span>
                      )}
                      {m.originalQuote && (
                        <p className="mt-0.5 font-editorial italic text-[#57534e]">“{m.originalQuote}”</p>
                      )}
                      <p className="mt-0.5 text-[#57534e]">{m.howItFlips}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-medium text-[#78716c]">Axioms flipped</h3>
                <ul className="space-y-3 text-xs leading-relaxed">
                  {swap.axiomFlips.map((flip, i) => (
                    <li key={i} className="space-y-0.5 border-l border-[#e7e2d8] pl-3">
                      <p className="text-[#78716c] line-through decoration-[#d6cfc0]">{flip.original}</p>
                      <p className="text-[#1c1917]">{flip.swapped}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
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
            onClick={() => setShowDetails((v) => !v)}
            className="inline-flex items-center gap-1 font-medium text-[#1c1917] hover:text-[#b91c1c]"
          >
            {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showDetails ? 'Hide breakdown' : `How it works (${swap.verification.verifiedSpans}/${swap.verification.totalSpans} verified)`}
          </button>

          <button
            type="button"
            onClick={() => setShowReply((v) => !v)}
            className="hover:text-[#1c1917]"
          >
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
