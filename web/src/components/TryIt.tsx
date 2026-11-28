import { useRef, useState } from 'react';
import { ArrowUp, Check, Globe, ImagePlus, Link2, Lock, Sparkles, X } from 'lucide-react';
import { CRUCIBLE_LENSES } from '../../shared/cruciblePresets.js';
import type { ByokSettings, DogmaticonRecord } from '../lib/types';
import { postCrucible, postSwap, postXray } from '../lib/api';

type TryMode = 'swap' | 'xray' | 'crucible';

interface AxisPreset {
  id: string;
  label: string;
  framework: string;
  economics: number; // -100 Market/Individual ↔ +100 Collective/Solidarity
  tempo: number;     // -100 Tradition/Restraint ↔ +100 Velocity/Disruption
  ethos: number;     // -100 Ascetic/Duty ↔ +100 Epicurean/Ease
}

const AXIS_PRESETS: AxisPreset[] = [
  { id: 'demsoc', label: 'DemSoc', framework: 'Democratic Socialism (Worker Ownership & Anti-Extraction)', economics: 80, tempo: 10, ethos: 20 },
  { id: 'vc', label: 'Silicon Valley VC', framework: 'Silicon Valley Venture Capitalist (Power Laws & Asymmetric Upside)', economics: -85, tempo: 90, ethos: -30 },
  { id: 'epicurus', label: 'Epicurus', framework: 'Epicureanism (Garden Tranquility & Anti-Hustle)', economics: 10, tempo: -65, ethos: 85 },
  { id: 'amish', label: 'Amish', framework: 'Amish Traditionalism (Ordnung, Craft & Community Restraint)', economics: 35, tempo: -95, ethos: -60 },
  { id: 'diogenes', label: 'Diogenes', framework: 'Diogenes the Cynic (Radical Anti-Status Satire)', economics: 0, tempo: -20, ethos: -90 },
  { id: 'anarchist', label: 'Anarchist', framework: 'Philosophical Anarchism (Voluntary Mutual Aid & Anti-Hierarchy)', economics: 75, tempo: 35, ethos: 15 },
  { id: 'marxist', label: 'Marxist', framework: 'Marxist-Leninist Communism (Vanguard Industrial Collectivism)', economics: 95, tempo: 40, ethos: -70 },
  { id: 'red', label: 'Populist Right', framework: 'Populist Right (Sovereignty, Tradition & Anti-Establishment)', economics: -45, tempo: -55, ethos: -40 },
];

const MODES: Array<{ id: TryMode; label: string; placeholder: string }> = [
  { id: 'swap', label: 'Remix it', placeholder: 'Paste a take, drop a screenshot, or paste a tweet/article link…' },
  { id: 'xray', label: 'Take it apart', placeholder: 'Paste a claim, link, or screenshot to expose its hidden axioms…' },
  { id: 'crucible', label: 'Stress-test it', placeholder: 'Describe a dilemma — pick 2–3 philosophies below to fight over it…' },
];

const XRAY_FOCUSES = [
  { id: 'balanced', label: 'Full X-Ray', context: '' },
  { id: 'axioms', label: 'Hidden axioms', context: 'Focus sharply on unstated premises and buried value assumptions.' },
  { id: 'rhetoric', label: 'Rhetorical moves', context: 'Focus sharply on persuasive framing, irony, and cognitive operators.' },
  { id: 'rival', label: 'Competing readings', context: 'Steelman rival interpretations and highlight genuine textual ambiguity.' },
];

function detectUrlInText(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return null;
}

