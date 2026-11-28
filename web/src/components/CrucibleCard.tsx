import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Flame,
  Globe,
  Link2,
  Lock,
  MessageSquareQuote,
} from 'lucide-react';
import type { DogmaticonRecord } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

export function CrucibleCard({ record, canManageVisibility = false, onToggleVisibility }: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [replyMode, setReplyMode] = useState<'compact' | 'detailed'>('compact');
  const [toggling, setToggling] = useState(false);

  const crucible = record.crucible;
  if (!crucible) return null;

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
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

  return (
    <article className="border-2 border-[#141413] bg-[#fcfaf4] shadow-[6px_6px_0_0_#141413]">
      {/* Masthead */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#7c2d12] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#faf7f0]">
        <span className="inline-flex items-center gap-1.5">
          <Flame className="h-3.5 w-3.5 text-[#fbbf24]" />
          DOGMATICON · DECISION CRUCIBLE (INCOMPATIBLE WORLDVIEW COLLISION)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-black/25 px-2 py-0.5">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private Draft'}
        </span>
      </div>

      {/* Dilemma + Automaton Verdict */}
      <div className="border-b border-[#d6cfc0] p-6">
        <h2 className="font-editorial text-2xl font-bold text-[#141413]">{crucible.title}</h2>
        <p className="mt-2 border border-[#d6cfc0] bg-[#f4efe3] p-4 font-editorial text-base leading-relaxed text-[#141413]">
          “{crucible.dilemma}”
        </p>

        <div className="mt-4 border-l-4 border-[#c8372d] bg-[#efe9da] p-4">
          <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#c8372d]">
            @dogmaticon Verdict
          </div>
          <p className="font-editorial text-lg italic leading-snug text-[#141413]">
            “{crucible.dogmaticonVerdict}”
          </p>
        </div>

        {crucible.contrastSummary && (
          <p className="mt-3 text-xs leading-relaxed text-[#44403c]">
            <strong className="font-mono uppercase text-[#141413]">Sharpest Divergence: </strong>
            {crucible.contrastSummary}
          </p>
        )}
      </div>

      {/* Colliding Lenses */}
      <div className="grid divide-y divide-[#d6cfc0] md:grid-cols-3 md:divide-x md:divide-y-0">
        {crucible.runs.map((run) => (
          <div key={run.lensId} className="flex flex-col justify-between p-5 text-xs">
            <div className="space-y-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c8372d]">
                  {run.tradition || 'Worldview Lens'}
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#141413]">{run.lensName}</h3>
              </div>

              <div>
                <div className="font-mono text-[10px] font-bold uppercase text-[#57534e]">Initial Diagnosis</div>
                <p className="mt-0.5 leading-relaxed text-[#44403c]">{run.initialDiagnosis}</p>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] font-bold uppercase text-[#57534e]">Operator Moves</div>
                {run.operatorMoves.map((m, idx) => (
                  <div key={idx} className="border border-[#d6cfc0] bg-white p-2">
                    <span className="inline-block bg-[#141413] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#faf7f0]">
                      {m.operator}
                    </span>
                    <p className="mt-1 text-[#44403c]">{m.step}</p>
                  </div>
                ))}
              </div>

              <div className="border-l-2 border-[#141413] bg-[#f4efe3] p-2.5">
                <div className="font-mono text-[10px] font-bold uppercase text-[#141413]">Concrete Action</div>
                <p className="mt-0.5 font-medium text-[#141413]">{run.concreteAction}</p>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#e5dfd1] pt-3">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase text-[#57534e]">Stops at: </span>
                <span className="text-[#44403c]">{run.stoppingPoint}</span>
              </div>
              <div className="bg-amber-50 p-2 text-[11px] text-amber-950">
                <span className="font-mono font-bold uppercase">Blind Spot: </span>
                {run.blindSpotOnThisCase}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* @dogmaticon Social Reply Box */}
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
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-[#141413] px-3 py-1.5 font-mono text-xs font-bold text-[#faf7f0] hover:border-[#c8372d] hover:bg-[#c8372d]"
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
