import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ImagePlus,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react';
import {
  ApiError,
  fetchRecord,
  patchVisibility,
  postChat,
} from '../lib/api';
import type {
  BeliefIr,
  ByokSettings,
  QuotaStatus,
  TransformResult,
  WorldviewMix,
} from '../lib/types';
import type { AuthUser } from '../lib/firebase';
import { findEditorialCase } from '../content/cases';
import { ArgumentSpread } from './ArgumentSpread';

interface ExamineWorkspaceState {
  sourceText: string;
  ir: BeliefIr | null;
  worldviewMix: WorldviewMix | null;
  transform: TransformResult | null;
  compactReply: string | null;
  slug: string | null;
  visibility: 'private' | 'public' | null;
  qa: Array<{ id: string; q: string; a: string }>;
}

const STORAGE_KEY = 'dogmaticon.examineWorkspace.v1';

const QUICK_PREMISES = [
  { label: 'Stoicism', instruction: 'Rewrite under Stoic axioms (virtue as sole good, external events indifferent)' },
  { label: 'Epicureanism', instruction: 'Rewrite under Epicurean axioms (tranquility, sufficiency, rejecting status games)' },
  { label: 'Civic Solidarity', instruction: 'Rewrite under Communitarian / Civic Solidarity axioms' },
  { label: 'Utilitarianism', instruction: 'Rewrite under strict Utilitarian expected-welfare axioms' },
  { label: 'Agape Lens', instruction: 'Apply the Agape lens: preserve emotional intensity and human needs, suspend hostile attribution' },
];

function detectUrl(raw: string): string | null {
  const t = raw.trim();
  return /^https?:\/\/\S+$/i.test(t) ? t : null;
}

function loadSavedWorkspace(): ExamineWorkspaceState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage errors
  }
  return {
    sourceText: '',
    ir: null,
    worldviewMix: null,
    transform: null,
    compactReply: null,
    slug: null,
    visibility: null,
    qa: [],
  };
}

