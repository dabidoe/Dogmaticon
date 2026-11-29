import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ImagePlus,
  Link2,
  Loader2,
  LogIn,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { OPERATOR_MAP } from '../../shared/schema.js';
import {
  formatCompactBreakdown,
  normalizeBeliefIr,
  scoreWorldviewMix,
} from '../../shared/beliefIr.js';
import type { BeliefIr, ByokSettings, QuotaStatus, WorldviewMix } from '../lib/types';
import { ApiError, postChat } from '../lib/api';

interface ThreadMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  url?: string;
  imagePreview?: string;
  ir?: BeliefIr | null;
  worldviewMix?: WorldviewMix | null;
  compactReply?: string | null;
  suggestedFollowups?: string[];
}

interface StarterExample {
  id: string;
  label: string;
  sourceText: string;
  rawIr: Record<string, unknown>;
}

const INSTANT_EXAMPLES: StarterExample[] = [
  {
    id: 'hustle-tweet',
    label: 'Founder hustle tweet',
    sourceText: 'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax on your potential.',
    rawIr: {
      title: 'Anti-Comfort High-Agency Maxim',
      summary: 'Frames personal agency as the sole engine of outcomes and recasts comfort as a compounding hidden cost rather than a good.',
      verdict: 'Your dogma has been examined. Three unexamined axioms detected. Calvinism with a standing desk.',
      axioms: [
        { id: 'a1', claim: 'Individual agency is the only reliable force behind outcomes.', provenance: 'explicit_in_text', quote: 'Nobody is coming to save you' },
        { id: 'a2', claim: 'Unrealized personal potential is a moral failure.', provenance: 'reconstructed_assumption', quote: null },
      ],
      values: [
        { key: 'agency', polarity: 'promote', weight: 1.0, quote: 'Nobody is coming to save you' },
        { key: 'ambition', polarity: 'promote', weight: 0.9, quote: 'your potential' },
        { key: 'autonomy', polarity: 'promote', weight: 0.75, quote: 'Stop waiting for permission' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.9, quote: 'comfort is just a slow tax' },
      ],
      operators: [
        { op: 'REVALUE', target: 'comfort', effect: 'comfort → hidden compounding cost ("slow tax")', quote: 'comfort is just a slow tax on your potential' },
        { op: 'DECOUPLE', target: 'permission → action', effect: 'severs institutional approval from legitimate action', quote: 'Stop waiting for permission' },
      ],
      constraints: ['reject(waiting_for_permission)', 'reject(external_rescue)'],
    },
  },
  {
    id: 'marcus-quote',
    label: 'Marcus Aurelius',
    sourceText: 'You have power over your mind — not outside events. Realize this, and you will find strength.',
    rawIr: {
      title: 'Dichotomy of Control',
      summary: 'Draws a hard boundary between internal judgment and external fortune, locating strength strictly inside cognitive sovereignty.',
      verdict: 'Clean boundary hygiene. Quietly assumes the mind itself is not an outside event.',
      axioms: [
        { id: 'a1', claim: 'Internal judgment is wholly within one’s control; external events are not.', provenance: 'explicit_in_text', quote: 'You have power over your mind — not outside events.' },
        { id: 'a2', claim: 'Emotional resilience follows directly from accepting this boundary.', provenance: 'reconstructed_assumption', quote: null },
      ],
      values: [
        { key: 'virtue', polarity: 'promote', weight: 0.95, quote: 'find strength' },
        { key: 'agency', polarity: 'promote', weight: 0.9, quote: 'power over your mind' },
        { key: 'truth', polarity: 'promote', weight: 0.75, quote: 'Realize this' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.5, quote: null },
      ],
      operators: [
        { op: 'DECOMPOSE', target: 'experience', effect: 'splits world into {internal mind, external events}', quote: 'your mind — not outside events' },
        { op: 'PERSPECTIVE_SHIFT', target: 'source of strength', effect: 'moves control from circumstances to judgment', quote: 'Realize this, and you will find strength.' },
      ],
      constraints: ['reject(dependence_on_external_outcomes)'],
    },
  },
  {
    id: 'angry-rant',
    label: 'Angry rant (try Agape)',
    sourceText: 'Everybody around here is fake as hell. Nobody actually gives a damn about anyone unless they need something.',
    rawIr: {
      title: 'Cynical Alienation & Transactional Reciprocity',
      summary: 'Generalizes painful interpersonal disappointment into a universal law that social care is purely transactional.',
      verdict: 'High heat, bruised solidarity underneath. Try applying the Agape lens to see what it is actually asking for.',
      axioms: [
        { id: 'a1', claim: 'Apparent social warmth is covertly transactional.', provenance: 'explicit_in_text', quote: 'unless they need something' },
        { id: 'a2', claim: 'Genuine non-transactional care ought to exist between people.', provenance: 'reconstructed_assumption', quote: null },
      ],
      values: [
        { key: 'truth', polarity: 'promote', weight: 0.85, quote: 'fake as hell' },
        { key: 'solidarity', polarity: 'promote', weight: 0.75, quote: null },
        { key: 'honor', polarity: 'subordinate', weight: 0.8, quote: 'fake as hell' },
        { key: 'community', polarity: 'subordinate', weight: 0.4, quote: 'Everybody around here' },
      ],
      operators: [
        { op: 'ABSTRACT', target: 'local hurt', effect: 'elevates local disappointment into universal rule ("Everybody")', quote: 'Everybody around here is fake as hell.' },
        { op: 'DOUBT', target: 'altruism', effect: 'treats expressed care as self-interested cover', quote: 'Nobody actually gives a damn about anyone unless they need something.' },
      ],
      constraints: ['reject(performative_niceness)', 'reject(transactional_relationships)'],
    },
  },
];

