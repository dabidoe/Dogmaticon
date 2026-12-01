import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ImagePlus, Link2, X } from 'lucide-react';
import { OPERATOR_MAP, OPERATOR_TAXONOMY } from '../shared/schema.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../shared/worldviews.js';
import type { BudgetStatus, ByokSettings, MeStatus, QuotaStatus } from './lib/types';
import {
  fetchBudget,
  fetchMe,
  loadByokSettings,
  saveByokSettings,
} from './lib/api';
import {
  isFirebaseClientConfigured,
  signInWithGoogle,
  signOutFirebase,
  subscribeFirebaseAuth,
  type AuthUser,
} from './lib/firebase';
import { CORE_CASES, CROSS_POLLINATION_CASES } from './content/cases';
import { CasesView } from './components/CasesView';
import { ExamineView } from './components/ExamineView';
import { MethodView } from './components/MethodView';
import { BotView } from './components/BotView';
import { ReceiptView } from './components/ReceiptView';
import { AdminView } from './components/AdminView';
import { SettingsDrawer } from './components/SettingsDrawer';

type RouteState =
  | { view: 'home' }
  | { view: 'cases' }
  | { view: 'examine'; fromSlug: string | null }
  | { view: 'method'; anchor: string | null }
  | { view: 'bot' }
  | { view: 'receipt'; slug: string }
  | { view: 'admin' };

