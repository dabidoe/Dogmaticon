import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ImagePlus, Link2, X } from 'lucide-react';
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
import { PublicIndex } from './components/PublicIndex';
import { CasesView } from './components/CasesView';
import { DogmasView } from './components/DogmasView';
import { ExamineView } from './components/ExamineView';
import { MethodView } from './components/MethodView';
import { BotView } from './components/BotView';
import { ReceiptView } from './components/ReceiptView';
import { AdminView } from './components/AdminView';
import { SettingsDrawer } from './components/SettingsDrawer';
import { QuizView } from './components/QuizView';
import { SpecimensView } from './components/SpecimensView';
import { CompareView } from './components/CompareView';

type RouteState =
  | { view: 'home' }
  | { view: 'quiz'; resultCode: string | null; battleCodes: [string, string] | null }
  | { view: 'specimens'; focusId: string | null }
  | { view: 'compare'; idA: string | null; idB: string | null }
  | { view: 'cases' }
  | { view: 'dogmas'; focusId: string | null }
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
  if (path === '/quiz') {
    const battleRaw = params.get('battle');
    const challengeRaw = params.get('challenge');
    const battleCodes: [string, string] | null = battleRaw && battleRaw.includes(':')
      ? (battleRaw.split(':').slice(0, 2) as [string, string])
      : challengeRaw
        ? [challengeRaw, '']
        : null;
    return { view: 'quiz', resultCode: params.get('r'), battleCodes };
  }
  if (path === '/specimens' || path === '/atlas') return { view: 'specimens', focusId: null };
  const specMatch = path.match(/^\/specimens\/([^/]+)$/);
  if (specMatch?.[1]) return { view: 'specimens', focusId: decodeURIComponent(specMatch[1]) };
  if (path === '/compare') return { view: 'compare', idA: params.get('a'), idB: params.get('b') };
  const compMatch = path.match(/^\/compare\/([^/]+)\/([^/]+)$/);
  if (compMatch?.[1] && compMatch?.[2]) {
    return { view: 'compare', idA: decodeURIComponent(compMatch[1]), idB: decodeURIComponent(compMatch[2]) };
  }
  if (path === '/cases' || path === '/examples') return { view: 'cases' };
  if (path === '/dogmas' || path === '/glossary') return { view: 'dogmas', focusId: hash };
  const dogmaMatch = path.match(/^\/dogmas\/([^/]+)$/);
  if (dogmaMatch?.[1]) {
    return { view: 'dogmas', focusId: decodeURIComponent(dogmaMatch[1]) };
  }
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
  const [showSwapInput, setShowSwapInput] = useState(false);
  const [homeTransform, setHomeTransform] = useState('');
  const [homeImage, setHomeImage] = useState<string | null>(null);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<{
    text: string;
    imageDataUrl?: string | null;
    transformInstruction?: string;
  } | null>(null);
  const homeFileRef = useRef<HTMLInputElement | null>(null);
  const swapInputRef = useRef<HTMLInputElement | null>(null);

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

  const submitHomePrompt = (mode: 'examine' | 'swap' = 'examine') => {
    const text = homeDraft.trim();
    if (!text && !homeImage) return;
    if (mode === 'swap' && !showSwapInput) {
      setShowSwapInput(true);
      setTimeout(() => swapInputRef.current?.focus(), 0);
      return;
    }
    setPendingPrompt({
      text,
      imageDataUrl: homeImage,
      transformInstruction: mode === 'swap' ? homeTransform.trim() : '',
    });
    setHomeDraft('');
    setHomeTransform('');
    setShowSwapInput(false);
    setHomeImage(null);
    navigate('/examine');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0a0a0a]">
      {/* Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#e4e4e7] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-8">
            <a
              href="/"
              onClick={navLinkClick('/')}
              className="inline-flex items-center gap-3 text-xl font-bold tracking-[-0.03em] text-[#0a0a0a]"
            >
              <img
                src="/images/dogmaticon-logo.webp"
                alt="Dogmaticon"
                className="h-12 w-12 shrink-0 object-contain"
              />
              <span>Dogmaticon</span>
            </a>

            <nav className="flex items-center gap-5 text-sm">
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
                href="/dogmas"
                onClick={navLinkClick('/dogmas')}
                className={`transition ${
                  route.view === 'dogmas'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Dogmas
              </a>
              <a
                href="/quiz"
                onClick={navLinkClick('/quiz')}
                className={`transition ${
                  route.view === 'quiz'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Quiz
              </a>
              <a
                href="/specimens"
                onClick={navLinkClick('/specimens')}
                className={`transition ${
                  route.view === 'specimens' || route.view === 'compare'
                    ? 'font-semibold text-[#0044cc] underline decoration-[#0044cc] decoration-2 underline-offset-4'
                    : 'text-[#3f3f46] hover:text-[#0a0a0a]'
                }`}
              >
                Atlas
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
          {(me?.authEnabled || firebaseClientReady) && (
            <div className="flex items-center gap-2">
              {authUser ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-sm border border-[#e4e4e7] px-2.5 py-1 text-xs text-[#3f3f46] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
                  title={authUser.email || authUser.name || 'Signed in'}
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="rounded-sm border border-[#e4e4e7] px-2.5 py-1 text-xs font-medium text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  Sign in
                </button>
              )}
            </div>
          )}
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
          <div className="mx-auto w-full max-w-4xl">
            {/* Band 1: Hero + Workbench */}
            <section className="border-b border-[#e4e4e7] py-12 sm:py-16">
              <h1 className="text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-[#0a0a0a] sm:text-[42px]">
                See the assumptions inside any argument.
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#52525b]">
                Paste a quote, post, policy, or link to separate what’s said from what’s smuggled in—then swap one premise to see what survives.
              </p>

              <div
                className="mt-7 rounded-sm border border-[#d4d4d8] bg-white shadow-xs transition focus-within:border-[#0a0a0a]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  attachHomeFile(e.dataTransfer.files?.[0] || null);
                }}
              >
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
                    Paste a passage, public URL, or screenshot to examine
                  </label>
                  <textarea
                    id="home-passage-input"
                    rows={3}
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
                        submitHomePrompt(showSwapInput && homeTransform.trim() ? 'swap' : 'examine');
                      }
                    }}
                    placeholder="Paste a quote, argument, policy clause, public URL, or drop a screenshot…"
                    className="w-full resize-y bg-transparent text-base leading-relaxed text-[#0a0a0a] placeholder:text-[#a1a1aa] focus:outline-none"
                  />

                  {showSwapInput && (
                    <div className="mt-3 flex items-center gap-2 rounded-sm border border-[#0044cc]/40 bg-[#f8faff] px-3 py-2">
                      <input
                        ref={swapInputRef}
                        type="text"
                        value={homeTransform}
                        onChange={(e) => setHomeTransform(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            submitHomePrompt('swap');
                          } else if (e.key === 'Escape') {
                            setShowSwapInput(false);
                          }
                        }}
                        placeholder="Swap into what lens or premise? (e.g. Stoicism, Corporate HR, Quiet Quitter)"
                        className="w-full bg-transparent text-xs text-[#0a0a0a] placeholder:text-[#71717a] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setShowSwapInput(false);
                          setHomeTransform('');
                        }}
                        aria-label="Close premise swap input"
                        className="text-[#71717a] hover:text-[#0a0a0a]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f4f4f5] pt-3">
                    <div className="flex items-center gap-3 text-xs text-[#71717a]">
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
                        className="inline-flex items-center gap-1.5 rounded-sm border border-[#e4e4e7] px-2.5 py-1 text-xs text-[#52525b] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        Image
                      </button>
                      <span className="hidden tabular-nums sm:inline">
                        {quota && !byok.apiKey ? (
                          quota.remaining === 0 && !authUser && (me?.authEnabled || firebaseClientReady) ? (
                            <>
                              0 of {quota.limit} runs left ·{' '}
                              <button
                                type="button"
                                onClick={handleSignIn}
                                className="font-medium text-[#0044cc] underline underline-offset-2 hover:text-[#003399]"
                              >
                                Sign in for {quota.userDailyLimit}/day
                              </button>
                            </>
                          ) : (
                            `${quota.remaining} of ${quota.limit} runs left`
                          )
                        ) : (
                          'Private by default'
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!homeDraft.trim() && !homeImage}
                        onClick={() => submitHomePrompt('swap')}
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-xs font-medium transition disabled:opacity-35 ${
                          showSwapInput
                            ? 'border-[#0044cc] bg-[#0044cc] text-white hover:bg-[#003399]'
                            : 'border-[#d4d4d8] bg-white text-[#0a0a0a] hover:border-[#0044cc] hover:text-[#0044cc]'
                        }`}
                      >
                        <span>{showSwapInput ? 'Run swap' : 'Swap'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!homeDraft.trim() && !homeImage}
                        onClick={() => submitHomePrompt('examine')}
                        className="inline-flex items-center gap-1.5 rounded-sm bg-[#0a0a0a] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#27272a] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        <span>Examine</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Band 2: How it works — 3 little engineering plates as visual explainers */}
            <section className="border-b border-[#e4e4e7] py-10" aria-label="How Dogmaticon works">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                  How a breakdown works
                </h2>
                <a
                  href="/method"
                  onClick={navLinkClick('/method')}
                  className="text-xs font-medium text-[#0044cc] hover:underline"
                >
                  Read the full method →
                </a>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                {[
                  {
                    step: '01',
                    title: 'Spot the hidden premise',
                    desc: 'Separates exact quoted claims from the unstated assumption an argument quietly relies on.',
                    img: '/images/plates/plate-nothing-to-hide.png',
                    alt: 'Engineering diagram for Nothing to Hide',
                    slug: 'nothing-to-hide',
                  },
                  {
                    step: '02',
                    title: 'Score values & dogmas',
                    desc: `Maps what’s prized (↑) and pushed down (↓) across ${CANONICAL_VALUES.length} values and ${WORLDVIEWS.length} open belief systems.`,
                    img: '/images/plates/plate-were-a-family.png',
                    alt: 'Engineering diagram for We are a family',
                    slug: 'were-a-family',
                  },
                  {
                    step: '03',
                    title: 'Swap one premise',
                    desc: 'Holds the speaker’s exact logic and cadence constant while transplanting the core belief.',
                    img: '/images/plates/plate-eula-commissar.png',
                    alt: 'Engineering diagram for Software Terms swap',
                    slug: 'software-terms',
                  },
                ].map((item) => (
                  <a
                    key={item.step}
                    href={`/s/${item.slug}`}
                    onClick={navLinkClick(`/s/${item.slug}`)}
                    className="group block rounded-sm border border-[#e4e4e7] bg-white p-3 transition hover:border-[#0a0a0a]"
                  >
                    <div className="overflow-hidden border border-[#f4f4f5] bg-white p-1.5">
                      <img
                        src={item.img}
                        alt={item.alt}
                        className="aspect-[3/2] w-full bg-white object-contain"
                      />
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#0044cc]">{item.step}</span>
                      <h3 className="text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
                      {item.desc}
                    </p>
                  </a>
                ))}
              </div>
            </section>

            {/* Band 3: Premise Swaps Showcase */}
            <PublicIndex onNavigate={navigate} />
          </div>
        )}

        {route.view === 'quiz' && (
          <QuizView
            initialResultCode={route.resultCode}
            battleCodes={route.battleCodes}
            authUser={authUser}
            onSignIn={handleSignIn}
            onNavigate={navigate}
            onExamineText={(text) => {
              setPendingPrompt({ text });
              navigate('/examine');
            }}
          />
        )}

        {route.view === 'specimens' && (
          <SpecimensView
            focusId={route.focusId}
            authUser={authUser}
            onSignIn={handleSignIn}
            onNavigate={navigate}
          />
        )}

        {route.view === 'compare' && (
          <CompareView initialA={route.idA} initialB={route.idB} onNavigate={navigate} />
        )}

        {route.view === 'cases' && <CasesView onNavigate={navigate} />}

        {route.view === 'dogmas' && (
          <DogmasView focusId={route.focusId} onNavigate={navigate} />
        )}

        {route.view === 'examine' && (
          <ExamineView
            fromSlug={route.fromSlug}
            initialPrompt={pendingPrompt}
            onClearInitialPrompt={() => setPendingPrompt(null)}
            byok={byok}
            quota={quota}
            authEnabled={Boolean(me?.authEnabled || firebaseClientReady)}
            authUser={authUser}
            authError={authError}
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
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-2">
            <img
              src="/images/dogmaticon-logo.webp"
              alt=""
              className="h-5 w-5 rounded-xs border border-[#e4e4e7] bg-white object-contain p-0.5"
            />
            <span>Dogmaticon · Open-source under MIT</span>
          </span>
          <div className="flex items-center gap-5">
            <a href="/cases" onClick={navLinkClick('/cases')} className="hover:text-[#0a0a0a]">Cases</a>
            <a href="/dogmas" onClick={navLinkClick('/dogmas')} className="hover:text-[#0a0a0a]">Dogmas</a>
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
        quota={quota}
      />
    </div>
  );
}
