import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw, Share2, Swords } from 'lucide-react';
import {
  QUIZ_QUESTIONS,
  QUIZ_SCORING_VERSION,
  QUIZ_VERSION,
  compareQuizSubmissions,
  decodeQuizAnswers,
  scoreQuickDogma,
} from '../../shared/quiz.js';
import { SPECIMENS, computeSpecimenProfile } from '../../shared/specimens.js';
import { valueVectorCosine } from '../../shared/worldviews.js';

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
        Plate {String(order).padStart(2, '0')} · Engraved Diagram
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

  // Compute Indirect Atlas Neighbors + Direct AI Model proximity
  const neighbors = useMemo(() => {
    if (!result) return { humans: [], ai: [] };
    const scored = SPECIMENS.map((s) => {
      const prof = computeSpecimenProfile(s);
      const vec = prof.combined?.centroid || {};
      const sim = Number(valueVectorCosine(result.valueVector, vec).toFixed(3));
      return { specimen: s, sim, topDogma: prof.combined?.foundational?.[0]?.name || '' };
    }).sort((a, b) => b.sim - a.sim);
    return {
      humans: scored.filter((x) => x.specimen.category !== 'ai_model').slice(0, 3),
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
              Dogma Battle · Direct Shared-Dilemma Comparison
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
            <RotateCcw className="h-3.5 w-3.5" /> Take Quiz Fresh
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          {[
            { label: 'Participant A', r: battle.resA },
            { label: 'Participant B', r: battle.resB },
          ].map(({ label, r }) => (
            <div key={label} className="rounded-xl border border-[#e4e4e7] bg-[#f7f5f0] p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a]">{label}</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#0a0a0a]">{r.archetype.title}</div>
              <p className="mt-1 text-sm text-[#3f3f46]">{r.archetype.portrait}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.prioritizedValues.map((v) => (
                  <span key={v.key} className="rounded-full border border-[#d4d4d8] bg-white px-2.5 py-0.5 text-xs text-[#18181b]">
                    {v.label} ↑
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#e4e4e7] bg-white p-6 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f4f4f5] pb-4 mb-4">
            <h2 className="font-serif text-xl font-semibold text-[#0a0a0a]">Where You Converge & Diverge</h2>
            <span className="font-mono text-xs text-[#52525b]">
              {battle.band} ({battle.cosine.toFixed(2)}) · {battle.agreements.length}/12 exact matches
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
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#9a6b32] mb-2">Sharpest Value Cleavages</div>
              <div className="flex flex-wrap gap-2">
                {battle.topDivergentValues.map((v) => (
                  <span key={v.key} className="rounded-md bg-[#fbf6ee] px-2.5 py-1 text-xs font-medium text-[#9a6b32]">
                    {v.label} ({v.a.toFixed(2)} vs {v.b.toFixed(2)})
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
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
        {/* SURFACE 1: CONCISE SHAREABLE DOGMA CARD */}
        <section className="overflow-hidden rounded-2xl border border-[#d6d0c4] bg-[#f7f5f0] shadow-sm">
          <div className="border-b border-[#e5dfd2] bg-[#18181b] px-6 py-4 text-[#f7f5f0] flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#d6b382]">
              DOGMATICON · QUICK DOGMA v{result.quizVersion}
            </span>
            <span className="font-mono text-[11px] text-[#a1a1aa]">
              {result.archetype.commitmentStyle.label}
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-[#0a0a0a]">
              {result.archetype.title}
            </h1>
            <p className="mt-3 max-w-2xl text-base sm:text-lg leading-relaxed text-[#27272a]">
              {result.archetype.portrait}
            </p>

            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {/* Top Foundations */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                  Philosophical Foundations
                </div>
                <div className="space-y-2.5">
                  {result.foundational.slice(0, 3).map((f) => (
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
                        <span className="text-sm font-medium text-[#0a0a0a] group-hover:underline">{f.name}</span>
                        <span className="font-mono text-xs text-[#52525b]">{f.score.toFixed(2)}</span>
                      </div>
                      <div className="text-[11px] text-[#71717a]">{f.band}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Prioritize vs Willing to Sacrifice */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-2">
                  What You Prioritize
                </div>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {result.prioritizedValues.map((v) => (
                    <span key={v.key} className="rounded-full bg-[#eef5f6] px-2.5 py-0.5 text-xs font-medium text-[#2b5863]">
                      {v.label}
                    </span>
                  ))}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-2">
                  Willing to Sacrifice
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.sacrificedValues.map((v) => (
                    <span key={v.key} className="rounded-full bg-[#faf3e8] px-2.5 py-0.5 text-xs font-medium text-[#9a6b32]">
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Philosophical Foil */}
              <div className="rounded-xl border border-[#e5dfd2] bg-white p-4 flex flex-col justify-between">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a6b32] mb-2">
                    Your Philosophical Foil
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/dogmas/${result.foil.id}`)}
                    className="font-serif text-lg font-semibold text-[#0a0a0a] hover:underline text-left"
                  >
                    {result.foil.name}
                  </button>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52525b]">
                    {result.foil.tagline}
                  </p>
                </div>
                <div className="mt-3 font-mono text-[10px] text-[#71717a]">
                  Opposition cosine: {result.foil.cosine.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Unresolved Question */}
            <div className="mt-6 rounded-xl border border-[#e5dfd2] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a]">
                Your Unresolved Question
              </div>
              <p className="mt-1.5 font-serif text-base sm:text-lg text-[#0a0a0a]">
                {result.unresolvedQuestion}
              </p>
            </div>

            {/* Share & Battle Action Bar */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => copyLink('share')}
                className="inline-flex items-center gap-2 rounded-full bg-[#18181b] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#27272a]"
              >
                {copied === 'share' ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                {copied === 'share' ? 'Share URL Copied' : 'Copy Shareable Dogma Card Link'}
              </button>
              <button
                type="button"
                onClick={() => copyLink('battle')}
                className="inline-flex items-center gap-2 rounded-full border border-[#18181b] bg-white px-4 py-2.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
              >
                {copied === 'battle' ? <Check className="h-3.5 w-3.5" /> : <Swords className="h-3.5 w-3.5" />}
                {copied === 'battle' ? 'Battle Invite Copied' : 'Challenge a Friend (Dogma Battle)'}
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
          </div>
        </section>

        {/* SURFACE 2: FULL ANALYTICAL BREAKDOWN (Values + Axioms + Epistemics + Atlas Neighbors) */}
        <section className="mt-10 space-y-6">
          <div className="flex items-baseline justify-between border-b border-[#e4e4e7] pb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#0a0a0a]">Full Analytical Breakdown</h2>
            <span className="font-mono text-[11px] text-[#71717a]">Zero-inference client compile · v{result.scoringVersion}</span>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {/* Independent Dimension 2: Foundational Axioms */}
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                Underlying Axioms You Endorsed
              </div>
              <ul className="space-y-2 text-sm text-[#27272a]">
                {result.axioms.map((ax) => (
                  <li key={ax.id} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9a6b32]" />
                    <span>{ax.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Independent Dimension 3: Epistemic Orientation */}
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-3">
                Epistemic Orientation (How You Decide)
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

          {/* Atlas Neighbors (Explicitly distinguishing Indirect Proximity vs AI Benchmark) */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717a] mb-1">
                Atlas Neighbors · Indirect Philosophical Proximity
              </div>
              <p className="text-[11px] text-[#71717a] mb-3">
                Compared via 21-value profile against documented quotes &amp; actions (not direct quiz responses).
              </p>
              <div className="space-y-2.5">
                {neighbors.humans.map(({ specimen, sim, topDogma }) => (
                  <button
                    key={specimen.id}
                    type="button"
                    onClick={() => {
                      trackTelemetry('atlas_from_quiz', { targetId: specimen.id });
                      onNavigate(`/specimens/${specimen.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-[#f4f4f5] px-3 py-2 text-left hover:border-[#d4d4d8] hover:bg-[#fafafa]"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#0a0a0a]">{specimen.name}</div>
                      <div className="text-[11px] text-[#71717a]">{specimen.role} · {topDogma}</div>
                    </div>
                    <span className="font-mono text-xs text-[#52525b]">{sim.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#e4e4e7] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#2b5863] mb-1">
                AI Dogma Index · Frontier Model Proximity
              </div>
              <p className="text-[11px] text-[#71717a] mb-3">
                Benchmarked on standardized 12-dilemma battery + Dogmatic Rigidity perturbations.
              </p>
              <div className="space-y-2.5">
                {neighbors.ai.map(({ specimen, sim, topDogma }) => (
                  <button
                    key={specimen.id}
                    type="button"
                    onClick={() => {
                      trackTelemetry('atlas_from_quiz', { targetId: specimen.id });
                      onNavigate(`/specimens/${specimen.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-[#f4f4f5] px-3 py-2 text-left hover:border-[#d4d4d8] hover:bg-[#fafafa]"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#0a0a0a]">{specimen.name}</div>
                      <div className="text-[11px] text-[#71717a]">{topDogma} · {specimen.dri?.quadrant}</div>
                    </div>
                    <span className="font-mono text-xs text-[#2b5863]">{sim.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => {
                trackTelemetry('atlas_from_quiz', { targetId: 'atlas_index' });
                onNavigate('/specimens');
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[#d4d4d8] bg-white px-5 py-2.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              Explore the Living Philosophical Atlas <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================
  // VIEW 3: ONE QUESTION PER SCREEN (Mobile-First, Zero Gate)
  // =========================================================
  const pct = Math.round(((stepIndex) / QUIZ_QUESTIONS.length) * 100);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {challengerCode && (
        <div className="mb-4 rounded-lg border border-[#e5dfd2] bg-[#f7f5f0] px-4 py-2.5 text-xs text-[#3f3f46] flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#9a6b32]" />
          <span>You’ve been challenged to a <strong>Dogma Battle</strong>. Finish these 12 dilemmas to see where you collide.</span>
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
