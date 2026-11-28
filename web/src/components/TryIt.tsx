import { useState } from 'react';
import { ArrowUp, Check } from 'lucide-react';
import { TARGET_FRAMEWORKS } from '../../shared/gallery.js';
import type { ByokSettings, DogmaticonRecord } from '../lib/types';
import { postCrucible, postSwap, postXray } from '../lib/api';

type TryMode = 'swap' | 'xray' | 'crucible';

const MODES: Array<{ id: TryMode; label: string; placeholder: string }> = [
  { id: 'swap', label: 'Remix it', placeholder: 'Paste a hot take — I’ll rewrite it from a different worldview…' },
  { id: 'xray', label: 'Take it apart', placeholder: 'Paste any confident claim — I’ll expose what it secretly assumes…' },
  { id: 'crucible', label: 'Stress-test it', placeholder: 'Describe a dilemma — three philosophies will fight over it…' },
];

export function TryIt({
  byok,
  onDone,
  onOpenFull,
}: {
  byok: ByokSettings;
  onDone: () => void;
  onOpenFull?: (record: DogmaticonRecord) => void;
}) {
  const [mode, setMode] = useState<TryMode>('swap');
  const [targetFramework, setTargetFramework] = useState<string>(TARGET_FRAMEWORKS[4].label);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<DogmaticonRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = MODES.find((m) => m.id === mode)!;

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === 'swap'
          ? await postSwap({ text, targetFramework, visibility: 'private' }, byok)
          : mode === 'xray'
            ? await postXray({ text, visibility: 'private' }, byok)
            : await postCrucible({ dilemma: text, lensIds: ['stoicism', 'nietzsche', 'diogenes'], visibility: 'private' }, byok);
      setRecord(res.record);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  const verdict =
    record?.kind === 'swap'
      ? record.swap?.dogmaticonVerdict
      : record?.kind === 'xray'
        ? record.spectrum?.verdict
        : record?.crucible?.dogmaticonVerdict;

  const body =
    record?.kind === 'swap'
      ? record.swap?.swappedTake
      : record?.kind === 'xray'
        ? record.analysis?.summary
        : record?.crucible?.contrastSummary;

  const copyReply = () => {
    if (!record?.socialReply?.compact) return;
    navigator.clipboard.writeText(record.socialReply.compact).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="rounded-sm border border-[#e7e2d8] bg-white p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-4">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`pb-1 text-sm transition-colors ${
                mode === m.id
                  ? 'border-b-2 border-[#1c1917] font-medium text-[#1c1917]'
                  : 'text-[#78716c] hover:text-[#1c1917]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'swap' && (
          <select
            aria-label="Target worldview"
            value={targetFramework}
            onChange={(e) => setTargetFramework(e.target.value)}
            className="max-w-[230px] truncate rounded-sm border border-[#e7e2d8] bg-[#faf8f4] px-2.5 py-1 text-xs text-[#44403c] outline-none focus:border-[#1c1917]"
          >
            {TARGET_FRAMEWORKS.map((fw) => (
              <option key={fw.id} value={fw.label}>
                → {fw.label.split(' (')[0]}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-end gap-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={active.placeholder}
          rows={2}
          className="max-h-36 flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-[#1c1917] outline-none placeholder:text-[#a8a29e]"
        />
        <button
          type="button"
          onClick={send}
          disabled={busy || !draft.trim()}
          aria-label="Examine"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#1c1917] text-[#faf8f4] transition-colors hover:bg-[#b91c1c] disabled:opacity-25"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </div>

      {busy && <p className="mt-3 animate-pulse text-xs text-[#78716c]">Examining…</p>}
      {error && <p className="mt-3 text-sm text-[#b91c1c]">{error}</p>}

      {record && !busy && (
        <div className="mt-4 space-y-2.5 border-t border-[#efeae0] pt-4">
          {body && (
            <p className="font-editorial text-[17px] leading-relaxed text-[#1c1917]">“{body}”</p>
          )}
          {verdict && (
            <p className="border-l-2 border-[#b91c1c]/60 pl-3 text-sm italic text-[#44403c]">{verdict}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#78716c]">
            {onOpenFull && (
              <button
                type="button"
                onClick={() => onOpenFull(record)}
                className="font-medium text-[#1c1917] hover:text-[#b91c1c]"
              >
                Open full card →
              </button>
            )}
            {record.socialReply?.compact && (
              <button
                type="button"
                onClick={copyReply}
                className="inline-flex items-center gap-1 hover:text-[#1c1917]"
              >
                {copied && <Check className="h-3 w-3 text-emerald-700" />}
                {copied ? 'Copied reply' : 'Copy @dogmaticon reply'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
