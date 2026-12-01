import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ImagePlus, Link2, X } from 'lucide-react';
import { OPERATOR_TAXONOMY } from '../shared/schema.js';
import { CANONICAL_VALUES, WORLDVIEWS } from '../shared/worldviews.js';
import { SCORING_CONFIG } from '../shared/beliefIr.js';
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
  const [specTab, setSpecTab] = useState<'worldviews' | 'values' | 'operators'>('worldviews');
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

  const valPct = Math.round(SCORING_CONFIG.valueWeight * 100);
  const opPct = Math.round(SCORING_CONFIG.operatorWeight * 100);

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0a0a0a]">
      {/* Swiss Technical Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#0a0a0a] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-8">
            <a
              href="/"
              onClick={navLinkClick('/')}
              className="flex items-baseline gap-2.5 text-left"
            >
              <span className="text-sm font-bold tracking-[0.06em] uppercase text-[#0a0a0a]">
                DOGMATICON
              </span>
              <span className="hidden font-mono text-[11px] text-[#71717a] sm:inline">
                IR v1.0
              </span>
            </a>

            <nav className="flex items-center gap-5 text-xs">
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
          <div className="mx-auto w-full max-w-6xl">
            {/* 01 / HERO: SWISS DOGMA DEFINITION + WORKBENCH ABOVE THE FOLD */}
            <section className="grid items-start gap-10 border-b border-[#0a0a0a] py-10 sm:py-14 lg:grid-cols-12">
              {/* Left: Brand Identity + Typographic Definition Specimen */}
              <div className="lg:col-span-5">
                <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#0044cc]">
                  Compile your convictions.
                </div>

                <div className="mt-4 border-l-2 border-[#0a0a0a] pl-5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h1 className="text-5xl font-bold leading-none tracking-[-0.04em] text-[#0a0a0a] sm:text-6xl">
                      dog·ma
                    </h1>
                    <span className="font-mono text-xs text-[#71717a]">/ˈdôɡmə/</span>
                    <span className="bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#3f3f46]">
                      noun
                    </span>
                  </div>
                  <p className="mt-3 text-base font-medium leading-snug text-[#0a0a0a]">
                    A principle or set of principles laid down as incontrovertibly true.
                  </p>
                </div>

                <p className="mt-5 text-base font-medium leading-snug text-[#0a0a0a]">
                  Find the assumptions inside an argument. Change one. See what survives.
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
                  An open-source belief compiler: models extract candidate premises, value coordinates, and cognitive operators into a typed Belief IR, then deterministic vector math computes relative worldview affinity—never probabilities of identity.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-4 font-mono text-xs">
                  <a
                    href="/method"
                    onClick={navLinkClick('/method')}
                    className="inline-flex items-center gap-1 text-[#0044cc] hover:underline"
                  >
                    Read specification (/method)
                    <ArrowRight className="h-3 w-3" />
                  </a>
                  <a
                    href="/cases"
                    onClick={navLinkClick('/cases')}
                    className="text-[#3f3f46] hover:text-[#0a0a0a] hover:underline"
                  >
                    All cases (/cases)
                  </a>
                </div>
              </div>

              {/* Right: Workbench (Analyze / Swap a premise) */}
              <div className="lg:col-span-7">
                <div
                  className="border border-[#0a0a0a] bg-white"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    attachHomeFile(e.dataTransfer.files?.[0] || null);
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#f4f4f5] px-3 py-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHomeMode('analyze')}
                        className={`px-2.5 py-1 font-mono text-xs transition ${
                          homeMode === 'analyze'
                            ? 'bg-[#0a0a0a] text-white'
                            : 'text-[#3f3f46] hover:bg-white'
                        }`}
                      >
                        Analyze
                      </button>
                      <button
                        type="button"
                        onClick={() => setHomeMode('transform')}
                        className={`px-2.5 py-1 font-mono text-xs transition ${
                          homeMode === 'transform'
                            ? 'bg-[#0044cc] text-white'
                            : 'text-[#3f3f46] hover:bg-white'
                        }`}
                      >
                        Swap a premise
                      </button>
                    </div>
                    <span className="font-mono text-[11px] text-[#71717a]">
                      {quota && !byok.apiKey
                        ? `${quota.remaining}/${quota.limit} free runs left`
                        : 'Private by default'}
                    </span>
                  </div>

                  <div className="p-4">
                    {homeImage && (
                      <div className="mb-3 flex items-center gap-2 border border-[#e4e4e7] bg-[#f4f4f5] p-2">
                        <img src={homeImage} alt="Screenshot" className="h-10 w-10 object-cover" />
                        <span className="font-mono text-xs text-[#3f3f46]">screenshot attached</span>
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
                      <div className="mb-2 border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-900">
                        {homeError}
                      </div>
                    )}

                    {homeDetectedUrl && (
                      <div className="mb-2 inline-flex items-center gap-1.5 bg-[#f4f4f5] px-2 py-0.5 font-mono text-[11px] text-[#0044cc]">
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
                      placeholder="Paste an argument, policy clause, quote, public URL, or Ctrl+V a screenshot…"
                      className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#0a0a0a] placeholder:text-[#a1a1aa] focus:outline-none"
                    />

                    {homeMode === 'transform' && (
                      <div className="mt-3 border border-[#e4e4e7] bg-[#f4f4f5] px-3 py-2">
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
                          placeholder="Target worldview or lens (e.g. Epicureanism, Stoicism, Agape lens, Civic Solidarity)"
                          className="w-full bg-transparent font-mono text-xs text-[#0a0a0a] placeholder:text-[#71717a] focus:outline-none"
                        />
                      </div>
                    )}

                    {/* One-click sample inputs */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#e4e4e7] pt-2.5 text-[11px]">
                      <span className="font-mono text-[#71717a]">Load sample:</span>
                      {[
                        { label: 'Hustle maxim', text: 'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax on your potential.' },
                        { label: 'EULA clause', text: 'We may modify, suspend, or terminate your access to the Service at any time, for any reason, without notice or liability. You retain no ownership interest in your account.' },
                        { label: 'Privacy slogan', text: 'If you have nothing to hide, you have nothing to fear. Only people doing something wrong object to full transparency.' },
                      ].map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => setHomeDraft(s.text)}
                          className="border border-[#e4e4e7] bg-[#f4f4f5] px-2 py-0.5 font-mono text-[11px] text-[#3f3f46] hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4e7] pt-3">
                      <div className="flex items-center gap-2">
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
                          className="inline-flex items-center gap-1.5 border border-[#e4e4e7] px-2.5 py-1 text-xs text-[#3f3f46] hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          Screenshot
                        </button>
                        <span className="hidden font-mono text-[11px] text-[#71717a] sm:inline">
                          ⌘/Ctrl + Enter
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!homeDraft.trim() && !homeImage}
                        onClick={submitHomePrompt}
                        className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white transition disabled:opacity-35 ${
                          homeMode === 'transform'
                            ? 'bg-[#0044cc] hover:bg-[#003399]'
                            : 'bg-[#0a0a0a] hover:bg-[#0044cc]'
                        }`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        <span>{homeMode === 'transform' ? 'Swap premise' : 'Analyze'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* EXPLICIT QUANTIFICATION BAR: 12 OPERATORS · 18 VALUES · 13 WORLDVIEWS (switches & scrolls to live matrix) */}
            <section className="border-b border-[#e4e4e7] py-8">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[11px] font-medium uppercase text-[#0a0a0a]">
                  How opinions are quantified (Belief IR v1.0)
                </span>
                <a
                  href="/method"
                  onClick={navLinkClick('/method')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  Full method &amp; benchmark (/method) →
                </a>
              </div>
              <div className="grid gap-px border border-[#0a0a0a] bg-[#e4e4e7] sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setSpecTab('operators');
                    document.getElementById('home-quant-matrix')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`group p-4 text-left transition ${
                    specTab === 'operators' ? 'bg-[#f4f4f5]' : 'bg-white hover:bg-[#f4f4f5]'
                  }`}
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                      {OPERATOR_TAXONOMY.length}
                    </span>
                    <span className="text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                      Cognitive Operators ↓
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Typed reasoning primitives (<span className="font-mono">DOUBT, DECOUPLE, REVALUE, ABSTRACT…</span>) independent of ideological content.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpecTab('values');
                    document.getElementById('home-quant-matrix')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`group p-4 text-left transition ${
                    specTab === 'values' ? 'bg-[#f4f4f5]' : 'bg-white hover:bg-[#f4f4f5]'
                  }`}
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                      {CANONICAL_VALUES.length}
                    </span>
                    <span className="text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                      Canonical Values ↓
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Signed coordinate system (<span className="font-mono">+promote / −subordinate</span>) shared across parsed arguments and worldview vectors.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpecTab('worldviews');
                    document.getElementById('home-quant-matrix')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`group p-4 text-left transition ${
                    specTab === 'worldviews' ? 'bg-[#f4f4f5]' : 'bg-white hover:bg-[#f4f4f5]'
                  }`}
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                      {WORLDVIEWS.length}
                    </span>
                    <span className="text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                      Worldview Models ↓
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Explicit, contested JSON vectors in <span className="font-mono">web/shared/worldviews.js</span>—calibrated on 44 passages and editable via PR.
                  </p>
                </button>
              </div>
            </section>

            {/* 02A / CORE EXAMPLES: TEXT -> VALUES + OPERATORS -> WORLDVIEW FIT */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">02A / CORE EXAMPLES</div>
                  <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Text → Value vector + Operators → Worldview fit
                  </h2>
                </div>
                <a
                  href="/cases?filter=core"
                  onClick={navLinkClick('/cases?filter=core')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  All core cases →
                </a>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-3">
                {CORE_CASES.map((c) => (
                  <article key={c.slug} className="flex flex-col border border-[#e4e4e7] bg-white">
                    {/* 1. QUOTE ABOVE IMAGE IN BOLD */}
                    <a
                      href={`/s/${c.slug}`}
                      onClick={navLinkClick(`/s/${c.slug}`)}
                      className="block border-b border-[#e4e4e7] bg-[#f4f4f5] p-4 hover:bg-[#ececef]"
                    >
                      <blockquote className="text-sm font-bold leading-snug text-[#0a0a0a]">
                        “{c.sourceText}”
                      </blockquote>
                    </a>

                    <a
                      href={`/s/${c.slug}`}
                      onClick={navLinkClick(`/s/${c.slug}`)}
                      className="block border-b border-[#e4e4e7] bg-white p-3"
                    >
                      <img
                        src={c.plateImage}
                        alt={c.plateCaption}
                        className="aspect-[3/2] w-full bg-white object-contain"
                      />
                      <div className="mt-2 font-mono text-[10px] text-[#71717a]">{c.plateCaption}</div>
                    </a>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div className="space-y-4">
                        {/* 2. EXTRACTED VALUES (from 18 canonical values) */}
                        <div>
                          <div className="font-mono text-[10px] uppercase text-[#71717a]">
                            Extracted values (18-coord vector)
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[10px]">
                            {c.ir.values.map((v) => (
                              <a
                                key={v.key}
                                href={`/method#val-${v.key}`}
                                onClick={navLinkClick(`/method#val-${v.key}`)}
                                className={`px-1.5 py-0.5 ${
                                  v.polarity === 'promote'
                                    ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                    : 'bg-red-50 text-red-900 hover:bg-red-100'
                                }`}
                              >
                                {v.polarity === 'promote' ? '+' : '−'}
                                {v.weight.toFixed(2)} {v.key}
                              </a>
                            ))}
                          </div>
                        </div>

                        {/* 3. COGNITIVE OPERATORS (from 12 operators) */}
                        <div>
                          <div className="font-mono text-[10px] uppercase text-[#71717a]">
                            Cognitive operators (12-op taxonomy)
                          </div>
                          <div className="mt-1.5 space-y-1">
                            {c.ir.operators.map((op) => (
                              <div key={`${c.slug}-${op.op}`} className="flex items-baseline gap-1.5 text-[11px]">
                                <a
                                  href={`/method#op-${op.op}`}
                                  onClick={navLinkClick(`/method#op-${op.op}`)}
                                  className="shrink-0 bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[10px] text-white hover:bg-[#0044cc]"
                                >
                                  {op.op}
                                </a>
                                <span className="truncate text-[#3f3f46]">{op.target}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 4. COMPUTED WORLDVIEW FIT (from 13 worldview models) */}
                        <div className="border-t border-[#e4e4e7] pt-3">
                          <div className="font-mono text-[10px] uppercase text-[#71717a]">
                            Computed worldview fit
                          </div>
                          <div className="mt-1.5 space-y-1.5">
                            {c.worldviewMix.matches.map((m) => (
                              <div key={m.id} className="text-xs">
                                <div className="flex items-baseline justify-between">
                                  <a
                                    href={`/method#wv-${m.id}`}
                                    onClick={navLinkClick(`/method#wv-${m.id}`)}
                                    className="font-medium text-[#0a0a0a] hover:text-[#0044cc]"
                                  >
                                    {m.name}
                                  </a>
                                  <span className="font-mono text-[11px] font-semibold text-[#0a0a0a]">
                                    {m.percent}%
                                  </span>
                                </div>
                                <div className="mt-0.5 h-1 w-full bg-[#e4e4e7]">
                                  <div
                                    className="h-full bg-[#0a0a0a]"
                                    style={{ width: `${Math.min(100, Math.round(m.rawScore * 100))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-end border-t border-[#e4e4e7] pt-3">
                        <a
                          href={`/s/${c.slug}`}
                          onClick={navLinkClick(`/s/${c.slug}`)}
                          className="font-mono text-xs text-[#0044cc] hover:underline"
                        >
                          Inspect full IR →
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* 02B / CROSS-POLLINATION: COUNTERFACTUAL PREMISE & WORLDVIEW SUBSTITUTION */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#0044cc]">02B / COUNTERFACTUAL COMPILATION</div>
                  <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Preserve the operators. Substitute a premise or worldview.
                  </h2>
                </div>
                <a
                  href="/cases?filter=cross-pollination"
                  onClick={navLinkClick('/cases?filter=cross-pollination')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  All cross-pollinations →
                </a>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-3">
                {CROSS_POLLINATION_CASES.map((c) => (
                  <article key={c.slug} className="flex flex-col border border-[#0a0a0a] bg-white">
                    {/* QUOTE ABOVE IMAGE IN BOLD */}
                    <a
                      href={`/s/${c.slug}`}
                      onClick={navLinkClick(`/s/${c.slug}`)}
                      className="block border-b border-[#e4e4e7] bg-[#f4f4f5] p-4 hover:bg-[#ececef]"
                    >
                      <blockquote className="text-sm font-bold leading-snug text-[#0a0a0a]">
                        “{c.sourceText}”
                      </blockquote>
                    </a>

                    <a
                      href={`/s/${c.slug}`}
                      onClick={navLinkClick(`/s/${c.slug}`)}
                      className="block border-b border-[#e4e4e7] bg-white p-3"
                    >
                      <img
                        src={c.plateImage}
                        alt={c.plateCaption}
                        className="aspect-[3/2] w-full bg-white object-contain"
                      />
                      <div className="mt-2 font-mono text-[10px] text-[#71717a]">{c.plateCaption}</div>
                    </a>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div className="space-y-3.5">
                        {/* Original Fit + Kept Operators */}
                        <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                          {c.worldviewMix.matches.map((m) => (
                            <a
                              key={m.id}
                              href={`/method#wv-${m.id}`}
                              onClick={navLinkClick(`/method#wv-${m.id}`)}
                              className="border border-[#e4e4e7] bg-[#f4f4f5] px-1.5 py-0.5 text-[#0a0a0a] hover:border-[#0044cc] hover:text-[#0044cc]"
                            >
                              {m.percent}% {m.name}
                            </a>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                          <span className="text-[#71717a]">Kept ops:</span>
                          {c.ir.operators.map((op) => (
                            <a
                              key={`${c.slug}-${op.op}`}
                              href={`/method#op-${op.op}`}
                              onClick={navLinkClick(`/method#op-${op.op}`)}
                              className="bg-[#0a0a0a] px-1.5 py-0.5 text-white hover:bg-[#0044cc]"
                            >
                              {op.op}
                            </a>
                          ))}
                        </div>

                        {/* Swapped Output */}
                        <div className="border-l-2 border-[#0044cc] bg-[#f4f4f5] py-2 pl-2.5 pr-2 text-xs text-[#0a0a0a]">
                          <div className="font-mono text-[10px] uppercase text-[#0044cc]">
                            Swapped → {c.transform.targetLens}
                          </div>
                          <p className="mt-0.5 leading-relaxed">“{c.transform.transformedText}”</p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#e4e4e7] pt-3">
                        <span className="text-[11px] italic text-[#3f3f46]">“{c.ir.verdict}”</span>
                        <a
                          href={`/s/${c.slug}`}
                          onClick={navLinkClick(`/s/${c.slug}`)}
                          className="shrink-0 font-mono text-xs text-[#0044cc] hover:underline"
                        >
                          Full spread →
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* 03 / COMPLETE QUANTIFICATION REFERENCE (LIVE ON HOMEPAGE: 13 WORLDVIEWS · 18 VALUES · 12 OPERATORS) */}
            <section id="home-quant-matrix" className="scroll-mt-20 border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">
                    03 / QUANTIFICATION COORDINATES (LIVE SPEC)
                  </div>
                  <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Every operator, value coordinate, and worldview vector
                  </h2>
                </div>

                <div className="flex items-center border border-[#0a0a0a] bg-white">
                  <button
                    type="button"
                    onClick={() => setSpecTab('worldviews')}
                    className={`px-3 py-1.5 font-mono text-xs transition ${
                      specTab === 'worldviews'
                        ? 'bg-[#0a0a0a] text-white'
                        : 'text-[#3f3f46] hover:bg-[#f4f4f5]'
                    }`}
                  >
                    {WORLDVIEWS.length} Worldviews
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecTab('values')}
                    className={`px-3 py-1.5 font-mono text-xs transition ${
                      specTab === 'values'
                        ? 'bg-[#0a0a0a] text-white'
                        : 'text-[#3f3f46] hover:bg-[#f4f4f5]'
                    }`}
                  >
                    18 Values
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecTab('operators')}
                    className={`px-3 py-1.5 font-mono text-xs transition ${
                      specTab === 'operators'
                        ? 'bg-[#0a0a0a] text-white'
                        : 'text-[#3f3f46] hover:bg-[#f4f4f5]'
                    }`}
                  >
                    12 Operators
                  </button>
                </div>
              </div>

              {specTab === 'worldviews' && (
                <div className="mt-6 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] md:grid-cols-2">
                  {WORLDVIEWS.map((wv) => (
                    <div key={wv.id} className="bg-white p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-sm font-semibold text-[#0a0a0a]">{wv.name}</h3>
                          <span className="font-mono text-[10px] text-[#71717a]">{wv.id}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {wv.operators.map((op) => (
                            <span key={op} className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-[10px] text-[#3f3f46]">
                              {op}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-[#3f3f46]">{wv.tagline}</p>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {Object.entries(wv.values)
                          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                          .map(([k, val]) => (
                            <span
                              key={k}
                              className={`px-1.5 py-0.5 font-mono text-[10px] ${
                                val >= 0 ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'
                              }`}
                            >
                              {val >= 0 ? `+${val.toFixed(2)}` : val.toFixed(2)} {k}
                            </span>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {specTab === 'values' && (
                <div className="mt-6 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-3">
                  {CANONICAL_VALUES.map((v) => (
                    <div key={v.key} className="bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0a0a0a]">{v.label}</span>
                        <span className="font-mono text-[10px] text-[#71717a]">{v.key}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#3f3f46]">{v.desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {specTab === 'operators' && (
                <div className="mt-6 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-3">
                  {OPERATOR_TAXONOMY.map((op) => (
                    <div key={op.id} className="bg-white p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[10px] text-white">
                          {op.id}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-[#71717a]">{op.family}</span>
                      </div>
                      <div className="mt-1.5 text-xs font-semibold text-[#0a0a0a]">{op.label}</div>
                      <p className="mt-0.5 text-xs text-[#3f3f46]">{op.shortDesc}</p>
                      <div className="mt-1.5 font-mono text-[10px] text-[#71717a]">{op.effect}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 04 / ARCHITECTURE & PRELIMINARY EVALUATION (COMPACT CREDIBILITY STRIP) */}
            <section className="py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">04 / METHOD &amp; PRELIMINARY EVALUATION</div>
                  <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Model-extracted signals, deterministic affinity math (44-passage evaluation)
                  </h2>
                </div>
                <a
                  href="/method"
                  onClick={navLinkClick('/method')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  Full specification &amp; failure analysis →
                </a>
              </div>

              <div className="mt-5 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: '01',
                    title: 'Verbatim Span Check',
                    desc: 'Explicit premises verified against exact Unicode offsets; fabricated quotes downgraded to inferred.',
                  },
                  {
                    step: '02',
                    title: 'Parallel Signal Fan-Out',
                    desc: 'jev-1.14.0 evaluates 18 values, 12 operators, and deadpan irony in parallel (~150ms).',
                  },
                  {
                    step: '03',
                    title: 'Deterministic Fit',
                    desc: `${valPct}% value cosine + ${opPct}% operator overlap. Neutral prose below ${SCORING_CONFIG.abstentionFloor} abstains.`,
                  },
                  {
                    step: '04',
                    title: 'Premise Substitution',
                    desc: 'Holds cognitive operators constant while substituting one foundational axiom.',
                  },
                ].map((stage) => (
                  <div key={stage.step} className="bg-white p-4">
                    <div className="font-mono text-xs font-medium text-[#0044cc]">{stage.step}</div>
                    <h3 className="mt-1 text-xs font-semibold text-[#0a0a0a]">{stage.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#3f3f46]">{stage.desc}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
                <div className="bg-[#f4f4f5] p-4">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Held-Out Top-1</div>
                  <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">11 / 13</div>
                  <div className="text-xs text-[#3f3f46]">85% on unseen primary texts</div>
                </div>
                <div className="bg-[#f4f4f5] p-4">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Negative Controls</div>
                  <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">0 / 5</div>
                  <div className="text-xs text-[#3f3f46]">0% false positives on neutral prose</div>
                </div>
                <div className="bg-[#f4f4f5] p-4">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Max Cosine</div>
                  <div className="mt-1 font-mono text-2xl font-semibold text-[#0a0a0a]">0.786</div>
                  <div className="text-xs text-[#3f3f46]">0 collinear pairs &gt; 0.80</div>
                </div>
                <div className="bg-[#f4f4f5] p-4">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">EULA Premise Flip</div>
                  <div className="mt-1 font-mono text-2xl font-semibold text-[#0044cc]">PASS</div>
                  <div className="text-xs text-[#3f3f46]">Legalist → Marxist #1</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#e4e4e7] bg-white px-4 py-3 font-mono text-xs text-[#0a0a0a]">
                <span>
                  rawScore(IR, W) = {SCORING_CONFIG.valueWeight.toFixed(2)} × cos(IR.values, W.values) +{' '}
                  {SCORING_CONFIG.operatorWeight.toFixed(2)} × overlap(IR.operators, W.operators)
                </span>
                <span className="text-[#71717a]">abstention floor: {SCORING_CONFIG.abstentionFloor}</span>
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

      {/* Minimal Technical Footer */}
      <footer className="border-t border-[#e4e4e7] py-6 text-xs text-[#71717a]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span className="font-mono text-[11px]">
            DOGMATICON · MIT License · Belief IR v1.0
          </span>
          <div className="flex items-center gap-5 font-mono text-[11px]">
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
