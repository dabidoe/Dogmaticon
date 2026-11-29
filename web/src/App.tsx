import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Globe, Loader2, Lock, Settings2 } from 'lucide-react';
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
import { TryIt } from './components/TryIt';

type TabId = 'home' | 'swap' | 'xray' | 'crucible';

function parseShareSlug(): string | null {
  const match = window.location.pathname.match(/^\/s\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [tab, setTab] = useState<TabId>('home');
  const [shareSlug, setShareSlug] = useState<string | null>(() => parseShareSlug());
  const [sharedRecord, setSharedRecord] = useState<DogmaticonRecord | null>(null);
  const [sharedCanManage, setSharedCanManage] = useState(false);
  const [sharedError, setSharedError] = useState<string | null>(null);

  const [galleryItems, setGalleryItems] = useState<DogmaticonRecord[]>(
    () => CURATED_GALLERY as unknown as DogmaticonRecord[],
  );
  const [selectedSlug, setSelectedSlug] = useState<string>(CURATED_GALLERY[0].slug);

  const [byok, setByok] = useState<ByokSettings>(() => loadByokSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);

  // Remix (Swap) state
  const [swapUrl, setSwapUrl] = useState('');
  const [swapText, setSwapText] = useState(STARTER_PASSAGES[0].text);
  const [swapAuthor, setSwapAuthor] = useState(STARTER_PASSAGES[0].author);
  const [swapTarget, setSwapTarget] = useState(TARGET_FRAMEWORKS[4].label);
  const [swapVisibility, setSwapVisibility] = useState<'private' | 'public'>('private');
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<DogmaticonRecord | null>(null);

  // Take apart (X-Ray) state
  const [xrayText, setXrayText] = useState(STARTER_PASSAGES[3].text);
  const [xrayAuthor, setXrayAuthor] = useState(STARTER_PASSAGES[3].author);
  const [xrayWork, setXrayWork] = useState(STARTER_PASSAGES[3].work);
  const [xrayVisibility, setXrayVisibility] = useState<'private' | 'public'>('private');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);
  const [xrayResult, setXrayResult] = useState<DogmaticonRecord | null>(null);

  // Stress-test (Crucible) state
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

  const activeExample = useMemo(
    () => galleryItems.find((item) => item.slug === selectedSlug) || galleryItems[0],
    [galleryItems, selectedSlug],
  );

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
      setCrucibleError(err instanceof Error ? err.message : 'Crucible failed.');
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

  const openFromTryIt = (rec: DogmaticonRecord) => {
    if (rec.kind === 'swap') {
      setSwapResult(rec);
      setTab('swap');
    } else if (rec.kind === 'xray') {
      setXrayResult(rec);
      setTab('xray');
    } else {
      setCrucibleResult(rec);
      setTab('crucible');
    }
  };

  const leaveShareView = () => {
    window.history.pushState({}, '', '/');
    setShareSlug(null);
    setSharedRecord(null);
    setSharedError(null);
  };

  const renderCard = (
    record: DogmaticonRecord,
    canManage = false,
    onToggle?: (next: 'private' | 'public') => Promise<void>,
  ) => {
    if (record.kind === 'swap') {
      return (
        <EditorialSwapCard
          record={record}
          canManageVisibility={canManage}
          onToggleVisibility={onToggle}
        />
      );
    }
    if (record.kind === 'crucible') {
      return (
        <CrucibleCard
          record={record}
          canManageVisibility={canManage}
          onToggleVisibility={onToggle}
        />
      );
    }
    return (
      <SpectrumCard
        record={record}
        canManageVisibility={canManage}
        onToggleVisibility={onToggle}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#1c1917]">
      {/* Single Quiet Masthead */}
      <header className="border-b border-[#e7e2d8] bg-[#faf8f4]/95">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              if (shareSlug) leaveShareView();
              setTab('home');
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <DogmaticonEmblem className="h-7 w-7 shrink-0" />
            <span className="font-editorial text-xl tracking-tight text-[#1c1917]">Dogmaticon</span>
          </button>

          {!shareSlug && (
            <nav className="flex items-center gap-5 text-sm">
              {(
                [
                  { id: 'home', label: 'Home' },
                  { id: 'swap', label: 'Remix' },
                  { id: 'xray', label: 'Take apart' },
                  { id: 'crucible', label: 'Stress-test' },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`py-0.5 transition-colors ${
                    tab === id
                      ? 'font-medium text-[#1c1917] underline decoration-[#b91c1c] decoration-2 underline-offset-8'
                      : 'text-[#78716c] hover:text-[#1c1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs text-[#78716c] hover:text-[#1c1917]"
            title="Hosted budget & optional API key"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>{byok.apiKey ? 'BYOK' : 'Settings'}</span>
          </button>
        </div>
      </header>

      {/* Main Centered Editorial Column */}
      <main className="mx-auto max-w-4xl px-5 py-10">
        {/* Shared /s/:slug View */}
        {shareSlug ? (
          <div className="space-y-5">
            <button
              type="button"
              onClick={leaveShareView}
              className="inline-flex items-center gap-1.5 text-xs text-[#78716c] hover:text-[#1c1917]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dogmaticon
            </button>

            {sharedError ? (
              <div className="rounded-sm border border-[#e7e2d8] bg-white p-6 text-sm text-[#b91c1c]">
                {sharedError}
              </div>
            ) : sharedRecord ? (
              renderCard(sharedRecord, sharedCanManage, (next) =>
                toggleRecordVis(sharedRecord, next, setSharedRecord),
              )
            ) : (
              <div className="flex items-center gap-2 text-xs text-[#78716c]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading…
              </div>
            )}
          </div>
        ) : null}

        {/* HOME */}
        {!shareSlug && tab === 'home' && (
          <div className="space-y-12">
            <section className="max-w-2xl space-y-3">
              <h1 className="font-editorial text-4xl font-normal leading-tight tracking-tight text-[#1c1917]">
                Dogma, defined.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#57534e]">
                Three tools for pulling confident writing apart. You paste text in; you get the
                rewrite, the scorecard, or the argument back.
              </p>
              <p className="text-sm leading-relaxed text-[#78716c]">
                Examples below are free and static. Live runs draw on a shared daily budget or your
                own key, and stay private unless you publish them.
              </p>
            </section>

            <TryIt
              byok={byok}
              onDone={() => fetchBudget().then(setBudget).catch(() => {})}
              onOpenFull={openFromTryIt}
            />

            {/* Worked Examples — Clean Horizontal Picker + One Focused Card */}
            <section className="space-y-5 border-t border-[#e7e2d8] pt-10">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-editorial text-xl text-[#1c1917]">Worked examples</h2>
                <span className="text-xs text-[#78716c]">Free to browse · verified spans</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {galleryItems.map((item) => {
                  const active = activeExample?.slug === item.slug;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => setSelectedSlug(item.slug)}
                      className={`rounded-full px-3 py-1 text-xs transition-colors ${
                        active
                          ? 'bg-[#1c1917] text-[#faf8f4]'
                          : 'border border-[#e7e2d8] bg-white text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]'
                      }`}
                    >
                      {item.title.replace(' (Red → Blue)', '').replace(' (Blue → Red)', '').replace(' (X-Ray + Spectrum)', '')}
                    </button>
                  );
                })}
              </div>

              {activeExample && renderCard(activeExample)}
            </section>
          </div>
        )}

        {/* REMIX (PERSPECTIVE SWAP) */}
        {!shareSlug && tab === 'swap' && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h1 className="font-editorial text-3xl font-normal text-[#1c1917]">Remix a take</h1>
              <p className="text-sm text-[#78716c]">
                Paste a passage, pick the worldview it should have been written from. The rewrite keeps
                the author’s style and argumentative moves and changes the beliefs. Reused quotes are
                checked against your text; anything unverified is marked.
              </p>
            </div>

            <form onSubmit={handleRunSwap} className="space-y-5 rounded-sm border border-[#e7e2d8] bg-white p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716c]">
                <span>Try a starter:</span>
                {STARTER_PASSAGES.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSwapUrl('');
                      setSwapText(p.text);
                      setSwapAuthor(p.author);
                    }}
                    className="underline decoration-dotted underline-offset-4 hover:text-[#1c1917]"
                  >
                    {p.author.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403c]">
                  Quote or passage
                </label>
                <textarea
                  rows={4}
                  value={swapText}
                  onChange={(e) => setSwapText(e.target.value)}
                  placeholder="Paste any quote, tweet, or excerpt…"
                  className="w-full rounded-sm border border-[#e7e2d8] bg-[#faf8f4] p-3 font-editorial text-[15px] leading-relaxed outline-none focus:border-[#1c1917] focus:bg-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403c]">
                    Target worldview
                  </label>
                  <input
                    type="text"
                    list="dogmaticon-frameworks"
                    value={swapTarget}
                    onChange={(e) => setSwapTarget(e.target.value)}
                    className="w-full rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c1917]"
                  />
                  <datalist id="dogmaticon-frameworks">
                    {TARGET_FRAMEWORKS.map((fw) => (
                      <option key={fw.id} value={fw.label} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403c]">
                    Speaker or public URL (optional)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={swapAuthor}
                      onChange={(e) => setSwapAuthor(e.target.value)}
                      placeholder="Author"
                      className="rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c1917]"
                    />
                    <input
                      type="url"
                      value={swapUrl}
                      onChange={(e) => setSwapUrl(e.target.value)}
                      placeholder="https://…"
                      className="rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c1917]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#efeae0] pt-4 text-xs">
                <div className="flex flex-wrap items-center gap-5 text-[#57534e]">
                  <button
                    type="button"
                    onClick={() => setSwapVisibility((v) => (v === 'private' ? 'public' : 'private'))}
                    className="inline-flex items-center gap-1.5 hover:text-[#1c1917]"
                  >
                    {swapVisibility === 'public' ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    <span>{swapVisibility === 'public' ? 'Public link' : 'Private (default)'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={swapLoading}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#1c1917] px-5 py-2 text-xs font-medium text-[#faf8f4] hover:bg-[#b91c1c] disabled:opacity-40"
                >
                  {swapLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {swapLoading ? 'Remixing…' : 'Remix it'}
                </button>
              </div>

              {swapError && <p className="text-sm text-[#b91c1c]">{swapError}</p>}
            </form>

            {swapResult &&
              renderCard(swapResult, true, (next) => toggleRecordVis(swapResult, next, setSwapResult))}
          </div>
        )}

        {/* TAKE APART (X-RAY + SPECTRUM) */}
        {!shareSlug && tab === 'xray' && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h1 className="font-editorial text-3xl font-normal text-[#1c1917]">Take it apart</h1>
              <p className="text-sm text-[#78716c]">
                Paste a passage. Every claim goes in one of two piles: stated in the text, or inferred
                by the model. Quotes are verified against your text, and three dimensions are scored
                1–5 against a fixed rubric.
              </p>
            </div>

            <form onSubmit={handleRunXray} className="space-y-5 rounded-sm border border-[#e7e2d8] bg-white p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716c]">
                <span>Try a starter:</span>
                {STARTER_PASSAGES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setXrayText(p.text);
                      setXrayAuthor(p.author);
                      setXrayWork(p.work);
                    }}
                    className="underline decoration-dotted underline-offset-4 hover:text-[#1c1917]"
                  >
                    {p.label.split(' · ')[0]}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403c]">Passage</label>
                <textarea
                  rows={5}
                  value={xrayText}
                  onChange={(e) => setXrayText(e.target.value)}
                  placeholder="Paste any tweet, paragraph, manifesto, or classical quote…"
                  className="w-full rounded-sm border border-[#e7e2d8] bg-[#faf8f4] p-3 font-editorial text-[15px] leading-relaxed outline-none focus:border-[#1c1917] focus:bg-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  value={xrayAuthor}
                  onChange={(e) => setXrayAuthor(e.target.value)}
                  placeholder="Author (optional)"
                  className="rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c1917]"
                />
                <input
                  type="text"
                  value={xrayWork}
                  onChange={(e) => setXrayWork(e.target.value)}
                  placeholder="Work or context (optional)"
                  className="rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c1917]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#efeae0] pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => setXrayVisibility((v) => (v === 'private' ? 'public' : 'private'))}
                  className="inline-flex items-center gap-1.5 text-[#57534e] hover:text-[#1c1917]"
                >
                  {xrayVisibility === 'public' ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span>{xrayVisibility === 'public' ? 'Public link' : 'Private (default)'}</span>
                </button>

                <button
                  type="submit"
                  disabled={xrayLoading}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#1c1917] px-5 py-2 text-xs font-medium text-[#faf8f4] hover:bg-[#b91c1c] disabled:opacity-40"
                >
                  {xrayLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {xrayLoading ? 'Examining…' : 'Take it apart'}
                </button>
              </div>

              {xrayError && <p className="text-sm text-[#b91c1c]">{xrayError}</p>}
            </form>

            {xrayResult &&
              renderCard(xrayResult, true, (next) => toggleRecordVis(xrayResult, next, setXrayResult))}
          </div>
        )}

        {/* STRESS-TEST (CRUCIBLE) */}
        {!shareSlug && tab === 'crucible' && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h1 className="font-editorial text-3xl font-normal text-[#1c1917]">Stress-test a decision</h1>
              <p className="text-sm text-[#78716c]">
                Describe a dilemma. Each chosen philosophy returns a diagnosis, a judgment, and one
                concrete action. You get the disagreement, not a compromise.
              </p>
            </div>

            <form onSubmit={handleRunCrucible} className="space-y-5 rounded-sm border border-[#e7e2d8] bg-white p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716c]">
                <span>Starters:</span>
                {CRUCIBLE_DILEMMAS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setCrucibleDilemma(d.text)}
                    className="underline decoration-dotted underline-offset-4 hover:text-[#1c1917]"
                  >
                    {d.label.split(' · ')[1] || d.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403c]">Dilemma</label>
                <textarea
                  rows={4}
                  value={crucibleDilemma}
                  onChange={(e) => setCrucibleDilemma(e.target.value)}
                  placeholder="Describe the crossroads or petty dispute…"
                  className="w-full rounded-sm border border-[#e7e2d8] bg-[#faf8f4] p-3 font-editorial text-[15px] leading-relaxed outline-none focus:border-[#1c1917] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#44403c]">
                  Pick 2–3 philosophies ({crucibleLenses.length} selected)
                </label>
                <div className="flex flex-wrap gap-2">
                  {CRUCIBLE_LENSES.map((lens) => {
                    const active = crucibleLenses.includes(lens.id);
                    return (
                      <button
                        key={lens.id}
                        type="button"
                        onClick={() => toggleCrucibleLens(lens.id)}
                        className={`rounded-full px-3 py-1 text-xs transition-colors ${
                          active
                            ? 'bg-[#1c1917] text-[#faf8f4]'
                            : 'border border-[#e7e2d8] bg-white text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]'
                        }`}
                      >
                        {lens.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#efeae0] pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => setCrucibleVisibility((v) => (v === 'private' ? 'public' : 'private'))}
                  className="inline-flex items-center gap-1.5 text-[#57534e] hover:text-[#1c1917]"
                >
                  {crucibleVisibility === 'public' ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span>{crucibleVisibility === 'public' ? 'Public link' : 'Private (default)'}</span>
                </button>

                <button
                  type="submit"
                  disabled={crucibleLoading}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#1c1917] px-5 py-2 text-xs font-medium text-[#faf8f4] hover:bg-[#b91c1c] disabled:opacity-40"
                >
                  {crucibleLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {crucibleLoading ? 'Colliding…' : 'Stress-test it'}
                </button>
              </div>

              {crucibleError && <p className="text-sm text-[#b91c1c]">{crucibleError}</p>}
            </form>

            {crucibleResult &&
              renderCard(crucibleResult, true, (next) =>
                toggleRecordVis(crucibleResult, next, setCrucibleResult),
              )}
          </div>
        )}
      </main>

      <footer className="mt-16 border-t border-[#e7e2d8] py-8 text-xs text-[#78716c]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5">
          <span>Dogmaticon — Remix the architecture of belief.</span>
          <div className="flex gap-5">
            <a href="/api/export.jsonl" className="hover:text-[#1c1917]">
              Export JSONL
            </a>
            <button type="button" onClick={() => setSettingsOpen(true)} className="hover:text-[#1c1917]">
              Budget &amp; BYOK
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
