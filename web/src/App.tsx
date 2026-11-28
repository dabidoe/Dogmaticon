import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Globe,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  ScanSearch,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { CURATED_GALLERY, STARTER_PASSAGES, TARGET_FRAMEWORKS } from '../shared/gallery.js';
import { CRUCIBLE_DILEMMAS, CRUCIBLE_LENSES } from '../shared/cruciblePresets.js';
import type { BudgetStatus, ByokSettings, DogmaticonRecord } from './lib/types';
import {
  fetchBudget,
  fetchGallery,
  fetchRecord,
  loadByokSettings,
  patchVisibility,
  postCrucible,
  postSwap,
  postXray,
  saveByokSettings,
} from './lib/api';
import { EditorialSwapCard } from './components/EditorialSwapCard';
import { SpectrumCard } from './components/SpectrumCard';
import { CrucibleCard } from './components/CrucibleCard';
import { DogmaticonEmblem } from './components/DogmaticonEmblem';
import { SettingsDrawer } from './components/SettingsDrawer';

type TabId = 'gallery' | 'swap' | 'xray' | 'crucible';

function parseShareSlug(): string | null {
  const match = window.location.pathname.match(/^\/s\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [tab, setTab] = useState<TabId>('gallery');
  const [shareSlug, setShareSlug] = useState<string | null>(() => parseShareSlug());
  const [sharedRecord, setSharedRecord] = useState<DogmaticonRecord | null>(null);
  const [sharedCanManage, setSharedCanManage] = useState(false);
  const [sharedError, setSharedError] = useState<string | null>(null);

  const [galleryItems, setGalleryItems] = useState<DogmaticonRecord[]>(
    () => CURATED_GALLERY as unknown as DogmaticonRecord[],
  );
  const [galleryFilter, setGalleryFilter] = useState<string>('all');
  const [selectedGallerySlug, setSelectedGallerySlug] = useState<string>(CURATED_GALLERY[0].slug);

  const [byok, setByok] = useState<ByokSettings>(() => loadByokSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);

  // Perspective Swap form state
  const [swapUrl, setSwapUrl] = useState('');
  const [swapText, setSwapText] = useState(STARTER_PASSAGES[0].text);
  const [swapAuthor, setSwapAuthor] = useState(STARTER_PASSAGES[0].author);
  const [swapTarget, setSwapTarget] = useState(TARGET_FRAMEWORKS[4].label);
  const [swapGenerateArt, setSwapGenerateArt] = useState(false);
  const [swapVisibility, setSwapVisibility] = useState<'private' | 'public'>('private');
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<DogmaticonRecord | null>(null);

  // Take X-Ray form state
  const [xrayText, setXrayText] = useState(STARTER_PASSAGES[3].text);
  const [xrayAuthor, setXrayAuthor] = useState(STARTER_PASSAGES[3].author);
  const [xrayWork, setXrayWork] = useState(STARTER_PASSAGES[3].work);
  const [xrayVisibility, setXrayVisibility] = useState<'private' | 'public'>('private');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);
  const [xrayResult, setXrayResult] = useState<DogmaticonRecord | null>(null);

  // Decision Crucible form state
  const [crucibleDilemma, setCrucibleDilemma] = useState(CRUCIBLE_DILEMMAS[0].text);
  const [crucibleLenses, setCrucibleLenses] = useState<string[]>(['stoicism', 'nietzsche', 'diogenes']);
  const [crucibleVisibility, setCrucibleVisibility] = useState<'private' | 'public'>('private');
  const [crucibleLoading, setCrucibleLoading] = useState(false);
  const [crucibleError, setCrucibleError] = useState<string | null>(null);
  const [crucibleResult, setCrucibleResult] = useState<DogmaticonRecord | null>(null);

  useEffect(() => {
    fetchBudget().then(setBudget).catch(() => {});
    fetchGallery()
      .then((res) => {
        if (Array.isArray(res.items) && res.items.length) setGalleryItems(res.items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!shareSlug) return;
    setSharedError(null);
    const localCurated = (CURATED_GALLERY as unknown as DogmaticonRecord[]).find((g) => g.slug === shareSlug);
    if (localCurated) {
      setSharedRecord(localCurated);
      setSharedCanManage(false);
    }
    fetchRecord(shareSlug)
      .then((res) => {
        setSharedRecord(res.record);
        setSharedCanManage(res.canManageVisibility);
      })
      .catch((err: Error) => {
        if (!localCurated) setSharedError(err.message);
      });
  }, [shareSlug]);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return galleryItems;
    return galleryItems.filter((item) => item.category === galleryFilter);
  }, [galleryItems, galleryFilter]);

  const activeGalleryRecord = useMemo(() => {
    return (
      filteredGallery.find((item) => item.slug === selectedGallerySlug)
      || filteredGallery[0]
      || galleryItems[0]
    );
  }, [filteredGallery, selectedGallerySlug, galleryItems]);

  const handleSaveByok = (next: ByokSettings) => {
    setByok(next);
    saveByokSettings(next);
  };

  const handleRunSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwapLoading(true);
    setSwapError(null);
    try {
      const res = await postSwap(
        {
          url: swapUrl.trim(),
          text: swapText.trim(),
          author: swapAuthor.trim(),
          targetFramework: swapTarget.trim(),
          generateArt: swapGenerateArt,
          visibility: swapVisibility,
        },
        byok,
      );
      setSwapResult(res.record);
      fetchBudget().then(setBudget).catch(() => {});
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Swap failed.');
    } finally {
      setSwapLoading(false);
    }
  };

  const handleRunXray = async (e: React.FormEvent) => {
    e.preventDefault();
    setXrayLoading(true);
    setXrayError(null);
    try {
      const res = await postXray(
        {
          text: xrayText.trim(),
          author: xrayAuthor.trim(),
          work: xrayWork.trim(),
          visibility: xrayVisibility,
        },
        byok,
      );
      setXrayResult(res.record);
      fetchBudget().then(setBudget).catch(() => {});
    } catch (err) {
      setXrayError(err instanceof Error ? err.message : 'X-Ray failed.');
    } finally {
      setXrayLoading(false);
    }
  };

  const toggleCrucibleLens = (id: string) => {
    setCrucibleLenses((prev) => {
      if (prev.includes(id)) return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleRunCrucible = async (e: React.FormEvent) => {
    e.preventDefault();
    setCrucibleLoading(true);
    setCrucibleError(null);
    try {
      const res = await postCrucible(
        {
          dilemma: crucibleDilemma.trim(),
          lensIds: crucibleLenses,
          visibility: crucibleVisibility,
        },
        byok,
      );
      setCrucibleResult(res.record);
      fetchBudget().then(setBudget).catch(() => {});
    } catch (err) {
      setCrucibleError(err instanceof Error ? err.message : 'Crucible collision failed.');
    } finally {
      setCrucibleLoading(false);
    }
  };

  const toggleRecordVis = async (
    current: DogmaticonRecord,
    next: 'private' | 'public',
    setter: (rec: DogmaticonRecord) => void,
  ) => {
    const res = await patchVisibility(current.slug, next);
    setter({ ...current, visibility: res.visibility });
    fetchGallery()
      .then((g) => {
        if (g.items?.length) setGalleryItems(g.items);
      })
      .catch(() => {});
  };

  const leaveShareView = () => {
    window.history.pushState({}, '', '/');
    setShareSlug(null);
    setSharedRecord(null);
    setSharedError(null);
  };

  return (
    <div className="min-h-screen bg-[#f6f2e8] text-[#141413]">
      {/* Masthead */}
      <header className="border-b-2 border-[#141413] bg-[#fcfaf4]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              if (shareSlug) leaveShareView();
              setTab('gallery');
            }}
            className="flex items-center gap-3 text-left"
          >
            <DogmaticonEmblem className="h-12 w-12 shrink-0" />
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-editorial text-3xl font-black tracking-tight text-[#141413]">
                  DOGMATICON
                </span>
                <span className="border border-[#141413] bg-[#c8372d] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#faf7f0]">
                  Automaton v1
                </span>
              </div>
              <p className="font-editorial text-sm italic text-[#57534e]">
                Remix the architecture of belief.
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 border border-[#141413] bg-[#f4efe3] px-3 py-1.5 font-mono text-xs font-bold hover:bg-[#141413] hover:text-[#faf7f0]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#a16207]" />
              {byok.apiKey
                ? 'BYOK Active'
                : budget
                  ? `Budget: $${(budget.dailyRemainingCents / 100).toFixed(2)} left today`
                  : 'Budget & BYOK'}
            </button>
          </div>
        </div>

        {/* Navigation */}
        {!shareSlug && (
          <nav className="border-t border-[#d6cfc0] bg-[#efe9da]">
            <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 sm:px-6">
              {(
                [
                  { id: 'gallery', label: 'Curated Gallery ($0)', icon: LayoutGrid },
                  { id: 'swap', label: 'Perspective Swap', icon: Shuffle },
                  { id: 'xray', label: 'X-Ray + Spectrum', icon: ScanSearch },
                  { id: 'crucible', label: 'Decision Crucible', icon: Flame },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
                    tab === id
                      ? 'border-[#c8372d] bg-[#fcfaf4] text-[#141413]'
                      : 'border-transparent text-[#57534e] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Shared /s/:slug View */}
        {shareSlug ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={leaveShareView}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-[#57534e] hover:text-[#141413]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dogmaticon
            </button>

            {sharedError ? (
              <div className="border-2 border-[#141413] bg-[#fcfaf4] p-6 font-mono text-sm text-[#c8372d]">
                {sharedError}
              </div>
            ) : sharedRecord ? (
              sharedRecord.kind === 'swap' ? (
                <EditorialSwapCard
                  record={sharedRecord}
                  canManageVisibility={sharedCanManage}
                  onToggleVisibility={(next) => toggleRecordVis(sharedRecord, next, setSharedRecord)}
                />
              ) : sharedRecord.kind === 'crucible' ? (
                <CrucibleCard
                  record={sharedRecord}
                  canManageVisibility={sharedCanManage}
                  onToggleVisibility={(next) => toggleRecordVis(sharedRecord, next, setSharedRecord)}
                />
              ) : (
                <SpectrumCard
                  record={sharedRecord}
                  canManageVisibility={sharedCanManage}
                  onToggleVisibility={(next) => toggleRecordVis(sharedRecord, next, setSharedRecord)}
                />
              )
            ) : (
              <div className="flex items-center gap-2 font-mono text-xs text-[#57534e]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading shared record…
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 1: CURATED GALLERY */}
        {!shareSlug && tab === 'gallery' && (
          <div className="space-y-6">
            <section className="flex flex-col justify-between gap-4 border-b border-[#d6cfc0] pb-6 md:flex-row md:items-end">
              <div className="max-w-2xl space-y-2">
                <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#c8372d]">
                  Zero-Login Instrument · Deterministic Span Receipts · Explicit Rubric
                </div>
                <h1 className="font-editorial text-3xl font-bold leading-tight text-[#141413] sm:text-4xl">
                  See the machinery behind any take — then swap its axioms without losing the voice.
                </h1>
                <p className="text-sm leading-relaxed text-[#44403c]">
                  Every curated card below verifies its exact quote spans deterministically and separates{' '}
                  <strong>explicit textual evidence</strong> from <strong>inferred assumptions</strong>. Browse at $0,
                  or run your own live Perspective Swap or X-Ray.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab('swap')}
                  className="inline-flex items-center gap-1.5 border-2 border-[#141413] bg-[#c8372d] px-4 py-2 font-mono text-xs font-bold uppercase text-[#faf7f0] shadow-[3px_3px_0_0_#141413] hover:translate-y-[-1px]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Remix a Take
                </button>
                <button
                  type="button"
                  onClick={() => setTab('xray')}
                  className="inline-flex items-center gap-1.5 border-2 border-[#141413] bg-[#fcfaf4] px-4 py-2 font-mono text-xs font-bold uppercase text-[#141413] shadow-[3px_3px_0_0_#141413] hover:translate-y-[-1px]"
                >
                  <ScanSearch className="h-3.5 w-3.5" />
                  X-Ray a Passage
                </button>
              </div>
            </section>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'All Curated' },
                { id: 'nonpolitical', label: 'Nonpolitical & Literary' },
                { id: 'historical', label: 'Historical' },
                { id: 'philosophical', label: 'Philosophy X-Ray' },
                { id: 'contemporary', label: 'Contemporary & Red ⇄ Blue' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setGalleryFilter(f.id);
                    const first =
                      f.id === 'all'
                        ? galleryItems[0]
                        : galleryItems.find((item) => item.category === f.id);
                    if (first) setSelectedGallerySlug(first.slug);
                  }}
                  className={`border border-[#141413] px-3 py-1 font-mono text-xs font-bold uppercase ${
                    galleryFilter === f.id
                      ? 'bg-[#141413] text-[#faf7f0]'
                      : 'bg-[#fcfaf4] text-[#44403c] hover:bg-[#ede7d8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Selector Rail + Active Card */}
            <div className="grid gap-6 lg:grid-cols-12">
              <aside className="space-y-2 lg:col-span-4">
                {filteredGallery.map((item) => {
                  const active = activeGalleryRecord?.slug === item.slug;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => setSelectedGallerySlug(item.slug)}
                      className={`w-full border p-3.5 text-left transition-all ${
                        active
                          ? 'border-2 border-[#141413] bg-[#fcfaf4] shadow-[4px_4px_0_0_#141413]'
                          : 'border-[#d6cfc0] bg-[#f4efe3]/80 hover:border-[#141413] hover:bg-[#fcfaf4]'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase">
                        <span
                          className={
                            item.kind === 'swap'
                              ? 'text-[#c8372d]'
                              : item.kind === 'crucible'
                                ? 'text-[#7c2d12]'
                                : 'text-[#1d4ed8]'
                          }
                        >
                          {item.kind === 'swap'
                            ? 'Perspective Swap'
                            : item.kind === 'crucible'
                              ? 'Decision Crucible'
                              : 'X-Ray + Spectrum'}
                        </span>
                        <span className="text-[#78716c]">{item.category}</span>
                      </div>
                      <div className="font-editorial text-base font-bold text-[#141413]">{item.title}</div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#57534e]">
                        {item.kind === 'swap'
                          ? item.swap?.dogmaticonVerdict
                          : item.kind === 'crucible'
                            ? item.crucible?.dogmaticonVerdict
                            : item.spectrum?.verdict}
                      </p>
                    </button>
                  );
                })}
              </aside>

              <div className="lg:col-span-8">
                {activeGalleryRecord &&
                  (activeGalleryRecord.kind === 'swap' ? (
                    <EditorialSwapCard record={activeGalleryRecord} />
                  ) : activeGalleryRecord.kind === 'crucible' ? (
                    <CrucibleCard record={activeGalleryRecord} />
                  ) : (
                    <SpectrumCard record={activeGalleryRecord} />
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PERSPECTIVE SWAP */}
        {!shareSlug && tab === 'swap' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRunSwap}
              className="space-y-4 border-2 border-[#141413] bg-[#fcfaf4] p-6 shadow-[6px_6px_0_0_#141413]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d6cfc0] pb-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold">Perspective Swap</h2>
                  <p className="text-xs text-[#57534e]">
                    Hold the speaker’s cognitive operators and cadence constant — flip only the axioms.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PASSAGES.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSwapUrl('');
                        setSwapText(p.text);
                        setSwapAuthor(p.author);
                      }}
                      className="border border-[#d6cfc0] bg-[#f4efe3] px-2 py-1 font-mono text-[10px] hover:border-[#141413]"
                    >
                      {p.author.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                    Public Tweet or Article URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={swapUrl}
                    onChange={(e) => setSwapUrl(e.target.value)}
                    placeholder="https://x.com/.../status/... or public article URL"
                    className="w-full border border-[#141413] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                    Speaker / Author (Optional)
                  </label>
                  <input
                    type="text"
                    value={swapAuthor}
                    onChange={(e) => setSwapAuthor(e.target.value)}
                    placeholder="e.g., Marcus Aurelius, Napoleon, Podcast Host"
                    className="w-full border border-[#141413] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                  Original Quote or Passage (Required if no URL)
                </label>
                <textarea
                  rows={4}
                  value={swapText}
                  onChange={(e) => setSwapText(e.target.value)}
                  placeholder="Paste a quote, tweet, or excerpt…"
                  className="w-full border border-[#141413] bg-white p-3 font-editorial text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase">
                  Target Worldview Framework (Pick a chip or type any custom lens)
                </label>
                <input
                  type="text"
                  value={swapTarget}
                  onChange={(e) => setSwapTarget(e.target.value)}
                  className="mb-2 w-full border border-[#141413] bg-white px-3 py-2 text-xs font-medium"
                />
                <div className="flex flex-wrap gap-1.5">
                  {TARGET_FRAMEWORKS.map((fw) => (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() => setSwapTarget(fw.label)}
                      className={`border px-2.5 py-1 font-mono text-[10px] ${
                        swapTarget === fw.label
                          ? 'border-[#141413] bg-[#141413] text-[#faf7f0]'
                          : 'border-[#d6cfc0] bg-[#f4efe3] text-[#44403c] hover:border-[#141413]'
                      }`}
                    >
                      {fw.label.split(' (')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Explicit Privacy & Stylized Art Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d6cfc0] pt-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px]">
                    <input
                      type="checkbox"
                      checked={swapGenerateArt}
                      onChange={(e) => setSwapGenerateArt(e.target.checked)}
                      className="accent-[#c8372d]"
                    />
                    <span>Stylized Muse caricature (non-photorealistic)</span>
                  </label>

                  <div className="inline-flex items-center border border-[#141413] font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSwapVisibility('private')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                        swapVisibility === 'private' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                      }`}
                    >
                      <Lock className="h-3 w-3" /> Private (Default)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSwapVisibility('public')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                        swapVisibility === 'public' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                      }`}
                    >
                      <Globe className="h-3 w-3" /> Public Share Link
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={swapLoading}
                  className="inline-flex items-center gap-2 border-2 border-[#141413] bg-[#c8372d] px-5 py-2 font-mono text-xs font-bold uppercase text-[#faf7f0] shadow-[3px_3px_0_0_#141413] disabled:opacity-50"
                >
                  {swapLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                  {swapLoading ? 'Remixing…' : 'Run Perspective Swap'}
                </button>
              </div>

              {swapError && (
                <div className="border border-[#c8372d] bg-red-50 p-3 font-mono text-xs text-[#991b1b]">
                  {swapError}
                </div>
              )}
            </form>

            {swapResult && (
              <EditorialSwapCard
                record={swapResult}
                canManageVisibility
                onToggleVisibility={(next) => toggleRecordVis(swapResult, next, setSwapResult)}
              />
            )}
          </div>
        )}

        {/* TAB 3: TAKE X-RAY + SPECTRUM */}
        {!shareSlug && tab === 'xray' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRunXray}
              className="space-y-4 border-2 border-[#141413] bg-[#fcfaf4] p-6 shadow-[6px_6px_0_0_#141413]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d6cfc0] pb-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold">Take X-Ray + Rubric Spectrum</h2>
                  <p className="text-xs text-[#57534e]">
                    Verify every quoted span deterministically, separate text from inference, and generate a{' '}
                    <code>@dogmaticon</code> reply card.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PASSAGES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setXrayText(p.text);
                        setXrayAuthor(p.author);
                        setXrayWork(p.work);
                      }}
                      className="border border-[#d6cfc0] bg-[#f4efe3] px-2 py-1 font-mono text-[10px] hover:border-[#141413]"
                    >
                      {p.label.split(' · ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                    Author / Speaker (Optional)
                  </label>
                  <input
                    type="text"
                    value={xrayAuthor}
                    onChange={(e) => setXrayAuthor(e.target.value)}
                    className="w-full border border-[#141413] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                    Work / Source Context (Optional)
                  </label>
                  <input
                    type="text"
                    value={xrayWork}
                    onChange={(e) => setXrayWork(e.target.value)}
                    className="w-full border border-[#141413] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                  Passage to X-Ray
                </label>
                <textarea
                  rows={5}
                  value={xrayText}
                  onChange={(e) => setXrayText(e.target.value)}
                  placeholder="Paste any tweet, paragraph, manifesto, or classical text…"
                  className="w-full border border-[#141413] bg-white p-3 font-editorial text-sm leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d6cfc0] pt-4">
                <div className="inline-flex items-center border border-[#141413] font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setXrayVisibility('private')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                      xrayVisibility === 'private' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                    }`}
                  >
                    <Lock className="h-3 w-3" /> Private (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setXrayVisibility('public')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                      xrayVisibility === 'public' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                    }`}
                  >
                    <Globe className="h-3 w-3" /> Public Share Link
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={xrayLoading}
                  className="inline-flex items-center gap-2 border-2 border-[#141413] bg-[#141413] px-5 py-2 font-mono text-xs font-bold uppercase text-[#faf7f0] shadow-[3px_3px_0_0_#c8372d] hover:bg-[#c8372d] disabled:opacity-50"
                >
                  {xrayLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {xrayLoading ? 'Analyzing…' : 'Run Argument X-Ray'}
                </button>
              </div>

              {xrayError && (
                <div className="border border-[#c8372d] bg-red-50 p-3 font-mono text-xs text-[#991b1b]">
                  {xrayError}
                </div>
              )}
            </form>

            {xrayResult && (
              <SpectrumCard
                record={xrayResult}
                canManageVisibility
                onToggleVisibility={(next) => toggleRecordVis(xrayResult, next, setXrayResult)}
              />
            )}
          </div>
        )}

        {/* TAB 4: DECISION CRUCIBLE */}
        {!shareSlug && tab === 'crucible' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRunCrucible}
              className="space-y-4 border-2 border-[#141413] bg-[#fcfaf4] p-6 shadow-[6px_6px_0_0_#141413]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d6cfc0] pb-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold">Decision Crucible</h2>
                  <p className="text-xs text-[#57534e]">
                    Collide 2–3 genuinely incompatible philosophical frameworks against a real — or absurdly petty —
                    dilemma. Zero polite averaging.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CRUCIBLE_DILEMMAS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setCrucibleDilemma(d.text)}
                      className="border border-[#d6cfc0] bg-[#f4efe3] px-2 py-1 font-mono text-[10px] hover:border-[#141413]"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase">
                  Dilemma or Trivial Dispute to Examine
                </label>
                <textarea
                  rows={4}
                  value={crucibleDilemma}
                  onChange={(e) => setCrucibleDilemma(e.target.value)}
                  placeholder="Describe a real crossroads, office dispute, or internet argument…"
                  className="w-full border border-[#141413] bg-white p-3 font-editorial text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase">
                  Select 2–3 Incompatible Lenses ({crucibleLenses.length} selected)
                </label>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {CRUCIBLE_LENSES.map((lens) => {
                    const active = crucibleLenses.includes(lens.id);
                    return (
                      <button
                        key={lens.id}
                        type="button"
                        onClick={() => toggleCrucibleLens(lens.id)}
                        className={`border p-2.5 text-left text-xs ${
                          active
                            ? 'border-2 border-[#141413] bg-[#141413] text-[#faf7f0]'
                            : 'border-[#d6cfc0] bg-[#f4efe3] text-[#141413] hover:border-[#141413]'
                        }`}
                      >
                        <div className="font-mono text-[10px] font-bold uppercase opacity-80">{lens.tradition}</div>
                        <div className="font-editorial text-sm font-bold">{lens.shortName}</div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] opacity-85">{lens.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d6cfc0] pt-4">
                <div className="inline-flex items-center border border-[#141413] font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCrucibleVisibility('private')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                      crucibleVisibility === 'private' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                    }`}
                  >
                    <Lock className="h-3 w-3" /> Private (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrucibleVisibility('public')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                      crucibleVisibility === 'public' ? 'bg-[#141413] text-[#faf7f0]' : 'bg-white text-[#44403c]'
                    }`}
                  >
                    <Globe className="h-3 w-3" /> Public Share Link
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={crucibleLoading}
                  className="inline-flex items-center gap-2 border-2 border-[#141413] bg-[#7c2d12] px-5 py-2 font-mono text-xs font-bold uppercase text-[#faf7f0] shadow-[3px_3px_0_0_#141413] disabled:opacity-50"
                >
                  {crucibleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                  {crucibleLoading ? 'Colliding…' : 'Collide Worldviews'}
                </button>
              </div>

              {crucibleError && (
                <div className="border border-[#c8372d] bg-red-50 p-3 font-mono text-xs text-[#991b1b]">
                  {crucibleError}
                </div>
              )}
            </form>

            {crucibleResult && (
              <CrucibleCard
                record={crucibleResult}
                canManageVisibility
                onToggleVisibility={(next) => toggleRecordVis(crucibleResult, next, setCrucibleResult)}
              />
            )}
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-[#d6cfc0] bg-[#efe9da] py-6 text-xs text-[#57534e]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="font-mono">
            <strong>DOGMATICON</strong> · Remix the architecture of belief. · Explicit rubric, zero arbitrary percentages.
          </div>
          <div className="flex flex-wrap gap-4 font-mono text-[11px]">
            <a href="/api/export.jsonl" className="underline hover:text-[#141413]">
              Export Public JSONL (for formal-engine/)
            </a>
            <button type="button" onClick={() => setSettingsOpen(true)} className="underline hover:text-[#141413]">
              Global Budget &amp; BYOK
            </button>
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
