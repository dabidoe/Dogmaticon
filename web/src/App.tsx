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
import { EDITORIAL_CASES } from './content/cases';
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

  // Homepage compiler workbench handoff
  const [homeDraft, setHomeDraft] = useState('');
  const [homeMode, setHomeMode] = useState<'analyze' | 'transform'>('analyze');
  const [homeTransform, setHomeTransform] = useState('');
  const [homeImage, setHomeImage] = useState<string | null>(null);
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
    if (!file || !file.type.startsWith('image/') || file.size > 4 * 1024 * 1024) return;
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
            {/* 01 / HERO: SWISS DOGMA DEFINITION + COMPILER WORKBENCH ABOVE THE FOLD */}
            <section className="grid items-start gap-10 border-b border-[#0a0a0a] py-10 sm:py-14 lg:grid-cols-12">
              {/* Left: Typographic Definition Specimen */}
              <div className="lg:col-span-5">
                <div className="font-mono text-[11px] text-[#71717a]">
                  01 / OPEN-SOURCE BELIEF COMPILER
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

                <p className="mt-5 text-sm leading-relaxed text-[#3f3f46]">
                  Dogmaticon compiles natural-language arguments back into inspectable structure: verbatim premises vs. unspoken assumptions, {CANONICAL_VALUES.length} canonical values, {OPERATOR_TAXONOMY.length} cognitive operators, and deterministic fit across {WORLDVIEWS.length} open-source worldview vectors. The LLM never invents percentages.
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
                    Worked cases (/cases)
                  </a>
                </div>
              </div>

              {/* Right: Compiler Workbench (pushed up above the fold) */}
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
                        className={`px-2.5 py-1 font-mono text-[11px] transition ${
                          homeMode === 'analyze'
                            ? 'bg-[#0a0a0a] text-white'
                            : 'text-[#3f3f46] hover:bg-white'
                        }`}
                      >
                        Compile IR
                      </button>
                      <button
                        type="button"
                        onClick={() => setHomeMode('transform')}
                        className={`px-2.5 py-1 font-mono text-[11px] transition ${
                          homeMode === 'transform'
                            ? 'bg-[#0044cc] text-white'
                            : 'text-[#3f3f46] hover:bg-white'
                        }`}
                      >
                        Compile + Substitute Premise
                      </button>
                    </div>
                    <span className="font-mono text-[11px] text-[#71717a]">
                      {quota && !byok.apiKey
                        ? `${quota.remaining}/${quota.limit} runs left`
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

                    {homeDetectedUrl && (
                      <div className="mb-2 inline-flex items-center gap-1.5 bg-[#f4f4f5] px-2 py-0.5 font-mono text-[11px] text-[#0044cc]">
                        <Link2 className="h-3 w-3" />
                        URL detected — will extract text
                      </div>
                    )}

                    <textarea
                      rows={4}
                      value={homeDraft}
                      onChange={(e) => setHomeDraft(e.target.value)}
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
                          placeholder="Target worldview or lens (e.g. Stoicism, Epicureanism, Agape lens, Civic Solidarity)"
                          className="w-full bg-transparent font-mono text-xs text-[#0a0a0a] placeholder:text-[#71717a] focus:outline-none"
                        />
                      </div>
                    )}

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
                        <span className="hidden font-mono text-[10px] text-[#a1a1aa] sm:inline">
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
                        <span>{homeMode === 'transform' ? 'Compile & Substitute' : 'Compile to IR'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 02 / FOUR-STAGE COMPILER PIPELINE */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">02 / ARCHITECTURE</div>
                  <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    How a passage is compiled, scored, and rewritten
                  </h2>
                </div>
                <a
                  href="/method#scoring"
                  onClick={navLinkClick('/method#scoring')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  Scoring &amp; uncertainty spec →
                </a>
              </div>

              <div className="mt-6 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: '01',
                    title: 'Verbatim Span Check',
                    desc: 'Explicit premises are verified against exact Unicode codepoint offsets. Unverified quotes are automatically downgraded to reconstructed_assumption.',
                  },
                  {
                    step: '02',
                    title: 'Parallel Signal Fan-Out',
                    desc: 'jev-1.14.0 runs 30 parallel Choice & Noul judgments (~150ms) across 18 canonical values, 12 cognitive operators, and deadpan irony.',
                  },
                  {
                    step: '03',
                    title: 'Deterministic Fit',
                    desc: `scoreWorldviewMix computes ${valPct}% value cosine + ${opPct}% operator overlap against ${WORLDVIEWS.length} open-source vectors. Neutral text below ${SCORING_CONFIG.abstentionFloor} abstains.`,
                  },
                  {
                    step: '04',
                    title: 'Premise Substitution',
                    desc: 'Holds the speaker’s cognitive operators and rhetorical structure constant while swapping one foundational axiom to show where the argument fractures.',
                  },
                ].map((stage) => (
                  <div key={stage.step} className="bg-white p-5">
                    <div className="font-mono text-xs font-medium text-[#0044cc]">{stage.step}</div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[#0a0a0a]">{stage.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#3f3f46]">{stage.desc}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#e4e4e7] bg-[#f4f4f5] px-4 py-3 font-mono text-xs text-[#0a0a0a]">
                <span>
                  rawScore(IR, W) = {SCORING_CONFIG.valueWeight.toFixed(2)} × cos(IR.values, W.values) +{' '}
                  {SCORING_CONFIG.operatorWeight.toFixed(2)} × overlap(IR.operators, W.operators)
                </span>
                <span className="text-[#71717a]">
                  abstention floor: {SCORING_CONFIG.abstentionFloor}
                </span>
              </div>
            </section>

            {/* 03 / AUDITED BENCHMARK */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">03 / EVALUATION (jev-1.14.0)</div>
                  <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Audited against 44 primary-source &amp; negative-control passages
                  </h2>
                </div>
                <a
                  href="/method#benchmark"
                  onClick={navLinkClick('/method#benchmark')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  Full benchmark report →
                </a>
              </div>

              <div className="mt-6 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-2 lg:grid-cols-4">
                <div className="bg-white p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Held-Out Top-1</div>
                  <div className="mt-1.5 font-mono text-3xl font-semibold text-[#0a0a0a]">11 / 13</div>
                  <div className="mt-1 text-xs text-[#3f3f46]">85% on unseen primary texts</div>
                </div>
                <div className="bg-white p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Negative Controls</div>
                  <div className="mt-1.5 font-mono text-3xl font-semibold text-[#0a0a0a]">0 / 5</div>
                  <div className="mt-1 text-xs text-[#3f3f46]">0% false positives on neutral prose</div>
                </div>
                <div className="bg-white p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">Max Pairwise Cosine</div>
                  <div className="mt-1.5 font-mono text-3xl font-semibold text-[#0a0a0a]">0.786</div>
                  <div className="mt-1 text-xs text-[#3f3f46]">0 collinear vector pairs &gt; 0.80</div>
                </div>
                <div className="bg-white p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717a]">EULA Premise Flip</div>
                  <div className="mt-1.5 font-mono text-3xl font-semibold text-[#0044cc]">PASS</div>
                  <div className="mt-1 text-xs text-[#3f3f46]">Legalist → Marxist #1 after swap</div>
                </div>
              </div>

              <p className="mt-3 text-xs text-[#71717a]">
                <strong className="text-[#0a0a0a]">Known misses (2/13 held-out):</strong> Peter Singer’s duty-phrased utilitarianism and Ambrose Bierce’s deadpan satire on “respectability” (now flagged by Jev’s{' '}
                <code className="font-mono text-[#0a0a0a]">meta_ironic</code> detector).
              </p>
            </section>

            {/* 04 / WORKED COMPILATIONS */}
            <section className="border-b border-[#e4e4e7] py-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#71717a]">04 / WORKED EXAMPLES</div>
                  <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                    Compiled passages &amp; premise substitutions
                  </h2>
                </div>
                <a
                  href="/cases"
                  onClick={navLinkClick('/cases')}
                  className="font-mono text-xs text-[#0044cc] hover:underline"
                >
                  All cases →
                </a>
              </div>

              <div className="mt-6 divide-y divide-[#e4e4e7] border-t border-[#e4e4e7]">
                {EDITORIAL_CASES.map((c) => (
                  <article key={c.slug} className="grid gap-6 py-7 lg:grid-cols-12">
                    <div className="lg:col-span-5">
                      <div className="flex items-center gap-2 font-mono text-[11px] text-[#71717a]">
                        <span className="font-medium text-[#0a0a0a]">{c.issueNumber}</span>
                        <span>/</span>
                        <span>{c.sourceLabel}</span>
                      </div>
                      <blockquote className="mt-2.5 border-l-2 border-[#0a0a0a] pl-3.5 text-sm leading-relaxed text-[#0a0a0a]">
                        “{c.sourceText}”
                      </blockquote>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.ir.operators.map((op) => (
                          <a
                            key={`${c.slug}-${op.op}`}
                            href={`/method#op-${op.op}`}
                            onClick={navLinkClick(`/method#op-${op.op}`)}
                            className="bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
                          >
                            {op.op}
                          </a>
                        ))}
                        {c.ir.values.slice(0, 3).map((v) => (
                          <a
                            key={`${c.slug}-${v.key}`}
                            href={`/method#val-${v.key}`}
                            onClick={navLinkClick(`/method#val-${v.key}`)}
                            className={`px-1.5 py-0.5 font-mono text-[10px] ${
                              v.polarity === 'promote'
                                ? 'bg-emerald-50 text-emerald-900'
                                : 'bg-red-50 text-red-900'
                            }`}
                          >
                            {v.polarity === 'promote' ? '+' : '−'}
                            {v.key}
                          </a>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-4">
                      <div className="font-mono text-[10px] uppercase text-[#71717a]">
                        Deterministic Worldview Fit
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {c.worldviewMix.matches.map((m) => (
                          <div key={m.id} className="text-xs">
                            <div className="flex items-center justify-between">
                              <a
                                href={`/method#wv-${m.id}`}
                                onClick={navLinkClick(`/method#wv-${m.id}`)}
                                className="font-medium text-[#0a0a0a] hover:text-[#0044cc]"
                              >
                                {m.name}
                              </a>
                              <span className="font-mono text-[11px] text-[#3f3f46]">
                                {m.percent}% <span className="text-[#71717a]">({m.rawScore.toFixed(2)})</span>
                              </span>
                            </div>
                            <div className="mt-1 h-1 w-full bg-[#e4e4e7]">
                              <div
                                className="h-full bg-[#0a0a0a]"
                                style={{ width: `${Math.min(100, Math.round(m.rawScore * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#3f3f46]">{c.ir.summary}</p>
                    </div>

                    <div className="flex flex-col justify-between border-l border-[#e4e4e7] pl-0 lg:col-span-3 lg:pl-5">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-[#71717a]">
                          Premise Substitution
                        </div>
                        <div className="mt-1.5 font-mono text-[11px] text-[#3f3f46]">
                          <span className="line-through text-[#71717a]">{c.premiseFrom}</span>
                          <span className="mx-1 text-[#0044cc]">→</span>
                          <span className="font-medium text-[#0a0a0a]">{c.premiseTo}</span>
                        </div>
                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#3f3f46]">
                          “{c.transform.transformedText}”
                        </p>
                      </div>
                      <a
                        href={`/s/${c.slug}`}
                        onClick={navLinkClick(`/s/${c.slug}`)}
                        className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-[#0044cc] hover:underline"
                      >
                        Inspect full IR &amp; spread
                        <ArrowRight className="h-3 w-3" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* 05 / SPECIFICATION INDEX */}
            <section className="py-12">
              <div className="font-mono text-[11px] text-[#71717a]">05 / OPEN SPECIFICATION</div>
              <div className="mt-4 grid gap-px border border-[#e4e4e7] bg-[#e4e4e7] sm:grid-cols-3">
                <a
                  href="/method#operators"
                  onClick={navLinkClick('/method#operators')}
                  className="group bg-white p-5 hover:bg-[#f4f4f5]"
                >
                  <div className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                    {OPERATOR_TAXONOMY.length}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                    Cognitive Operators →
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Typed reasoning primitives (DOUBT, DECOUPLE, REVALUE, ABSTRACT…) independent of ideological content.
                  </p>
                </a>
                <a
                  href="/method#values"
                  onClick={navLinkClick('/method#values')}
                  className="group bg-white p-5 hover:bg-[#f4f4f5]"
                >
                  <div className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                    {CANONICAL_VALUES.length}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                    Canonical Values →
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Signed coordinate system (+promote / −subordinate) shared across parsed arguments and worldview vectors.
                  </p>
                </a>
                <a
                  href="/method#worldviews"
                  onClick={navLinkClick('/method#worldviews')}
                  className="group bg-white p-5 hover:bg-[#f4f4f5]"
                >
                  <div className="font-mono text-2xl font-semibold text-[#0a0a0a]">
                    {WORLDVIEWS.length}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#0a0a0a] group-hover:text-[#0044cc]">
                    Worldview Models →
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3f3f46]">
                    Explicit, contested JSON vectors in web/shared/worldviews.js—calibrated on 44 passages and editable via PR.
                  </p>
                </a>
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