function detectUrl(raw: string): string | null {
  const t = raw.trim();
  return /^https?:\/\/\S+$/i.test(t) ? t : null;
}

/** Auto-link operator IDs (e.g. REVALUE, DECOUPLE) inside prose replies straight to the Guide. */
function renderLinkedProse(text: string, onOpenGuide: (anchor: string) => void) {
  const opIds = Object.keys(OPERATOR_MAP).join('|');
  const regex = new RegExp(`\\b(${opIds})\\b`, 'g');
  const paragraphs = text.split(/\n{2,}/);
  return paragraphs.map((para, pIdx) => {
    const parts = para.split(regex);
    return (
      <p key={pIdx} className={pIdx > 0 ? 'mt-2.5 leading-relaxed' : 'leading-relaxed'}>
        {parts.map((part, idx) => {
          if (OPERATOR_MAP[part]) {
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onOpenGuide(`op-${part}`)}
                className="mx-0.5 inline-flex items-center rounded-sm bg-[#f3efe7] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#1c1917] underline decoration-[#a8a29e] underline-offset-2 hover:bg-[#e7e2d8]"
                title={`Read about ${OPERATOR_MAP[part].label} in the Guide`}
              >
                {part}
              </button>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </p>
    );
  });
}

function BeliefCard({
  ir,
  mix,
  compactReply,
  onOpenGuide,
}: {
  ir: BeliefIr;
  mix: WorldviewMix | null;
  compactReply: string | null;
  onOpenGuide: (anchor: string) => void;
}) {
  const [showIr, setShowIr] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!compactReply) return;
    try {
      await navigator.clipboard.writeText(compactReply);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mt-3 rounded-sm border border-[#e7e2d8] bg-white p-4 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ece3] pb-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            This post is
          </div>
          <h3 className="font-editorial text-lg text-[#1c1917]">{ir.title}</h3>
        </div>
        <div className="flex items-center gap-1.5">
          {compactReply && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-sm border border-[#e7e2d8] px-2 py-1 text-[11px] text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy @dogmaticon'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowIr((v) => !v)}
            className="inline-flex items-center gap-1 rounded-sm border border-[#e7e2d8] px-2 py-1 font-mono text-[11px] text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]"
          >
            <Code2 className="h-3 w-3" />
            {showIr ? 'Hide IR' : 'Inspect IR'}
          </button>
        </div>
      </div>

      {/* Deterministic Worldview Mix */}
      {mix && mix.matches.length > 0 && (
        <div className="mt-3 space-y-2">
          {mix.matches.map((m) => (
            <div key={m.id}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => onOpenGuide(`wv-${m.id}`)}
                  className="font-medium text-[#1c1917] underline decoration-[#d6d0c4] underline-offset-2 hover:decoration-[#1c1917]"
                >
                  {m.name}
                </button>
                <span className="font-mono text-xs font-semibold text-[#1c1917]">{m.percent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#f3efe7]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${m.percent}%`, backgroundColor: m.color }}
                />
              </div>
              {m.matchedValues.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-[#78716c]">
                  <span>matched on</span>
                  {m.matchedValues.map((mv) => (
                    <button
                      key={mv.key}
                      type="button"
                      onClick={() => onOpenGuide(`val-${mv.key}`)}
                      className="rounded-sm bg-[#faf8f4] px-1 py-0.5 font-mono text-[#57534e] hover:bg-[#efeae0]"
                    >
                      {mv.polarity === 'promote' ? '↑' : '↓'} {mv.key}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div className="pt-0.5 text-[11px] text-[#78716c]">
            Computed deterministically from values &amp; operators —{' '}
            <button
              type="button"
              onClick={() => onOpenGuide('scoring')}
              className="underline hover:text-[#1c1917]"
            >
              how the % works
            </button>
          </div>
        </div>
      )}

      {/* Values */}
      {ir.values.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            Values
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ir.values.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => onOpenGuide(`val-${v.key}`)}
                className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs ${
                  v.polarity === 'promote'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:border-emerald-400'
                    : 'border-rose-200 bg-rose-50/70 text-rose-950 hover:border-rose-400'
                }`}
                title={v.quote ? `Quote: "${v.quote}"` : `Click to read about ${v.label}`}
              >
                <span>{v.polarity === 'promote' ? '↑' : '↓'}</span>
                <span className="font-medium">{v.label}</span>
                <span className="font-mono text-[10px] opacity-70">{v.weight.toFixed(1)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Axioms */}
      {ir.axioms.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            Axioms &amp; Unspoken Assumptions
          </div>
          <ul className="space-y-1.5 text-xs text-[#292524]">
            {ir.axioms.map((a) => (
              <li key={a.id} className="rounded-sm bg-[#faf8f4] px-2.5 py-2">
                <div className="flex items-start justify-between gap-2">
                  <span>{a.claim}</span>
                  <span
                    className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] ${
                      a.provenance === 'explicit_in_text'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {a.provenance === 'explicit_in_text' ? 'explicit' : 'unspoken'}
                  </span>
                </div>
                {a.quote && (
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-[#78716c]">
                    {a.span?.verified && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" />}
                    <span className="italic">“{a.quote}”</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Cognitive Operators */}
      {ir.operators.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            Reasoning Moves
          </div>
          <div className="space-y-1.5">
            {ir.operators.map((op) => (
              <div key={`${op.op}-${op.order}`} className="flex flex-wrap items-baseline gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onOpenGuide(`op-${op.op}`)}
                  className="rounded-sm bg-[#1c1917] px-1.5 py-0.5 font-mono text-[10px] text-white hover:bg-[#44403c]"
                >
                  {op.op}
                </button>
                <span className="text-[#292524]">{op.effect}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verdict */}
      {ir.verdict && (
        <div className="mt-4 border-t border-[#f0ece3] pt-3 text-xs italic text-[#57534e]">
          “{ir.verdict}”
        </div>
      )}

      {/* Collapsible raw Belief IR JSON */}
      {showIr && (
        <div className="mt-3 overflow-x-auto rounded-sm bg-[#1c1917] p-3 font-mono text-[11px] text-[#e7e2d8]">
          <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#a8a29e]">
            <span>Belief IR v{ir.schemaVersion} (JSON)</span>
            <button
              type="button"
              onClick={() => onOpenGuide('belief-ir')}
              className="underline hover:text-white"
            >
              Spec →
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words">{JSON.stringify({ ir, worldviewMix: mix }, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

export function ChatPlayground({
  byok,
  quota,
  authEnabled,
  isSignedIn,
  onSignIn,
  onQuotaUpdate,
  onOpenGuide,
}: {
  byok: ByokSettings;
  quota: QuotaStatus | null;
  authEnabled: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onQuotaUpdate: (q: QuotaStatus) => void;
  onOpenGuide: (anchor?: string) => void;
}) {
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [currentIr, setCurrentIr] = useState<BeliefIr | null>(null);
  const [currentMix, setCurrentMix] = useState<WorldviewMix | null>(null);
  const [draft, setDraft] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginPrompt, setLoginPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  const loadInstantExample = (ex: StarterExample) => {
    const ir = normalizeBeliefIr(
      { ...ex.rawIr, source: { text: ex.sourceText } },
      ex.sourceText,
    ) as unknown as BeliefIr;
    const mix = scoreWorldviewMix(ir) as unknown as WorldviewMix;
    const compact = formatCompactBreakdown(ir, mix);
    setCurrentIr(ir);
    setCurrentMix(mix);
    setError(null);
    setLoginPrompt(false);
    setMessages([
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: ex.sourceText,
      },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        content: ir.summary || '',
        ir,
        worldviewMix: mix,
        compactReply: compact,
        suggestedFollowups: [
          'Apply the Agape lens to this',
          mix.matches[0] ? `Why did this score ${mix.matches[0].percent}% ${mix.matches[0].name}?` : 'Explain the hidden axioms',
          'Rewrite this from an Epicurean worldview',
          'Give me the strongest counterargument',
        ],
      },
    ]);
  };

  const attachFile = (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Image is larger than 4 MB. Try a smaller screenshot.');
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

  const sendMessage = async (overrideText?: string, forceParse = false) => {
    const text = (overrideText ?? draft).trim();
    const img = overrideText ? null : attachedImage;
    if (!text && !img) return;
    if (busy) return;

    const detectedUrl = detectUrl(text);
    const userMsg: ThreadMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || '(Screenshot attached)',
      url: detectedUrl || undefined,
      imagePreview: img || undefined,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!overrideText) {
      setDraft('');
      setAttachedImage(null);
    }
    setBusy(true);
    setError(null);
    setLoginPrompt(false);

    try {
      const history = nextMessages
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));
      const res = await postChat(
        {
          message: text,
          url: detectedUrl || '',
          imageDataUrl: img || '',
          history: history.slice(0, -1),
          currentIr: forceParse ? null : currentIr,
          currentMix: forceParse ? null : currentMix,
          forceParse,
        },
        byok,
      );

      if (res.quota) onQuotaUpdate(res.quota);
      if (res.ir) {
        setCurrentIr(res.ir);
        setCurrentMix(res.worldviewMix);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          ir: res.ir,
          worldviewMix: res.worldviewMix,
          compactReply: res.compactReply,
          suggestedFollowups: res.suggestedFollowups,
        },
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'LOGIN_REQUIRED') {
        setLoginPrompt(true);
      }
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const resetThread = () => {
    setMessages([]);
    setCurrentIr(null);
    setCurrentMix(null);
    setError(null);
    setLoginPrompt(false);
    setDraft('');
    setAttachedImage(null);
  };

  const detectedUrl = detectUrl(draft);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      {/* Empty state */}
      {messages.length === 0 ? (
        <div className="my-auto py-8">
          <div className="mb-6">
            <h1 className="font-editorial text-3xl tracking-tight text-[#1c1917] sm:text-4xl">
              What if belief systems were programmable?
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#57534e]">
              Drop in any post, quote, link, or screenshot. Dogmaticon compiles it into a structured{' '}
              <button
                type="button"
                onClick={() => onOpenGuide('belief-ir')}
                className="underline decoration-[#a8a29e] underline-offset-2 hover:text-[#1c1917]"
              >
                Belief IR
              </button>
              , scores it deterministically against open-source{' '}
              <button
                type="button"
                onClick={() => onOpenGuide('worldviews')}
                className="underline decoration-[#a8a29e] underline-offset-2 hover:text-[#1c1917]"
              >
                worldview models
              </button>
              , and lets you ask follow-ups — swap axioms, apply the{' '}
              <button
                type="button"
                onClick={() => onOpenGuide('lenses')}
                className="underline decoration-[#a8a29e] underline-offset-2 hover:text-[#1c1917]"
              >
                Agape lens
              </button>
              , or stress-test its hidden assumptions.
            </p>
          </div>

          <div className="mb-3 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#78716c]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Try an instant worked example (free, $0)</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {INSTANT_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => loadInstantExample(ex)}
                className="flex flex-col rounded-sm border border-[#e7e2d8] bg-white p-3 text-left transition hover:border-[#1c1917]"
              >
                <span className="text-xs font-semibold text-[#1c1917]">{ex.label}</span>
                <span className="mt-1 line-clamp-3 text-xs leading-relaxed text-[#78716c]">
                  “{ex.sourceText}”
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Active conversation thread */
        <div className="flex-1 space-y-5 py-4">
          <div className="flex items-center justify-between border-b border-[#efeae0] pb-2">
            <span className="text-xs text-[#78716c]">
              {currentIr ? `Active IR: ${currentIr.title}` : 'Belief Compiler Thread'}
            </span>
            <button
              type="button"
              onClick={resetThread}
              className="inline-flex items-center gap-1 text-xs text-[#78716c] hover:text-[#1c1917]"
            >
              <RotateCcw className="h-3 w-3" />
              New passage
            </button>
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
            >
              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-sm bg-[#1c1917] px-4 py-2.5 text-sm text-[#faf8f4]">
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Uploaded screenshot"
                      className="mb-2 max-h-48 rounded-sm border border-white/15 object-contain"
                    />
                  )}
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                </div>
              ) : (
                <div className="w-full text-sm text-[#1c1917]">
                  <div className="leading-relaxed">
                    {renderLinkedProse(msg.content, (anchor) => onOpenGuide(anchor))}
                  </div>
                  {msg.ir && (
                    <BeliefCard
                      ir={msg.ir}
                      mix={msg.worldviewMix || null}
                      compactReply={msg.compactReply || null}
                      onOpenGuide={(anchor) => onOpenGuide(anchor)}
                    />
                  )}
                  {msg.suggestedFollowups && msg.suggestedFollowups.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {msg.suggestedFollowups.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={busy}
                          onClick={() => sendMessage(chip)}
                          className="rounded-sm border border-[#e7e2d8] bg-white px-2.5 py-1 text-xs text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917] disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-[#78716c]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Compiling belief structure…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Login gate banner */}
      {loginPrompt && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div>
            <div className="font-semibold">Sign in to keep analyzing</div>
            <div className="mt-0.5 text-amber-900">
              You’ve used your free anonymous runs. Sign in with Google for more daily runs, or add your own API key in Settings.
            </div>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#1c1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#44403c]"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign in with Google
          </button>
        </div>
      )}

      {error && !loginPrompt && (
        <div className="mb-3 rounded-sm border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
          {error}
        </div>
      )}

      {/* Composer */}
      <div
        className="sticky bottom-0 border-t border-[#efeae0] bg-[#faf8f4] pb-4 pt-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0] || null;
          attachFile(file);
        }}
      >
        <div className="rounded-sm border border-[#d6d0c4] bg-white p-2.5 shadow-xs focus-within:border-[#1c1917]">
          {attachedImage && (
            <div className="mb-2 flex items-center gap-2">
              <img
                src={attachedImage}
                alt="Attached screenshot"
                className="h-14 w-14 rounded-sm border border-[#e7e2d8] object-cover"
              />
              <span className="text-xs text-[#57534e]">Screenshot attached</span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="ml-auto rounded-sm p-1 text-[#78716c] hover:text-[#1c1917]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {detectedUrl && (
            <div className="mb-1.5 inline-flex items-center gap-1 rounded-sm bg-[#f3efe7] px-2 py-0.5 text-[11px] text-[#57534e]">
              <Link2 className="h-3 w-3" />
              <span>Link detected — will extract &amp; compile</span>
            </div>
          )}

          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => {
              const items = e.clipboardData?.items;
              if (!items) return;
              for (const item of items) {
                if (item.type.startsWith('image/')) {
                  attachFile(item.getAsFile());
                  break;
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              currentIr
                ? 'Ask a follow-up (“rewrite as Stoic”, “apply Agape”, “why 30% VC?”) or drop a new screenshot/link…'
                : 'Paste a post, drop a screenshot, or paste any public link…'
            }
            className="w-full resize-none bg-transparent text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => attachFile(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs text-[#78716c] hover:bg-[#f3efe7] hover:text-[#1c1917]"
                title="Attach a screenshot"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Screenshot</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('how-it-works')}
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs text-[#78716c] hover:bg-[#f3efe7] hover:text-[#1c1917]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Guide</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {quota && !byok.apiKey && (
                <span className="text-[11px] text-[#78716c]">
                  {quota.remaining} / {quota.limit} {isSignedIn ? 'runs left today' : authEnabled ? 'free runs before login' : 'free runs left'}
                </span>
              )}
              {byok.apiKey && (
                <span className="font-mono text-[11px] text-emerald-800">BYOK active</span>
              )}
              <button
                type="button"
                disabled={busy || (!draft.trim() && !attachedImage)}
                onClick={() => sendMessage()}
                className="inline-flex items-center gap-1 rounded-sm bg-[#1c1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#44403c] disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUp className="h-3.5 w-3.5" />}
                <span>{currentIr && !detectedUrl && !attachedImage ? 'Ask' : 'Examine'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