function parseLocation(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash ? window.location.hash.slice(1) : null;
  const params = new URLSearchParams(window.location.search);

  if (path === '/admin') return { view: 'admin' };
  if (path === '/cases') return { view: 'cases' };
  if (path === '/examine') return { view: 'examine', fromSlug: params.get('from') };
  if (path === '/bot') return { view: 'bot' };
  if (path === '/method' || path === '/docs' || path === '/guide') {
    return { view: 'method', anchor: hash };
  }
  const wvMatch = path.match(/^\/method\/worldviews\/([^/]+)$/);
  if (wvMatch?.[1]) {
    return { view: 'method', anchor: `wv-${decodeURIComponent(wvMatch[1])}` };
  }
  if (path === '/method/worldviews') {
    return { view: 'method', anchor: 'worldviews' };
  }
  const slugMatch = path.match(/^\/s\/([^/]+)$/);
  if (slugMatch?.[1]) {
    return { view: 'receipt', slug: decodeURIComponent(slugMatch[1]) };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());
  const [byok, setByok] = useState<ByokSettings>(() => loadByokSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);

  // Homepage workbench handoff
  const [homeDraft, setHomeDraft] = useState('');
  const [homeMode, setHomeMode] = useState<'analyze' | 'transform'>('analyze');
  const [homeTransform, setHomeTransform] = useState('');
  const [homeImage, setHomeImage] = useState<string | null>(null);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<{
    text: string;
    imageDataUrl?: string | null;
    transformInstruction?: string;
  } | null>(null);
  const homeFileRef = useRef<HTMLInputElement | null>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [me, setMe] = useState<MeStatus | null>(null);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminSecret, setAdminSecret] = useState<string>(() => {
    try {
      return sessionStorage.getItem('dogmaticon.adminSecret') || '';
    } catch {
      return '';
    }
  });

  const firebaseClientReady = isFirebaseClientConfigured();

  const refreshStatus = async (secret = adminSecret) => {
    const [meRes, budgetRes] = await Promise.allSettled([
      fetchMe(secret),
      fetchBudget(),
    ]);
    if (meRes.status === 'fulfilled') {
      setMe(meRes.value);
      setQuota(meRes.value.quota);
    }
    if (budgetRes.status === 'fulfilled') {
      setBudget(budgetRes.value);
    }
  };

  useEffect(() => {
    let unsub: (() => void) | null = null;
    subscribeFirebaseAuth((u) => {
      setAuthUser(u);
      refreshStatus(adminSecret);
    }).then((fn) => {
      unsub = fn;
    });
    return () => {
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (path: string) => {
    try {
      window.history.pushState({}, '', path);
    } catch {
      // Ignore restricted history
    }
    const next = parseLocation();
    setRoute(next);
    if (next.view !== 'method' || !next.anchor) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openMethod = (anchor?: string) => {
    navigate(anchor ? `/method#${anchor}` : '/method');
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const user = await signInWithGoogle();
      setAuthUser(user);
      await refreshStatus(adminSecret);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setAuthUser(null);
    await refreshStatus(adminSecret);
  };

  const handleSaveAdminSecret = (secret: string) => {
    setAdminSecret(secret);
    try {
      if (secret) sessionStorage.setItem('dogmaticon.adminSecret', secret);
      else sessionStorage.removeItem('dogmaticon.adminSecret');
    } catch {
      // Ignore storage errors
    }
    refreshStatus(secret);
  };

  const handleSaveByok = (next: ByokSettings) => {
    setByok(next);
    saveByokSettings(next);
  };

  const navLinkClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(path);
  };

  const homeDetectedUrl = /^https?:\/\/\S+$/i.test(homeDraft.trim()) ? homeDraft.trim() : null;

  const attachHomeFile = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setHomeError('Please attach an image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setHomeError('Screenshot is larger than 4 MB. Try a smaller crop.');
      return;
    }
    setHomeError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setHomeImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitHomePrompt = () => {
    const text = homeDraft.trim();
    if (!text && !homeImage) return;
    setPendingPrompt({
      text,
      imageDataUrl: homeImage,
      transformInstruction: homeMode === 'transform' ? homeTransform.trim() : '',
    });
    setHomeDraft('');
    setHomeImage(null);
    navigate('/examine');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0a0a0a]">
      {/* Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#e4e4e7] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-8">
            <a
              href="/"
              onClick={navLinkClick('/')}
              className="text-base font-semibold tracking-[-0.02em] text-[#0a0a0a]"
            >
              Dogmaticon
            </a>

            <nav className="flex items-center gap-5 text-sm">
              <a
                href="/examine"
                onClick={navLinkClick('/examine')}
                className={`transition ${
                  route.view === 'examine'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Examine
              </a>
              <a
                href="/cases"
                onClick={navLinkClick('/cases')}
                className={`transition ${
                  route.view === 'cases'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Cases
              </a>
              <a
                href="/method"
                onClick={navLinkClick('/method')}
                className={`transition ${
                  route.view === 'method'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Method
              </a>
              <a
                href="/bot"
                onClick={navLinkClick('/bot')}
                className={`transition ${
                  route.view === 'bot'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Bot
              </a>
              {(me?.isAdmin || route.view === 'admin') && (
                <a
                  href="/admin"
                  onClick={navLinkClick('/admin')}
                  className={`font-mono transition ${
                    route.view === 'admin'
                      ? 'font-semibold text-[#0044cc]'
                      : 'text-[#71717a] hover:text-[#0a0a0a]'
                  }`}
                >
                  Admin
                </a>
              )}
            </nav>
          </div>

          <a
            href="/method"
            onClick={navLinkClick('/method')}
            className="hidden font-mono text-[11px] text-[#71717a] hover:text-[#0a0a0a] sm:inline"
          >
            MIT · Open Specification
          </a>
        </div>
        {authError && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-1.5 text-center text-xs text-red-900">
            {authError}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col px-4 sm:px-6">
        {route.view === 'home' && (
          <div className="mx-auto w-full max-w-5xl">
            {/* Hero + Workbench */}
            <section className="border-b border-[#e4e4e7] py-12 sm:py-16">
              <div className="mx-auto max-w-3xl">
                <h1 className="text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-[#0a0a0a] sm:text-5xl">
                  See the assumptions inside any argument.
                </h1>
                <p className="mt-4 text-base leading-relaxed text-[#52525b] sm:text-lg">
                  Paste a quote, post, or policy. Dogmaticon extracts its premises, reasoning moves, and value hierarchy—then lets you swap one premise to see what survives.
                </p>

                <div
                  className="mt-8 rounded-sm border border-[#d4d4d8] bg-white shadow-xs transition focus-within:border-[#0a0a0a]"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    attachHomeFile(e.dataTransfer.files?.[0] || null);
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] px-3.5 py-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHomeMode('analyze')}
                        className={`rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                          homeMode === 'analyze'
                            ? 'bg-[#0a0a0a] text-white'
                            : 'text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#0a0a0a]'
                        }`}
                      >
                        Analyze
                      </button>
                      <button
                        type="button"
                        onClick={() => setHomeMode('transform')}
                        className={`rounded-sm px-2.5 py-1 text-xs font-medium transition ${
                          homeMode === 'transform'
                            ? 'bg-[#0044cc] text-white'
                            : 'text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#0a0a0a]'
                        }`}
                      >
                        Swap a premise
                      </button>
                    </div>
                    <span className="text-xs text-[#71717a] tabular-nums">
                      {quota && !byok.apiKey
                        ? `${quota.remaining} of ${quota.limit} runs left`
                        : 'Private by default'}
                    </span>
                  </div>

                  <div className="p-4">
                    {homeImage && (
                      <div className="mb-3 flex items-center gap-2 rounded-sm border border-[#e4e4e7] bg-[#fafafa] p-2">
                        <img src={homeImage} alt="Screenshot" className="h-10 w-10 rounded-xs object-cover" />
                        <span className="text-xs text-[#3f3f46]">Screenshot attached</span>
                        <button
                          type="button"
                          onClick={() => setHomeImage(null)}
                          className="ml-auto p-1 text-[#71717a] hover:text-[#0a0a0a]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {homeError && (
                      <div className="mb-2 rounded-sm border border-[#d4d4d8] bg-[#fafafa] px-2.5 py-1.5 text-xs text-[#0a0a0a]">
                        {homeError}
                      </div>
                    )}

                    {homeDetectedUrl && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-sm bg-[#f4f4f5] px-2 py-0.5 text-xs text-[#0044cc]">
                        <Link2 className="h-3 w-3" />
                        URL detected — will extract text
                      </div>
                    )}

                    <label htmlFor="home-passage-input" className="sr-only">
                      Paste a passage, public URL, or screenshot to analyze
                    </label>
                    <textarea
                      id="home-passage-input"
                      rows={4}
                      value={homeDraft}
                      onChange={(e) => {
                        setHomeDraft(e.target.value);
                        if (homeError) setHomeError(null);
                      }}
                      onPaste={(e) => {
                        const items = e.clipboardData?.items;
                        if (!items) return;
                        for (const item of items) {
                          if (item.type.startsWith('image/')) {
                            attachHomeFile(item.getAsFile());
                            break;
                          }
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          submitHomePrompt();
                        }
                      }}
                      placeholder="Paste a quote, argument, policy clause, public URL, or drop a screenshot…"
                      className="w-full resize-y bg-transparent text-base leading-relaxed text-[#0a0a0a] placeholder:text-[#a1a1aa] focus:outline-none"
                    />

                    {homeMode === 'transform' && (
                      <div className="mt-3 rounded-sm border border-[#e4e4e7] bg-[#fafafa] px-3 py-2">
                        <input
                          type="text"
                          value={homeTransform}
                          onChange={(e) => setHomeTransform(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              submitHomePrompt();
                            }
                          }}
                          placeholder="Target worldview or lens (e.g. Stoicism, Epicureanism, Agape lens, Civic Solidarity)"
                          className="w-full bg-transparent text-xs text-[#0a0a0a] placeholder:text-[#71717a] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f4f4f5] pt-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717a]">
                        <input
                          ref={homeFileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => attachHomeFile(e.target.files?.[0] || null)}
                        />
                        <button
                          type="button"
                          onClick={() => homeFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-sm border border-[#e4e4e7] px-2.5 py-1 text-xs text-[#3f3f46] hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          Image
                        </button>
                        <span className="hidden text-[#d4d4d8] sm:inline">|</span>
                        <span className="text-[#71717a]">Try:</span>
                        {[
                          { label: 'Hustle maxim', text: 'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax on your potential.' },
                          { label: 'EULA clause', text: 'We may modify, suspend, or terminate your access to the Service at any time, for any reason, without notice or liability. You retain no ownership interest in your account.' },
                          { label: 'Privacy slogan', text: 'If you have nothing to hide, you have nothing to fear. Only people doing something wrong object to full transparency.' },
                        ].map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            onClick={() => setHomeDraft(s.text)}
                            className="text-xs text-[#52525b] underline decoration-[#d4d4d8] underline-offset-2 hover:text-[#0a0a0a] hover:decoration-[#0a0a0a]"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={!homeDraft.trim() && !homeImage}
                        onClick={submitHomePrompt}
                        className={`inline-flex items-center gap-1.5 rounded-sm px-4 py-1.5 text-xs font-medium text-white transition disabled:opacity-35 ${
                          homeMode === 'transform'
                            ? 'bg-[#0044cc] hover:bg-[#003399]'
                            : 'bg-[#0a0a0a] hover:bg-[#27272a]'
                        }`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        <span>{homeMode === 'transform' ? 'Swap premise' : 'Analyze'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#71717a]">
                  <span>
                    Built on {OPERATOR_TAXONOMY.length} reasoning moves, {CANONICAL_VALUES.length} values, and {WORLDVIEWS.length} open worldview models.
                  </span>
                  <a
                    href="/method"
                    onClick={navLinkClick('/method')}
                    className="inline-flex items-center gap-1 font-medium text-[#0044cc] hover:underline"
                  >
                    Read the method
                    <ArrowRight className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </section>

            {/* Core examples */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Core examples
                  </h2>
                  <p className="mt-1 text-sm text-[#52525b]">
                    Everyday arguments broken down into their hidden premises, values, and worldview alignment.
                  </p>
                </div>
                <a
                  href="/cases?filter=core"
                  onClick={navLinkClick('/cases?filter=core')}
                  className="text-sm font-medium text-[#0044cc] hover:underline"
                >
                  All examples →
                </a>
              </div>

              <div className="mt-8 grid gap-8 lg:grid-cols-3">
                {CORE_CASES.map((c) => {
                  const elevated = c.ir.values.filter((v) => v.polarity === 'promote').map((v) => v.label);
                  const subordinated = c.ir.values.filter((v) => v.polarity === 'subordinate').map((v) => v.label);
                  const attribution = c.sourceAuthor && c.sourceAuthor !== c.sourceLabel
                    ? `${c.sourceAuthor} · ${c.sourceLabel}`
                    : (c.sourceAuthor || c.sourceLabel);

                  return (
                    <article key={c.slug} className="flex flex-col border border-[#e4e4e7] bg-white">
                      <a
                        href={`/s/${c.slug}`}
                        onClick={navLinkClick(`/s/${c.slug}`)}
                        className="block border-b border-[#e4e4e7] bg-[#fafafa] p-5 hover:bg-[#f4f4f5]"
                      >
                        <blockquote className="text-[15px] font-medium leading-snug text-[#0a0a0a]">
                          “{c.sourceText}”
                        </blockquote>
                        {attribution && (
                          <div className="mt-2.5 text-xs text-[#71717a]">
                            — {attribution}
                          </div>
                        )}
                      </a>

                      <a
                        href={`/s/${c.slug}`}
                        onClick={navLinkClick(`/s/${c.slug}`)}
                        className="block border-b border-[#e4e4e7] bg-white p-4"
                      >
                        <img
                          src={c.plateImage}
                          alt={c.headline}
                          className="aspect-[3/2] w-full bg-white object-contain"
                        />
                      </a>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div className="space-y-4">
                          <p className="text-sm leading-relaxed text-[#3f3f46]">
                            {c.dek}
                          </p>

                          <div className="space-y-1.5 border-t border-[#f4f4f5] pt-3 text-xs">
                            {elevated.length > 0 && (
                              <div className="text-[#3f3f46]">
                                <span className="font-medium text-[#0a0a0a]">Elevated: </span>
                                {elevated.join(', ')}
                              </div>
                            )}
                            {subordinated.length > 0 && (
                              <div className="text-[#52525b]">
                                <span className="font-medium text-[#3f3f46]">Subordinated: </span>
                                {subordinated.join(', ')}
                              </div>
                            )}
                          </div>

                          <div className="space-y-2 border-t border-[#f4f4f5] pt-3">
                            {c.worldviewMix.matches.slice(0, 3).map((m) => (
                              <div key={m.id} className="text-xs">
                                <div className="flex items-baseline justify-between gap-2">
                                  <a
                                    href={`/method#wv-${m.id}`}
                                    onClick={navLinkClick(`/method#wv-${m.id}`)}
                                    className="text-[#3f3f46] hover:text-[#0044cc]"
                                  >
                                    {m.name}
                                  </a>
                                  <span className="font-mono text-[11px] text-[#0a0a0a] tabular-nums">
                                    {m.percent}%
                                  </span>
                                </div>
                                <div className="mt-1 h-1 w-full bg-[#f4f4f5]">
                                  <div
                                    className="h-full bg-[#27272a]"
                                    style={{ width: `${Math.min(100, Math.round(m.rawScore * 100))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-5 border-t border-[#f4f4f5] pt-3">
                          <a
                            href={`/s/${c.slug}`}
                            onClick={navLinkClick(`/s/${c.slug}`)}
                            className="text-xs font-medium text-[#0044cc] hover:underline"
                          >
                            Read full analysis →
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Premise swaps */}
            <section className="py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Premise swaps
                  </h2>
                  <p className="mt-1 text-sm text-[#52525b]">
                    Keep the same reasoning structure and cadence, but substitute one underlying worldview.
                  </p>
                </div>
                <a
                  href="/cases?filter=cross-pollination"
                  onClick={navLinkClick('/cases?filter=cross-pollination')}
                  className="text-sm font-medium text-[#0044cc] hover:underline"
                >
                  All premise swaps →
                </a>
              </div>

              <div className="mt-8 grid gap-8 lg:grid-cols-3">
                {CROSS_POLLINATION_CASES.map((c) => {
                  const attribution = c.sourceAuthor && c.sourceAuthor !== c.sourceLabel
                    ? `${c.sourceAuthor} · ${c.sourceLabel}`
                    : (c.sourceAuthor || c.sourceLabel);
                  const opLabels = c.ir.operators
                    .map((op) => OPERATOR_MAP[op.op]?.label || op.label || op.op)
                    .join(', ');

                  return (
                    <article key={c.slug} className="flex flex-col border border-[#e4e4e7] bg-white">
                      <a
                        href={`/s/${c.slug}`}
                        onClick={navLinkClick(`/s/${c.slug}`)}
                        className="block border-b border-[#e4e4e7] bg-[#fafafa] p-5 hover:bg-[#f4f4f5]"
                      >
                        <blockquote className="text-[15px] font-medium leading-snug text-[#0a0a0a]">
                          “{c.sourceText}”
                        </blockquote>
                        {attribution && (
                          <div className="mt-2.5 text-xs text-[#71717a]">
                            — {attribution}
                          </div>
                        )}
                      </a>

                      <a
                        href={`/s/${c.slug}`}
                        onClick={navLinkClick(`/s/${c.slug}`)}
                        className="block border-b border-[#e4e4e7] bg-white p-4"
                      >
                        <img
                          src={c.plateImage}
                          alt={c.headline}
                          className="aspect-[3/2] w-full bg-white object-contain"
                        />
                      </a>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div className="space-y-4">
                          <div className="border-l-2 border-[#0044cc] pl-3">
                            <div className="text-xs font-medium text-[#0044cc]">
                              Rewritten as {c.transform.targetLens}
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-[#0a0a0a]">
                              “{c.transform.transformedText}”
                            </p>
                          </div>

                          {opLabels && (
                            <div className="text-xs text-[#71717a]">
                              <span className="font-medium text-[#52525b]">Preserved moves: </span>
                              {opLabels}
                            </div>
                          )}
                        </div>

                        <div className="mt-5 border-t border-[#f4f4f5] pt-3">
                          <a
                            href={`/s/${c.slug}`}
                            onClick={navLinkClick(`/s/${c.slug}`)}
                            className="text-xs font-medium text-[#0044cc] hover:underline"
                          >
                            Open full spread →
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {route.view === 'cases' && <CasesView onNavigate={navigate} />}

        {route.view === 'examine' && (
          <ExamineView
            fromSlug={route.fromSlug}
            initialPrompt={pendingPrompt}
            onClearInitialPrompt={() => setPendingPrompt(null)}
            byok={byok}
            quota={quota}
            authEnabled={Boolean(me?.authEnabled || firebaseClientReady)}
            authUser={authUser}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenSettings={() => setSettingsOpen(true)}
            onQuotaUpdate={(q) => setQuota(q)}
            onOpenMethod={openMethod}
          />
        )}

        {route.view === 'method' && (
          <MethodView anchor={route.anchor} onNavigate={navigate} />
        )}

        {route.view === 'bot' && <BotView onNavigate={navigate} />}

        {route.view === 'receipt' && (
          <ReceiptView
            slug={route.slug}
            onNavigate={navigate}
            onOpenMethod={openMethod}
          />
        )}

        {route.view === 'admin' && (
          <AdminView
            adminSecret={adminSecret}
            onSaveAdminSecret={handleSaveAdminSecret}
            onBackToChat={() => navigate('/examine')}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e4e4e7] py-6 text-xs text-[#71717a]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>Dogmaticon · Open-source under MIT</span>
          <div className="flex items-center gap-5">
            <a href="/examine" onClick={navLinkClick('/examine')} className="hover:text-[#0a0a0a]">Examine</a>
            <a href="/cases" onClick={navLinkClick('/cases')} className="hover:text-[#0a0a0a]">Cases</a>
            <a href="/method" onClick={navLinkClick('/method')} className="hover:text-[#0a0a0a]">Method</a>
            <a href="/bot" onClick={navLinkClick('/bot')} className="hover:text-[#0a0a0a]">Bot</a>
          </div>
        </div>
      </footer>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        byok={byok}
        onSaveByok={handleSaveByok}
        budget={budget}
      />
    </div>
  );
}
