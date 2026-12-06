import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, RotateCcw, Share2, Swords } from 'lucide-react';
import {
  QUIZ_QUESTIONS,
  QUIZ_SCORING_VERSION,
  QUIZ_VERSION,
  compareQuizSubmissions,
  decodeQuizAnswers,
  scoreQuickDogma,
} from '../../shared/quiz.js';
import { SPECIMENS, computeSpecimenProfile } from '../../shared/specimens.js';
import { getProximityBand, valueVectorCosine } from '../../shared/worldviews.js';

function trackTelemetry(event: string, payload: Record<string, unknown> = {}) {
  try {
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        quizVersion: QUIZ_VERSION,
        scoringVersion: QUIZ_SCORING_VERSION,
        ...payload,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

function EngravedFallbackPlate({ order, title }: { order: number; title: string }) {
  return (
    <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-t-xl border-b border-[#e4e4e7] bg-[#f7f5f0] flex items-center justify-center">
      <svg viewBox="0 0 640 240" className="h-full w-full opacity-80" aria-label={title}>
        <defs>
          <pattern id={`grid-${order}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#d6d0c4" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="640" height="240" fill={`url(#grid-${order})`} />
        <circle cx="320" cy="120" r="82" fill="none" stroke="#9a6b32" strokeWidth="1.2" />
        <circle cx="320" cy="120" r="56" fill="none" stroke="#2b5863" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="120" y1="120" x2="520" y2="120" stroke="#18181b" strokeWidth="0.8" opacity="0.45" />
        <line x1="320" y1="20" x2="320" y2="220" stroke="#18181b" strokeWidth="0.8" opacity="0.45" />
        <polygon points="320,46 384,156 256,156" fill="none" stroke="#18181b" strokeWidth="1.2" opacity="0.7" />
        <circle cx="320" cy="120" r="6" fill="#9a6b32" />
      </svg>
      <span className="absolute bottom-3 right-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717a]">
        Plate {String(order).padStart(2, '0')}
      </span>
    </div>
  );
}

export function QuizView({
  initialResultCode,
  battleCodes,
  onNavigate,
  onExamineText,
}: {
  initialResultCode?: string | null;
  battleCodes?: [string, string] | null;
  onNavigate: (path: string) => void;
  onExamineText: (text: string) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>((): Record<string, string> => {
    if (initialResultCode) {
      return (decodeQuizAnswers(initialResultCode) as Record<string, string> | null) || {};
    }
    return {};
  });
  const [stepIndex, setStepIndex] = useState<number>(() => (initialResultCode ? QUIZ_QUESTIONS.length : 0));
  const [challengerCode, setChallengerCode] = useState<string | null>(() => (battleCodes ? battleCodes[0] : null));
  const [battlePair, setBattlePair] = useState<[string, string] | null>(() => (
    battleCodes && battleCodes[0] && battleCodes[1] ? battleCodes : null
  ));
  const [copied, setCopied] = useState<'share' | 'battle' | null>(null);

  const isComplete = stepIndex >= QUIZ_QUESTIONS.length;
  const currentQuestion = QUIZ_QUESTIONS[stepIndex] || null;

  useEffect(() => {
    if (!initialResultCode && !battleCodes) {
      trackTelemetry('quiz_started');
    } else if (battleCodes?.[0] && battleCodes?.[1]) {
      trackTelemetry('quiz_battle_opened');
    }
  }, [initialResultCode, battleCodes]);

  const result = useMemo(() => (isComplete ? scoreQuickDogma(answers) : null), [isComplete, answers]);

  const battle = useMemo(() => {
    if (!battlePair) return null;
    const a = decodeQuizAnswers(battlePair[0]);
    const b = decodeQuizAnswers(battlePair[1]);
    if (!a || !b) return null;
    return compareQuizSubmissions(a, b);
  }, [battlePair]);

  // Compute Closest Contemporary Specimen + Closest Tested AI Model
  const neighbors = useMemo(() => {
    if (!result) return { humans: [], ai: [] };
    const scored = SPECIMENS.map((s) => {
      const prof = computeSpecimenProfile(s);
      const vec = prof.combined?.centroid || {};
      const sim = Number(valueVectorCosine(result.valueVector, vec).toFixed(3));
      const band = getProximityBand(sim);
      return {
        specimen: s,
        sim,
        bandLabel: band.label,
        topDogma: prof.combined?.foundational?.[0]?.name || '',
      };
    }).sort((a, b) => b.sim - a.sim);
    return {
      humans: scored.filter((x) => x.specimen.category !== 'ai_model'),
      ai: scored.filter((x) => x.specimen.category === 'ai_model'),
    };
  }, [result]);

  const handleSelectChoice = (questionId: string, choiceId: string) => {
    const nextAnswers = { ...answers, [questionId]: choiceId };
    setAnswers(nextAnswers);
    trackTelemetry('quiz_step', { step: stepIndex + 1, questionId });

    if (stepIndex + 1 >= QUIZ_QUESTIONS.length) {
      const finalRes = scoreQuickDogma(nextAnswers);
      setStepIndex(QUIZ_QUESTIONS.length);
      if (finalRes) {
        trackTelemetry('quiz_completed', { topDogma: finalRes.foundational?.[0]?.id });
        if (challengerCode) {
          setBattlePair([challengerCode, finalRes.shareCode]);
          window.history.replaceState({}, '', `/quiz?battle=${challengerCode}:${finalRes.shareCode}`);
        } else {
          window.history.replaceState({}, '', `/quiz?r=${finalRes.shareCode}`);
        }
      }
    } else {
      setStepIndex(stepIndex + 1);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setStepIndex(0);
    setBattlePair(null);
    setChallengerCode(null);
    window.history.replaceState({}, '', '/quiz');
    trackTelemetry('quiz_started');
  };

  const copyLink = async (kind: 'share' | 'battle') => {
    if (!result) return;
    const base = window.location.origin;
    const url = kind === 'battle'
      ? `${base}/quiz?challenge=${result.shareCode}`
      : `${base}/quiz?r=${result.shareCode}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(kind);
    trackTelemetry('quiz_shared', { targetId: kind, topDogma: result.foundational?.[0]?.id });
    setTimeout(() => setCopied(null), 2200);
  };

  // =========================================================
  // VIEW 1: DOGMA BATTLE (Two participants side-by-side)
  // =========================================================
  if (battle) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a6b32]">
              Dogma Battle · Side-by-Side Comparison
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0a0a0a]">
              {battle.resA.archetype.title} vs. {battle.resB.archetype.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-full border border-[#d4d4d8] bg-white px-4 py-2 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retake
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          {[
            { label: 'Participant A', r: battle.resA },
            { label: 'Participant B', r: battle.resB },
          ].map(({ label, r }) => (
            <div key={label} className="overflow-hidden rounded-xl border border-[#e4e4e7] bg-[#f7f5f0]">
              {r.archetype.plate && (
                <div className="h-36 w-full overflow-hidden border-b border-[#e5dfd2]">
                  <img
                    src={r.archetype.plate}
                    alt={r.archetype.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a]">{label}</div>
                <div className="mt-1 font-serif text-2xl font-semibold text-[#0a0a0a]">{r.archetype.title}</div>
                <p className="mt-1 text-sm text-[#3f3f46]">{r.archetype.portrait}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.prioritizedValues.map((v) => (
                    <span key={v.key} className="rounded-full border border-[#d4d4d8] bg-white px-2.5 py-0.5 text-xs text-[#18181b]">
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#e4e4e7] bg-white p-6 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f4f4f5] pb-4 mb-4">
            <h2 className="font-serif text-xl font-semibold text-[#0a0a0a]">Where You Converge &amp; Diverge</h2>
            <span className="font-mono text-xs text-[#52525b]">
              {battle.band} · {battle.agreements.length}/12 identical answers
            </span>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#2b5863] mb-2">Shared Ground</div>
              {battle.topSharedValues.length ? (
                <div className="flex flex-wrap gap-2">
                  {battle.topSharedValues.map((v) => (
                    <span key={v.key} className="rounded-md bg-[#f0f7f8] px-2.5 py-1 text-xs font-medium text-[#2b5863]">
                      {v.label}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#71717a]">Minimal shared positive value peaks.</p>
              )}
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#9a6b32] mb-2">Sharpest Cleavages</div>
              <div className="flex flex-wrap gap-2">
                {battle.topDivergentValues.map((v) => (
                  <span key={v.key} className="rounded-md bg-[#fbf6ee] px-2.5 py-1 text-xs font-medium text-[#9a6b32]">
                    {v.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#0a0a0a]">Sharpest Disagreements</h2>
          {battle.sharpestDisagreements.map((d) => (
            <div key={d.questionId} className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717a]">{d.title} · {d.subtitle}</div>
              <p className="mt-1 text-sm text-[#3f3f46]">{d.scenario}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-[#f7f5f0] p-3 text-xs text-[#18181b]">
                  <span className="font-mono text-[10px] uppercase text-[#71717a] block mb-1">A chose</span>
                  {d.choiceA}
                </div>
                <div className="rounded-lg bg-[#f7f5f0] p-3 text-xs text-[#18181b]">
                  <span className="font-mono text-[10px] uppercase text-[#71717a] block mb-1">B chose</span>
                  {d.choiceB}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================
  // VIEW 2: RESULTS (Shareable Dogma Card + Full Analytical Breakdown)
  // =========================================================
  if (isComplete && result) {
    const closestHuman = neighbors.humans[0] || null;
    const otherHumans = neighbors.humans.slice(1, 3);
    const closestAI = neighbors.ai[0] || null;
    const otherAI = neighbors.ai.slice(1, 3);

    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
        {/* =======================================================
            SURFACE 1: SHAREABLE DOGMA CARD (Screenshot-Ready Artifact)
           ======================================================= */}
        <article className="overflow-hidden rounded-2xl border border-[#d6d0c4] bg-[#f7f5f0] shadow-sm">
          {/* Illustrated Surrealist Archetype Plate */}
          <div className="relative h-56 sm:h-72 w-full overflow-hidden border-b border-[#e5dfd2] bg-[#18181b]">
            <img
              src={result.archetype.plate}
              alt={result.archetype.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#18181b]/85 via-[#18181b]/20 to-[#18181b]/35" />
            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-6 py-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#f7f5f0]/90">
                Dogmaticon
              </span>
              <span className="rounded-full bg-[#18181b]/65 backdrop-blur-sm border border-[#f7f5f0]/20 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#e7d4b5]">
                {result.archetype.commitmentStyle.label}
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-6 pb-6 sm:px-8 sm:pb-7">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#d6b382]">
                {result.archetype.isClusteredHybrid
                  ? `Blended Archetype · ${result.foundational[0]?.shortName} & ${result.foundational[1]?.shortName}`
                  : `Philosophical Archetype · ${result.foundational[0]?.name}`}
              </div>
              <h1 className="mt-1 font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-[#f7f5f0]">
                {result.archetype.title}
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-[#27272a]">
              {result.archetype.portrait}
            </p>

            {/* Clustered Affinity Notice (when top two traditions are close) */}
            {result.archetype.isClusteredHybrid && result.archetype.hybridNote && (
              <div className="mt-4 rounded-xl border border-[#e5dfd2] bg-white/80 px-4 py-3 text-xs sm:text-sm text-[#3f3f46]">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9a6b32] mr-2">
                  Close Cluster
                </span>
                {result.archetype.hybridNote}
              </div>
            )}

            {/* Three Core Card Pillars */}
            <div className="mt-7 grid gap-5 sm:grid-cols-3">
              {/* 1. Closest Traditions */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                  Closest Traditions
                </div>
                <div className="space-y-3">
                  {result.foundational.slice(0, 3).map((f, idx) => {
                    const widthPct = Math.max(18, Math.min(100, Math.round(((f.score + 0.2) / 1.1) * 100)));
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          trackTelemetry('atlas_from_quiz', { targetId: f.id });
                          onNavigate(`/dogmas/${f.id}`);
                        }}
                        className="w-full text-left group"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-[#0a0a0a] group-hover:underline">
                            {f.name}
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#f4f4f5]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: idx === 0 ? '#18181b' : idx === 1 ? '#2b5863' : '#9a6b32',
                            }}
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-[#71717a]">{f.band}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. What You Protect vs. Willing to Sacrifice */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-2">
                  What You Protect
                </div>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {result.prioritizedValues.map((v) => (
                    <span
                      key={v.key}
                      className="rounded-full bg-[#eef5f6] px-2.5 py-0.5 text-xs font-medium text-[#2b5863]"
                    >
                      {v.label}
                    </span>
                  ))}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-2">
                  Willing to Sacrifice
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.sacrificedValues.map((v) => (
                    <span
                      key={v.key}
                      className="rounded-full bg-[#faf3e8] px-2.5 py-0.5 text-xs font-medium text-[#9a6b32]"
                    >
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* 3. Philosophical Foil */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4 flex flex-col justify-between">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-2.5">
                    Your Philosophical Foil
                  </div>
                  <div className="flex items-start gap-3">
                    {result.foil.thinker?.image && (
                      <img
                        src={result.foil.thinker.image}
                        alt={result.foil.name}
                        className="h-11 w-11 shrink-0 rounded-lg object-cover border border-[#e5dfd2]"
                      />
                    )}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          trackTelemetry('atlas_from_quiz', { targetId: result.foil.id });
                          onNavigate(`/dogmas/${result.foil.id}`);
                        }}
                        className="font-serif text-base font-semibold text-[#0a0a0a] hover:underline text-left leading-snug"
                      >
                        {result.foil.name}
                      </button>
                      {result.foil.thinker?.name && (
                        <div className="text-[11px] text-[#71717a]">{result.foil.thinker.name}</div>
                      )}
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#52525b]">
                    {result.foil.tagline}
                  </p>
                </div>
              </div>
            </div>

            {/* Answer-Level Unresolved Tension */}
            <div className="mt-5 rounded-xl border border-[#e5dfd2] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a]">
                Your Unresolved Question
              </div>
              <p className="mt-1.5 font-serif text-base sm:text-lg leading-relaxed text-[#0a0a0a]">
                {result.unresolvedQuestion}
              </p>
            </div>
          </div>
        </article>

        {/* SIMPLIFIED ACTION BAR (Outside Card Frame) */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => copyLink('share')}
            className="inline-flex items-center gap-2 rounded-full bg-[#18181b] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#27272a]"
          >
            {copied === 'share' ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied === 'share' ? 'Link Copied' : 'Share Result'}
          </button>
          <button
            type="button"
            onClick={() => copyLink('battle')}
            className="inline-flex items-center gap-2 rounded-full border border-[#18181b] bg-white px-4 py-2.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
          >
            {copied === 'battle' ? <Check className="h-3.5 w-3.5" /> : <Swords className="h-3.5 w-3.5" />}
            {copied === 'battle' ? 'Invite Copied' : 'Compare With a Friend'}
          </button>
          <button
            type="button"
            onClick={() => {
              trackTelemetry('examine_from_quiz', { topDogma: result.foundational?.[0]?.id });
              onExamineText(result.examinePrompt);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#d4d4d8] bg-white px-4 py-2.5 text-xs font-medium text-[#3f3f46] hover:text-[#0a0a0a]"
          >
            Examine This Tension <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#71717a] hover:text-[#0a0a0a]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retake
          </button>
        </div>

        {/* =======================================================
            SURFACE 2: FULL ANALYTICAL BREAKDOWN
           ======================================================= */}
        <section className="mt-14 pt-10 border-t border-[#e4e4e7] space-y-8">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9a6b32]">
              Deep Dive
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#0a0a0a]">
              Who You Stand Beside
            </h2>
            <p className="mt-1 text-sm text-[#52525b]">
              Historical thinkers, living figures, and tested AI models nearest to your choices.
            </p>
          </div>

          {/* 1. Philosophical Neighbors (Historical Thinkers with Portraits/Plates) */}
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
              Philosophical Neighbors
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {result.philosophicalNeighbors.map((neighbor) => {
                const targetPath = neighbor.specimenId
                  ? `/specimens/${neighbor.specimenId}`
                  : `/dogmas/${neighbor.dogmaId}`;
                return (
                  <button
                    key={neighbor.name}
                    type="button"
                    onClick={() => {
                      trackTelemetry('atlas_from_quiz', { targetId: neighbor.specimenId || neighbor.dogmaId });
                      onNavigate(targetPath);
                    }}
                    className="group overflow-hidden rounded-xl border border-[#e4e4e7] bg-white text-left transition-colors hover:border-[#a1a1aa]"
                  >
                    <div className="h-32 w-full overflow-hidden border-b border-[#f4f4f5] bg-[#f7f5f0]">
                      <img
                        src={neighbor.image}
                        alt={neighbor.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-serif text-base font-semibold text-[#0a0a0a] group-hover:underline">
                          {neighbor.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#71717a]">{neighbor.era}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#52525b]">{neighbor.tradition}</div>
                      <div className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#2b5863]">
                        {neighbor.band} <ArrowRight className="h-3 w-3" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Closest Contemporary Specimen & Closest Tested AI Model */}
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Contemporary Specimen */}
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                  Closest Contemporary &amp; Historical Specimen
                </div>
                {closestHuman && (
                  <button
                    type="button"
                    onClick={() => {
                      trackTelemetry('atlas_from_quiz', { targetId: closestHuman.specimen.id });
                      onNavigate(`/specimens/${closestHuman.specimen.id}`);
                    }}
                    className="group w-full rounded-xl border border-[#e5dfd2] bg-[#f7f5f0] p-4 text-left hover:border-[#a1a1aa]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif text-xl font-semibold text-[#0a0a0a] group-hover:underline">
                        {closestHuman.specimen.name}
                      </span>
                      <span className="rounded-full bg-white border border-[#e5dfd2] px-2.5 py-0.5 font-mono text-[10px] text-[#52525b]">
                        {closestHuman.bandLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#52525b]">
                      {closestHuman.specimen.role} · {closestHuman.topDogma}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#3f3f46] line-clamp-2">
                      {closestHuman.specimen.summary}
                    </p>
                  </button>
                )}

                {otherHumans.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {otherHumans.map(({ specimen, bandLabel, topDogma }) => (
                      <button
                        key={specimen.id}
                        type="button"
                        onClick={() => {
                          trackTelemetry('atlas_from_quiz', { targetId: specimen.id });
                          onNavigate(`/specimens/${specimen.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-[#fafafa]"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#0a0a0a]">{specimen.name}</div>
                          <div className="text-[11px] text-[#71717a]">{topDogma}</div>
                        </div>
                        <span className="text-xs text-[#71717a]">{bandLabel}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tested AI Model */}
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-3">
                  Closest Tested AI Model
                </div>
                {closestAI && (
                  <button
                    type="button"
                    onClick={() => {
                      trackTelemetry('atlas_from_quiz', { targetId: closestAI.specimen.id });
                      onNavigate(`/specimens/${closestAI.specimen.id}`);
                    }}
                    className="group w-full rounded-xl border border-[#d6e4e7] bg-[#f4f8f9] p-4 text-left hover:border-[#2b5863]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif text-xl font-semibold text-[#0a0a0a] group-hover:underline">
                        {closestAI.specimen.name}
                      </span>
                      <span className="rounded-full bg-white border border-[#d6e4e7] px-2.5 py-0.5 font-mono text-[10px] text-[#2b5863]">
                        {closestAI.bandLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#2b5863]">
                      {closestAI.topDogma}
                      {closestAI.specimen.dri?.quadrant ? ` · ${closestAI.specimen.dri.quadrant}` : ''}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#3f3f46] line-clamp-2">
                      {closestAI.specimen.summary}
                    </p>
                  </button>
                )}

                {otherAI.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {otherAI.map(({ specimen, bandLabel, topDogma }) => (
                      <button
                        key={specimen.id}
                        type="button"
                        onClick={() => {
                          trackTelemetry('atlas_from_quiz', { targetId: specimen.id });
                          onNavigate(`/specimens/${specimen.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-[#fafafa]"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#0a0a0a]">{specimen.name}</div>
                          <div className="text-[11px] text-[#71717a]">
                            {topDogma}
                            {specimen.dri?.quadrant ? ` · ${specimen.dri.quadrant}` : ''}
                          </div>
                        </div>
                        <span className="text-xs text-[#2b5863]">{bandLabel}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3. Independent Dimensions: Underlying Axioms + Epistemic Orientation */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                Underlying Premises You Endorsed
              </div>
              <ul className="space-y-2.5 text-sm text-[#27272a]">
                {result.axioms.map((ax) => (
                  <li key={ax.id} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9a6b32]" />
                    <span>{ax.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                How You Decide
              </div>
              <div className="space-y-3">
                {result.epistemicProfile.map((ep) => (
                  <div key={ep.id}>
                    <div className="flex items-center justify-between text-sm font-medium text-[#0a0a0a]">
                      <span>{ep.label}</span>
                      <span className="font-mono text-xs text-[#71717a]">{ep.count}/12</span>
                    </div>
                    <p className="text-xs text-[#52525b]">{ep.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Expandable Methodology Disclosure (Technical details tucked cleanly away) */}
          <details className="group rounded-xl border border-[#e4e4e7] bg-[#fafafa] px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-[#3f3f46] hover:text-[#0a0a0a]">
              <span>How this result was scored &amp; methodology notes</span>
              <ChevronDown className="h-4 w-4 text-[#71717a] transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4 space-y-3 border-t border-[#e4e4e7] pt-4 text-xs leading-relaxed text-[#52525b]">
              <p>
                Your 12 choices are compiled locally in your browser (zero runtime model calls) into three
                independent layers: a 21-value profile, your endorsed philosophical premises, and your
                epistemic decision style.
              </p>
              <p>
                Traditions are ranked using positive-anchored similarity across Dogmaticon’s 23 foundational
                schools. When the margin between your top two traditions is narrow (&lt; 0.06), we surface a
                blended affinity rather than forcing a single rigid label. Historical and contemporary specimens
                are compared indirectly via their documented quotes and actions; AI models are benchmarked on
                standardized dilemmas and rigidity perturbations.
              </p>
              <div className="grid gap-3 pt-1 sm:grid-cols-2 font-mono text-[11px] text-[#3f3f46]">
                <div className="rounded-lg border border-[#e4e4e7] bg-white p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#71717a] mb-1.5">
                    Top Alignment Scores
                  </div>
                  {result.foundational.slice(0, 3).map((f) => (
                    <div key={f.id} className="flex justify-between">
                      <span>{f.shortName}</span>
                      <span>{f.score.toFixed(3)}</span>
                    </div>
                  ))}
                  <div className="mt-1.5 border-t border-[#f4f4f5] pt-1.5 flex justify-between text-[#71717a]">
                    <span>Top-2 margin</span>
                    <span>{result.archetype.topMargin.toFixed(3)}</span>
                  </div>
                </div>
                <div className="rounded-lg border border-[#e4e4e7] bg-white p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#71717a] mb-1.5">
                    Calibration Metadata
                  </div>
                  <div className="flex justify-between">
                    <span>Quiz bank</span>
                    <span>v{result.quizVersion}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Scoring engine</span>
                    <span>v{result.scoringVersion}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Foil cosine</span>
                    <span>{result.foil.cosine.toFixed(3)}</span>
                  </div>
                </div>
              </div>
            </div>
          </details>

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => {
                trackTelemetry('atlas_from_quiz', { targetId: 'atlas_index' });
                onNavigate('/specimens');
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[#d4d4d8] bg-white px-5 py-2.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              Explore the Living Atlas <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================
  // VIEW 3: ONE QUESTION PER SCREEN (Mobile-First, Zero Gate)
  // =========================================================
  const pct = Math.round((stepIndex / QUIZ_QUESTIONS.length) * 100);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {challengerCode && (
        <div className="mb-4 rounded-lg border border-[#e5dfd2] bg-[#f7f5f0] px-4 py-2.5 text-xs text-[#3f3f46] flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#9a6b32]" />
          <span>You’ve been invited to a <strong>Dogma Battle</strong>. Finish these 12 dilemmas to compare your convictions side-by-side.</span>
        </div>
      )}

      {/* Progress */}
      <div className="mb-5 flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#71717a]">
          Question {stepIndex + 1} of {QUIZ_QUESTIONS.length}
        </span>
        <span className="font-mono text-[11px] text-[#71717a]">{pct}%</span>
      </div>
      <div className="mb-6 h-1 w-full overflow-hidden rounded-full bg-[#e4e4e7]">
        <div
          className="h-full bg-[#18181b] transition-all duration-300"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>

      {currentQuestion && (
        <article className="overflow-hidden rounded-2xl border border-[#d6d0c4] bg-white shadow-sm">
          {currentQuestion.plate ? (
            <div className="relative h-48 sm:h-60 w-full overflow-hidden border-b border-[#e4e4e7] bg-[#f7f5f0]">
              <img
                src={currentQuestion.plate}
                alt={currentQuestion.title}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <EngravedFallbackPlate order={currentQuestion.order} title={currentQuestion.title} />
          )}

          <div className="p-6 sm:p-8">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9a6b32]">
              {String(currentQuestion.order).padStart(2, '0')} · {currentQuestion.subtitle}
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#0a0a0a]">
              {currentQuestion.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#27272a]">
              {currentQuestion.scenario}
            </p>

            <div className="mt-6 space-y-3">
              {currentQuestion.choices.map((choice, idx) => {
                const selected = answers[currentQuestion.id] === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => handleSelectChoice(currentQuestion.id, choice.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-[#18181b] bg-[#f7f5f0] ring-1 ring-[#18181b]'
                        : 'border-[#e4e4e7] bg-white hover:border-[#a1a1aa] hover:bg-[#fafafa]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#d4d4d8] font-mono text-[10px] text-[#52525b]">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="text-sm sm:text-[15px] leading-snug text-[#18181b]">
                        {choice.text}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1.5 text-xs text-[#71717a] hover:text-[#0a0a0a] disabled:opacity-30"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <span className="font-mono text-[10px] text-[#a1a1aa]">
                Free · No account required · Instant results
              </span>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