function describeAxes(economics: number, tempo: number, ethos: number, activePreset: AxisPreset | null): string {
  if (activePreset) return activePreset.framework;
  const parts: string[] = [];
  if (economics <= -30) parts.push('Free-Market Individualist');
  else if (economics >= 30) parts.push('Collective / Solidarity-First');
  else parts.push('Mixed Economy');

  if (tempo <= -30) parts.push('Traditionalist / High-Restraint');
  else if (tempo >= 30) parts.push('High-Velocity / Accelerationist');

  if (ethos <= -30) parts.push('Ascetic / Duty-Driven');
  else if (ethos >= 30) parts.push('Epicurean / Comfort-Seeking');

  return parts.join(' · ') || 'Balanced Pragmatist';
}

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
  const [draft, setDraft] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [extraUrl, setExtraUrl] = useState('');

  // Remix mixing-board sliders
  const [economics, setEconomics] = useState(80);
  const [tempo, setTempo] = useState(10);
  const [ethos, setEthos] = useState(20);
  const [activePresetId, setActivePresetId] = useState<string | null>('demsoc');
  const [generateArt, setGenerateArt] = useState(false);

  // X-Ray focus
  const [xrayFocus, setXrayFocus] = useState('balanced');

  // Crucible lens selection
  const [lensIds, setLensIds] = useState<string[]>(['stoicism', 'nietzsche', 'diogenes']);

  // Shared controls
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<DogmaticonRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeMode = MODES.find((m) => m.id === mode)!;
  const activePreset = AXIS_PRESETS.find((p) => p.id === activePresetId) || null;
  const detectedUrl = detectUrlInText(draft) || (extraUrl.trim() || null);
  const computedLens = describeAxes(economics, tempo, ethos, activePreset);

  const applyPreset = (p: AxisPreset) => {
    setActivePresetId(p.id);
    setEconomics(p.economics);
    setTempo(p.tempo);
    setEthos(p.ethos);
  };

  const handleFile = (file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedImage(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        handleFile(item.getAsFile());
        return;
      }
    }
  };

  const toggleLens = (id: string) => {
    setLensIds((prev) => {
      if (prev.includes(id)) return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const canSubmit = Boolean(draft.trim() || extraUrl.trim() || attachedImage);

  const send = async () => {
    if (!canSubmit || busy) return;
    const raw = draft.trim();
    const inlineUrl = detectUrlInText(raw);
    const urlToUse = extraUrl.trim() || inlineUrl || '';
    const textToUse = inlineUrl ? '' : raw;

    setBusy(true);
    setError(null);
    try {
      const res =
        mode === 'swap'
          ? await postSwap(
              {
                url: urlToUse,
                text: textToUse,
                targetFramework: computedLens,
                generateArt,
                imageDataUrl: attachedImage || '',
                visibility,
              },
              byok,
            )
          : mode === 'xray'
            ? await postXray(
                {
                  url: urlToUse,
                  text: textToUse,
                  context: XRAY_FOCUSES.find((f) => f.id === xrayFocus)?.context || '',
                  imageDataUrl: attachedImage || '',
                  visibility,
                },
                byok,
              )
            : await postCrucible(
                {
                  dilemma: raw,
                  lensIds,
                  visibility,
                },
                byok,
              );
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
    <div
      className="rounded-sm border border-[#e7e2d8] bg-white"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        handleFile(e.dataTransfer.files?.[0]);
      }}
    >
      {/* Mode Strip */}
      <div className="flex items-center justify-between border-b border-[#efeae0] px-5 pt-3.5">
        <div className="flex gap-5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`pb-2.5 text-sm transition-colors ${
                mode === m.id
                  ? 'border-b-2 border-[#1c1917] font-medium text-[#1c1917]'
                  : 'text-[#78716c] hover:text-[#1c1917]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setVisibility((v) => (v === 'private' ? 'public' : 'private'))}
          className="mb-2 inline-flex items-center gap-1 text-xs text-[#78716c] hover:text-[#1c1917]"
          title="Choose whether this result stays private or gets a public share link"
        >
          {visibility === 'public' ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          <span>{visibility === 'public' ? 'Public' : 'Private'}</span>
        </button>
      </div>

      {/* Unified Text / Link / Image Input */}
      <div className="p-5">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={activeMode.placeholder}
          rows={3}
          className="max-h-44 w-full resize-none bg-transparent font-editorial text-[16px] leading-relaxed text-[#1c1917] outline-none placeholder:font-sans placeholder:text-sm placeholder:text-[#a8a29e]"
        />

        {/* Optional Link Input Bar */}
        {showLinkInput && (
          <div className="mt-2 flex items-center gap-2 rounded-sm border border-[#e7e2d8] bg-[#faf8f4] px-3 py-1.5">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-[#78716c]" />
            <input
              type="url"
              value={extraUrl}
              onChange={(e) => setExtraUrl(e.target.value)}
              placeholder="https://x.com/… or article URL"
              className="flex-1 bg-transparent font-mono text-xs text-[#1c1917] outline-none placeholder:text-[#a8a29e]"
            />
            <button
              type="button"
              onClick={() => {
                setExtraUrl('');
                setShowLinkInput(false);
              }}
              className="text-[#78716c] hover:text-[#1c1917]"
              aria-label="Remove link"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Attached Screenshot / Image Preview + Auto-detected Link Pill */}
        {(attachedImage || (detectedUrl && !showLinkInput)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            {attachedImage && (
              <div className="relative inline-flex items-center gap-2 rounded-sm border border-[#e7e2d8] bg-[#faf8f4] p-1.5 pr-7">
                <img
                  src={attachedImage}
                  alt="Attached screenshot"
                  className="h-10 w-10 rounded-xs object-cover"
                />
                <span className="text-xs text-[#57534e]">Image attached</span>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="absolute top-1.5 right-1.5 text-[#78716c] hover:text-[#1c1917]"
                  aria-label="Remove image"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {detectedUrl && !showLinkInput && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e2d8] bg-[#faf8f4] px-2.5 py-1 font-mono text-[11px] text-[#57534e]">
                <Link2 className="h-3 w-3 text-[#b91c1c]" />
                Link detected
              </span>
            )}
          </div>
        )}

        {/* Input Toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534e]">
            {mode !== 'crucible' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 hover:text-[#1c1917]"
                  title="Attach or paste a screenshot of a tweet, quote, or meme"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinkInput((v) => !v)}
                  className={`inline-flex items-center gap-1.5 hover:text-[#1c1917] ${
                    showLinkInput ? 'text-[#1c1917] font-medium' : ''
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Link</span>
                </button>
              </>
            )}

            {mode === 'swap' && (
              <button
                type="button"
                onClick={() => setGenerateArt((v) => !v)}
                className={`inline-flex items-center gap-1.5 ${
                  generateArt ? 'font-medium text-[#b91c1c]' : 'hover:text-[#1c1917]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{generateArt ? 'Caricature on' : 'Caricature'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={send}
            disabled={busy || !canSubmit}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#1c1917] px-3.5 py-1.5 text-xs font-medium text-[#faf8f4] transition-colors hover:bg-[#b91c1c] disabled:opacity-25"
          >
            <span>{busy ? 'Examining…' : activeMode.label}</span>
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tactile Controls Directly Below Input */}
      <div className="border-t border-[#efeae0] bg-[#faf8f4]/70 px-5 py-4">
        {mode === 'swap' && (
          <div className="space-y-4">
            {/* Live target readout + quick presets that snap the sliders */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {AXIS_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] transition-colors ${
                      activePresetId === p.id
                        ? 'bg-[#1c1917] text-[#faf8f4]'
                        : 'border border-[#e7e2d8] bg-white text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-[#78716c]">
                → {computedLens.split(' (')[0]}
              </span>
            </div>

            {/* 3 Bipolar Belief Sliders */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-[#57534e]">
                  <span>Market</span>
                  <span>Collective</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={economics}
                  onChange={(e) => {
                    setEconomics(Number(e.target.value));
                    setActivePresetId(null);
                  }}
                  className="dogma-slider w-full"
                  aria-label="Market to Collective axis"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-[#57534e]">
                  <span>Tradition</span>
                  <span>Velocity</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={tempo}
                  onChange={(e) => {
                    setTempo(Number(e.target.value));
                    setActivePresetId(null);
                  }}
                  className="dogma-slider w-full"
                  aria-label="Tradition to Velocity axis"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-[#57534e]">
                  <span>Ascetic</span>
                  <span>Epicurean</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={ethos}
                  onChange={(e) => {
                    setEthos(Number(e.target.value));
                    setActivePresetId(null);
                  }}
                  className="dogma-slider w-full"
                  aria-label="Ascetic to Epicurean axis"
                />
              </div>
            </div>
          </div>
        )}

        {mode === 'xray' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#78716c]">Lens focus</span>
            <div className="flex flex-wrap gap-1.5">
              {XRAY_FOCUSES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setXrayFocus(f.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] transition-colors ${
                    xrayFocus === f.id
                      ? 'bg-[#1c1917] text-[#faf8f4]'
                      : 'border border-[#e7e2d8] bg-white text-[#57534e] hover:border-[#1c1917]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'crucible' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#78716c]">Colliding minds ({lensIds.length}/3)</span>
            <div className="flex flex-wrap gap-1.5">
              {CRUCIBLE_LENSES.map((lens) => {
                const active = lensIds.includes(lens.id);
                return (
                  <button
                    key={lens.id}
                    type="button"
                    onClick={() => toggleLens(lens.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] transition-colors ${
                      active
                        ? 'bg-[#1c1917] text-[#faf8f4]'
                        : 'border border-[#e7e2d8] bg-white text-[#57534e] hover:border-[#1c1917]'
                    }`}
                  >
                    {lens.shortName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Inline Status & Result */}
      {(error || (record && !busy)) && (
        <div className="border-t border-[#efeae0] p-5">
          {error && <p className="text-sm text-[#b91c1c]">{error}</p>}

          {record && !busy && (
            <div className="space-y-3">
              {body && (
                <p className="font-editorial text-[17px] leading-relaxed text-[#1c1917]">“{body}”</p>
              )}
              {verdict && (
                <p className="border-l-2 border-[#b91c1c]/60 pl-3 text-sm italic text-[#44403c]">
                  {verdict}
                </p>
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
      )}
    </div>
  );
}
