import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, Globe, Link2, Lock } from 'lucide-react';
import type { DogmaticonRecord } from '../lib/types';
import { downloadEditorialCardPng } from '../lib/cardCanvas';

interface Props {
  record: DogmaticonRecord;
  canManageVisibility?: boolean;
  onToggleVisibility?: (next: 'private' | 'public') => Promise<void>;
}

export function CrucibleCard({ record, canManageVisibility = false, onToggleVisibility }: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showMechanics, setShowMechanics] = useState(false);
  const [showReply, setShowReply] = useState(false);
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
    <article className="rounded-sm border border-[#e7e2d8] bg-white">
      {/* Quiet Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efeae0] px-6 py-3 text-xs">
        <span className="text-[#78716c]">
          Decision Crucible · {crucible.runs.map((r) => r.lensName.split(' (')[0]).join(' vs. ')}
        </span>
        <span className="inline-flex items-center gap-1 text-[#78716c]">
          {record.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {record.visibility === 'public' ? 'Public' : 'Private'}
        </span>
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        <div>
          <h2 className="font-editorial text-2xl font-normal tracking-tight text-[#1c1917]">
            {crucible.title}
          </h2>
          <p className="mt-2 font-editorial text-[15px] leading-relaxed text-[#57534e]">
            “{crucible.dilemma}”
          </p>
        </div>

        <p className="border-l-2 border-[#b91c1c]/60 pl-4 font-editorial text-lg italic leading-relaxed text-[#1c1917]">
          “{crucible.dogmaticonVerdict}”
        </p>

        {/* Clean 3-column lens verdicts */}
        <div className="grid gap-6 border-t border-[#efeae0] pt-6 md:grid-cols-3">
          {crucible.runs.map((run) => (
            <div key={run.lensId} className="space-y-3">
              <div>
                <p className="text-[11px] text-[#78716c]">{run.tradition}</p>
                <h3 className="font-editorial text-lg text-[#1c1917]">
                  {run.lensName.split(' (')[0]}
                </h3>
              </div>

              <p className="text-sm leading-relaxed text-[#1c1917]">{run.concreteAction}</p>

              <p className="text-xs leading-relaxed text-[#78716c]">
                <span className="text-[#a16207]">Blind spot:</span> {run.blindSpotOnThisCase}
              </p>

              {showMechanics && (
                <div className="space-y-2 border-t border-[#efeae0] pt-3 text-xs leading-relaxed text-[#57534e]">
                  <p>{run.initialDiagnosis}</p>
                  <ul className="space-y-1">
                    {run.operatorMoves.map((m, idx) => (
                      <li key={idx}>
                        <span className="font-mono text-[10px] text-[#1c1917]">{m.operator}</span> — {m.step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>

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
            onClick={() => setShowMechanics((v) => !v)}
            className="inline-flex items-center gap-1 font-medium text-[#1c1917] hover:text-[#b91c1c]"
          >
            {showMechanics ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showMechanics ? 'Hide reasoning steps' : 'Reasoning steps'}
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
