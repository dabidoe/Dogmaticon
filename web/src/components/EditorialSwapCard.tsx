import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Link2,
  Lock,
  MessageSquareQuote,
  ShieldCheck,
} from 'lucide-react';
import type { DogmaticonRecord } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

export function EditorialSwapCard({ record, canManageVisibility = false, onToggleVisibility }: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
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
    <article className="border-2 border-[#141413] bg-[#fcfaf4] shadow-[6px_6px_0_0_#141413]">
      {/* Unremovable Satire / Anti-Impersonation Masthead */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#c8372d] px-4 py-2 text-[11px] font-mono font-bold tracking-wider text-[#faf7f0] uppercase">
        <span>{swap.parodyDisclaimer}</span>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-black/25 px-2 py-0.5">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private Draft'}
        </span>
      </div>

      {/* Identity Header */}
      <div className="flex flex-col gap-5 border-b border-[#d6cfc0] p-6 sm:flex-row sm:items-start">
        {swap.art?.imageDataUrl ? (
          <img
            src={swap.art.imageDataUrl}
            alt={`Stylized satirical caricature of ${swap.parodyIdentity.archetypeTitle}`}
            className="h-28 w-28 shrink-0 border-2 border-[#141413] object-cover"
          />
        ) : (
          <div
            className="flex h-28 w-28 shrink-0 flex-col items-center justify-between border-2 border-[#141413] p-2.5"
            style={{
              backgroundColor: swap.art?.palette?.bg || '#1e293b',
              color: swap.art?.palette?.ink || '#faf7f0',
            }}
          >
            <span className="text-[9px] font-mono uppercase tracking-widest opacity-80">ALT-TIMELINE</span>
            <span className="font-editorial text-3xl font-bold tracking-tight">{initials || 'DG'}</span>
            <div
              className="h-2 w-full"
              style={{ backgroundColor: swap.art?.palette?.accent || '#f59e0b' }}
            />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-[#141413] bg-[#ede7d8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wide">
              {swap.originalStance || 'Original Frame'} → {swap.targetFramework}
            </span>
          </div>
          <h2 className="font-editorial text-2xl font-bold leading-tight text-[#141413]">
            {swap.parodyIdentity.archetypeTitle}
          </h2>
          <p className="text-sm font-medium text-[#44403c]">
            {swap.parodyIdentity.displayName}{' '}
            <span className="font-mono text-xs text-[#78716c]">{swap.parodyIdentity.handle}</span>
          </p>
          {swap.parodyIdentity.bio && (
            <p className="text-sm italic text-[#57534e]">{swap.parodyIdentity.bio}</p>
          )}
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid divide-y divide-[#d6cfc0] md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="p-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#c8372d]">
              Swapped Take · Same Moves, Flipped Axioms
            </span>
          </div>
          <blockquote className="font-editorial text-lg leading-relaxed text-[#141413]">
            “{swap.swappedTake}”
          </blockquote>
          {swap.cadenceNotes && (
            <p className="mt-4 border-l-2 border-[#d6cfc0] pl-3 text-xs text-[#57534e]">
              <strong className="font-mono uppercase text-[#141413]">Cadence Held:</strong> {swap.cadenceNotes}
            </p>
          )}
        </div>

        <div className="bg-[#f4efe3] p-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534e]">
              Original Source ({swap.source.author})
            </span>
            {swap.source.title && (
              <span className="truncate text-xs text-[#78716c]">{swap.source.title}</span>
            )}
          </div>
          <blockquote className="font-editorial text-base leading-relaxed text-[#44403c]">
            “{swap.source.text}”
          </blockquote>
          {swap.fractureNote && (
            <div className="mt-4 border border-[#d6cfc0] bg-[#fcfaf4] p-3 text-xs text-[#44403c]">
              <span className="font-mono font-bold uppercase text-[#a16207]">Fracture Note: </span>
              {swap.fractureNote}
            </div>
          )}
        </div>
      </div>

      {/* Verified Cognitive Moves & Axiom Flips */}
      <div className="grid gap-6 border-t border-[#d6cfc0] p-6 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
              Verified Cognitive Moves Held Constant
            </h3>
            <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5" />
              {swap.verification.verifiedSpans}/{swap.verification.totalSpans} spans verified
            </span>
          </div>
          <ul className="space-y-2.5">
            {swap.preservedMoves.map((m, i) => (
              <li key={i} className="border border-[#d6cfc0] bg-white p-3 text-xs">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-[#141413] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#faf7f0]">
                    {m.operator}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      m.span?.verified ? 'text-emerald-800' : 'text-amber-700'
                    }`}
                  >
                    {m.span?.verified
                      ? `Verified in text [${m.span.start}:${m.span.end}]`
                      : 'Inferred (unverified quote)'}
                  </span>
                </div>
                {m.originalQuote && (
                  <p className="mb-1 font-editorial italic text-[#44403c]">“{m.originalQuote}”</p>
                )}
                <p className="text-[#57534e]">{m.howItFlips}</p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
            Axiom Flip Table (Original ⇄ Swapped)
          </h3>
          <div className="divide-y divide-[#d6cfc0] border border-[#d6cfc0] bg-white text-xs">
            {swap.axiomFlips.map((flip, i) => (
              <div key={i} className="grid grid-cols-2 divide-x divide-[#d6cfc0]">
                <div className="p-2.5 text-[#57534e]">
                  <div className="mb-0.5 font-mono text-[10px] uppercase text-[#78716c]">Original</div>
                  {flip.original}
                </div>
                <div className="bg-[#faf7f0] p-2.5 font-medium text-[#141413]">
                  <div className="mb-0.5 font-mono text-[10px] uppercase text-[#c8372d]">Swapped</div>
                  {flip.swapped}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* @dogmaticon Compact Social Reply Box */}
      <div className="border-t border-[#d6cfc0] bg-[#efe9da] p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
            <MessageSquareQuote className="h-4 w-4 text-[#c8372d]" />
            <span>@dogmaticon Reply Format (Manual Publish)</span>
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