export function ExamineView({
  fromSlug,
  initialPrompt,
  onClearInitialPrompt,
  byok,
  quota,
  authEnabled,
  authUser,
  authError,
  onSignIn,
  onSignOut,
  onOpenSettings,
  onQuotaUpdate,
  onOpenMethod,
}: {
  fromSlug: string | null;
  initialPrompt?: { text: string; imageDataUrl?: string | null; transformInstruction?: string } | null;
  onClearInitialPrompt?: () => void;
  byok: ByokSettings;
  quota: QuotaStatus | null;
  authEnabled: boolean;
  authUser: AuthUser | null;
  authError?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
  onQuotaUpdate: (q: QuotaStatus) => void;
  onOpenMethod: (anchor?: string) => void;
}) {
  const [ws, setWs] = useState<ExamineWorkspaceState>(() => loadSavedWorkspace());
  const [draft, setDraft] = useState<string>(() => {
    try {
      return sessionStorage.getItem('dogmaticon.examineDraft') || '';
    } catch {
      return '';
    }
  });
  const [transformInput, setTransformInput] = useState('Rewrite under Stoic axioms');
  const [askInput, setAskInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [busy, setBusy] = useState<'examine' | 'transform' | 'ask' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loginPrompt, setLoginPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const askInputRef = useRef<HTMLInputElement | null>(null);

  // Persist workspace & draft in sessionStorage so opening Method never wipes work
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
    } catch {
      // Ignore storage errors
    }
  }, [ws]);

  useEffect(() => {
    try {
      sessionStorage.setItem('dogmaticon.examineDraft', draft);
    } catch {
      // Ignore storage errors
    }
  }, [draft]);

  // Preload from `?from=<slug>` when arriving via "Try another premise"
  useEffect(() => {
    if (!fromSlug) return;
    const curated = findEditorialCase(fromSlug);
    if (curated) {
      setDraft(curated.sourceText);
      setWs({
        sourceText: curated.sourceText,
        ir: curated.ir,
        worldviewMix: curated.worldviewMix,
        transform: null,
        compactReply: null,
        slug: null,
        visibility: null,
        qa: [],
      });
      return;
    }
    fetchRecord(fromSlug)
      .then((res) => {
        const text = res.record.ir?.source?.text || res.record.swap?.source?.text || '';
        if (!text) return;
        setDraft(text);
        setWs({
          sourceText: text,
          ir: res.record.ir || null,
          worldviewMix: res.record.worldviewMix || null,
          transform: null,
          compactReply: null,
          slug: null,
          visibility: null,
          qa: [],
        });
      })
      .catch(() => {
        // Ignore if private/missing
      });
  }, [fromSlug]);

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

  // Auto-run when handed off from the homepage prompt window
  useEffect(() => {
    if (!initialPrompt) return;
    const { text, imageDataUrl, transformInstruction } = initialPrompt;
    setDraft(text || '');
    if (transformInstruction) setTransformInput(transformInstruction);
    onClearInitialPrompt?.();
    void runExamine(transformInstruction || '', text, imageDataUrl || null);
  }, [initialPrompt]);

  const runExamine = async (withTransform = '', overrideText?: string, overrideImage?: string | null) => {
    const text = (overrideText !== undefined ? overrideText : draft).trim();
    const img = overrideImage !== undefined ? overrideImage : attachedImage;
    if (!text && !img) return;
    setBusy(withTransform ? 'transform' : 'examine');
    setError(null);
    setLoginPrompt(false);

    const detectedUrl = detectUrl(text);
    try {
      const res = await postChat(
        {
          message: text,
          url: detectedUrl || '',
          imageDataUrl: img || '',
          forceParse: true,
          transformInstruction: withTransform || undefined,
        },
        byok,
      );
      if (res.quota) onQuotaUpdate(res.quota);
      setWs({
        sourceText: res.ir?.source?.text || text || '(Screenshot)',
        ir: res.ir,
        worldviewMix: res.worldviewMix,
        transform: res.transform || null,
        compactReply: res.compactReply,
        slug: res.slug || null,
        visibility: res.visibility || 'private',
        qa: [],
      });
      setAttachedImage(null);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.quota) onQuotaUpdate(err.quota);
        if (err.code === 'LOGIN_REQUIRED') setLoginPrompt(true);
      }
      setError(err instanceof Error ? err.message : 'Could not examine that passage.');
    } finally {
      setBusy(null);
    }
  };

  const runTransformOnActive = async (instruction: string) => {
    if (!ws.ir || !instruction.trim()) return;
    setBusy('transform');
    setError(null);
    setLoginPrompt(false);

    try {
      const res = await postChat(
        {
          message: instruction.trim(),
          currentIr: ws.ir,
          currentMix: ws.worldviewMix,
          transformInstruction: instruction.trim(),
        },
        byok,
      );
      if (res.quota) onQuotaUpdate(res.quota);
      setWs((prev) => ({
        ...prev,
        transform: res.transform || prev.transform,
        compactReply: res.compactReply || prev.compactReply,
        slug: res.slug || prev.slug,
        visibility: res.visibility || prev.visibility,
      }));
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.quota) onQuotaUpdate(err.quota);
        if (err.code === 'LOGIN_REQUIRED') setLoginPrompt(true);
      }
      setError(err instanceof Error ? err.message : 'Transform failed.');
    } finally {
      setBusy(null);
    }
  };

  const runAskOnActive = async () => {
    const q = askInput.trim();
    if (!ws.ir || !q) return;
    setBusy('ask');
    setError(null);
    try {
      const res = await postChat(
        {
          message: q,
          currentIr: ws.ir,
          currentMix: ws.worldviewMix,
        },
        byok,
      );
      if (res.quota) onQuotaUpdate(res.quota);
      setWs((prev) => ({
        ...prev,
        qa: [...prev.qa, { id: `qa-${Date.now()}`, q, a: res.reply }],
      }));
      setAskInput('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.quota) onQuotaUpdate(err.quota);
        if (err.code === 'LOGIN_REQUIRED') setLoginPrompt(true);
      }
      setError(err instanceof Error ? err.message : 'Question failed.');
    } finally {
      setBusy(null);
    }
  };

  const toggleActiveVisibility = async () => {
    if (!ws.slug) return;
    const next = ws.visibility === 'public' ? 'private' : 'public';
    const updated = await patchVisibility(ws.slug, next);
    setWs((prev) => ({ ...prev, visibility: updated.visibility }));
  };

  const resetWorkspace = () => {
    setDraft('');
    setAttachedImage(null);
    setError(null);
    setWs({
      sourceText: '',
      ir: null,
      worldviewMix: null,
      transform: null,
      compactReply: null,
      slug: null,
      visibility: null,
      qa: [],
    });
  };

  const detectedUrl = detectUrl(draft);

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      {/* Workspace Header with Auth, Quota & BYOK tucked cleanly inside Examine */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e4e7] pb-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#71717a]">
            Examine Workspace
          </div>
          <h1 className="font-display text-3xl text-[#0a0a0a] sm:text-4xl">
            Examine a passage
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {quota && !byok.apiKey && (
            <span className="font-mono text-[11px] text-[#71717a]">
              {quota.remaining}/{quota.limit} {authUser ? 'runs left today' : 'free runs'}
            </span>
          )}
          {byok.apiKey && (
            <span className="rounded-none bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-900">
              BYOK active
            </span>
          )}
          {authUser ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 rounded-none border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs text-[#3f3f46] hover:border-[#0a0a0a]"
            >
              <LogOut className="h-3 w-3" />
              Sign out
            </button>
          ) : (
            authEnabled && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1 rounded-none border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs font-medium text-[#0a0a0a] hover:border-[#0a0a0a]"
              >
                <LogIn className="h-3 w-3" />
                Sign in
              </button>
            )
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 rounded-none border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs text-[#3f3f46] hover:border-[#0a0a0a]"
          >
            <Settings2 className="h-3 w-3" />
            Settings
          </button>
        </div>
      </div>

      {/* Input Composer */}
      <section
        className="rounded-none border border-[#0a0a0a] bg-white p-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          attachFile(e.dataTransfer.files?.[0] || null);
        }}
      >
        {attachedImage && (
          <div className="mb-2.5 flex items-center gap-2 rounded-none bg-[#f4f4f5] p-1.5">
            <img src={attachedImage} alt="Screenshot" className="h-12 w-12 rounded-none object-cover" />
            <span className="text-xs text-[#3f3f46]">Screenshot attached</span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="ml-auto p-1 text-[#71717a] hover:text-[#0a0a0a]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {detectedUrl && (
          <div className="mb-2 inline-flex items-center gap-1 rounded-none bg-[#e4e4e7] px-2 py-0.5 text-[11px] text-[#3f3f46]">
            <Link2 className="h-3 w-3" />
            Link detected — will extract &amp; examine
          </div>
        )}

        <textarea
          rows={3}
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
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              runExamine();
            }
          }}
          placeholder="Paste a tweet, paragraph, EULA clause, public URL, or Ctrl+V a screenshot…"
          className="w-full resize-none bg-transparent font-reading text-lg leading-relaxed text-[#0a0a0a] placeholder:font-sans placeholder:text-sm placeholder:text-[#a1a1aa] focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4e7] pt-3">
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
              className="inline-flex items-center gap-1 rounded-none px-2 py-1 text-xs text-[#71717a] hover:bg-[#e4e4e7] hover:text-[#0a0a0a]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Screenshot
            </button>
            {ws.ir && (
              <button
                type="button"
                onClick={resetWorkspace}
                className="inline-flex items-center gap-1 rounded-none px-2 py-1 text-xs text-[#71717a] hover:bg-[#e4e4e7] hover:text-[#0a0a0a]"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(busy) || (!draft.trim() && !attachedImage)}
              onClick={() => runExamine()}
              className="inline-flex items-center gap-1.5 rounded-none bg-[#0a0a0a] px-3.5 py-1.5 text-xs font-medium text-[#f4f4f5] hover:bg-[#3a3530] disabled:opacity-40"
            >
              {busy === 'examine' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUp className="h-3.5 w-3.5" />}
              Examine passage
            </button>
          </div>
        </div>
      </section>

      {loginPrompt && (
        <div className="mt-4 space-y-2 rounded-none border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>You’ve used your free anonymous runs. Sign in with Google or add a BYOK key in Settings.</span>
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-none bg-[#0a0a0a] px-3 py-1 text-xs font-medium text-white"
            >
              Sign in with Google
            </button>
          </div>
          {authError && (
            <div className="text-[11px] font-medium text-rose-800">{authError}</div>
          )}
        </div>
      )}
      {error && !loginPrompt && (
        <div className="mt-4 rounded-none border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
          {error}
        </div>
      )}

      {/* Active Passage Spread + Premise Controls (analysis first, then premise swap) */}
      {ws.ir && (
        <div className="mt-10 space-y-8">
          <ArgumentSpread
            key={ws.sourceText}
            headline={ws.ir.title}
            dek={ws.ir.summary}
            sourceLabel={ws.ir.source.author || (ws.ir.source.url ? ws.ir.source.url : 'Examined passage')}
            sourceText={ws.sourceText}
            ir={ws.ir}
            worldviewMix={ws.worldviewMix}
            transform={ws.transform}
            compactReply={ws.compactReply}
            slug={ws.slug}
            visibility={ws.visibility}
            canManageVisibility={Boolean(ws.slug)}
            onToggleVisibility={ws.slug ? toggleActiveVisibility : undefined}
            onOpenMethod={onOpenMethod}
            argumentActions={
              <>
                {/* Premise Transform Bar bound strictly to THIS passage */}
                <div className="border border-[#0a0a0a] bg-white p-4">
                  <div className="font-mono text-[11px] font-medium uppercase text-[#0044cc]">
                    Swap a premise on this passage
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      type="text"
                      aria-label="Replacement premise"
                      value={transformInput}
                      onChange={(e) => setTransformInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          runTransformOnActive(transformInput);
                        }
                      }}
                      placeholder="e.g. Rewrite under Stoic axioms, or apply the Agape lens"
                      className="min-w-[220px] flex-1 border border-[#e4e4e7] bg-[#f4f4f5] px-3 py-1.5 text-xs text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busy) || !transformInput.trim()}
                      onClick={() => runTransformOnActive(transformInput)}
                      className="inline-flex items-center gap-1.5 bg-[#0044cc] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#003399] disabled:opacity-40"
                    >
                      {busy === 'transform' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Swap premise
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {QUICK_PREMISES.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => {
                          setTransformInput(qp.instruction);
                          runTransformOnActive(qp.instruction);
                        }}
                        className="border border-[#e4e4e7] bg-[#f4f4f5] px-2 py-0.5 text-[11px] text-[#3f3f46] hover:border-[#0a0a0a] hover:text-[#0a0a0a] disabled:opacity-40"
                      >
                        {qp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Q&A anchored to THIS passage */}
                <section className="border-t border-[#e4e4e7] pt-6">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#71717a]">
                    Ask about this argument (Agape lens, steelman, counterargument)
                  </div>
                  <button
                    type="button"
                    className="mt-2 text-xs text-[#0044cc] underline underline-offset-4"
                    onClick={() => {
                      setAskInput('What is ambiguous in this passage, and what alternative readings does its wording support?');
                      askInputRef.current?.focus();
                    }}
                  >
                    Explore alternative readings
                  </button>
                  <div className="mt-2 flex gap-2">
                    <input
                      ref={askInputRef}
                      aria-label="Ask about this argument"
                      type="text"
                      value={askInput}
                      onChange={(e) => setAskInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          runAskOnActive();
                        }
                      }}
                      placeholder="e.g. Apply the Agape lens, or what assumption is most fragile?"
                      className="flex-1 rounded-none border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busy) || !askInput.trim()}
                      onClick={runAskOnActive}
                      className="inline-flex items-center gap-1 rounded-none border border-[#0a0a0a] bg-white px-3 py-1.5 text-xs font-medium text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white disabled:opacity-40"
                    >
                      {busy === 'ask' && <Loader2 className="h-3 w-3 animate-spin" />}
                      Ask
                    </button>
                  </div>

                  {ws.qa.length > 0 && (
                    <div className="mt-4 space-y-4">
                      {ws.qa.map((item) => (
                        <div key={item.id} className="border-l-2 border-[#e4e4e7] pl-4">
                          <div className="text-xs font-semibold text-[#0a0a0a]">{item.q}</div>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#27272a]">
                            {item.a}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            }
          />
        </div>
      )}
    </div>
  );
}
