import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUIZ_ADAPTIVE_QUESTIONS,
  QUIZ_CORE_QUESTIONS,
  QUIZ_QUESTIONS,
  QUIZ_SCORING_VERSION,
  QUIZ_VERSION,
  compareQuizSubmissions,
  decodeQuizAnswers,
  encodeQuizAnswers,
  scoreQuickDogma,
  selectAdaptiveQuestions,
} from '../shared/quiz.js';
import { SPECIMENS, SPECIMEN_MAP, compareSpecimens, computeSpecimenProfile } from '../shared/specimens.js';
import { CANONICAL_VALUES, DOGMA_GRAPH_EDGES, WORLDVIEWS } from '../shared/worldviews.js';

const wc = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

test('Quick Dogma v2.0.0 bank has 12 Core + 8 Adaptive questions, <12-word choices, and selective write-ins', () => {
  assert.equal(QUIZ_VERSION, '2.0.0');
  assert.equal(QUIZ_SCORING_VERSION, '2.0.0');
  assert.equal(QUIZ_QUESTIONS.length, 20);
  assert.equal(QUIZ_CORE_QUESTIONS.length, 12);
  assert.equal(QUIZ_ADAPTIVE_QUESTIONS.length, 8);

  const writeInCore = QUIZ_CORE_QUESTIONS.filter((q) => q.allowWriteIn).length;
  assert.ok(writeInCore >= 3 && writeInCore <= 5, `Expected 3-5 selective write-ins in Core, got ${writeInCore}`);

  for (const q of QUIZ_QUESTIONS) {
    assert.ok(q.id && q.title && q.scenario);
    const expectedChoices = q.format === 'pick_two' ? 6 : 4;
    assert.equal(q.choices.length, expectedChoices, `Unexpected choice count on ${q.id}`);
    for (const c of q.choices) {
      assert.ok(c.id && c.text);
      assert.ok(wc(c.text) <= 12, `Choice ${c.id} exceeds 12 words (${wc(c.text)}): "${c.text}"`);
      assert.ok(Array.isArray(c.axioms) && c.axioms.length >= 1);
      assert.ok(Array.isArray(c.epistemics) && c.epistemics.length >= 1);
      assert.ok(c.values && typeof c.values === 'object');
    }
  }
});

test('Regression fixture: Algorithm’s Painting human-struggle choice elevates aesthetics rather than misclassifying necessary-condition negation', () => {
  const q = QUIZ_QUESTIONS.find((item) => item.id === 'ai-painting-14');
  assert.ok(q, 'Expected ai-painting-14 in quiz bank');
  const humanCraft = q.choices.find((c) => c.id === 'ap_total');
  assert.ok(humanCraft, 'Expected ap_total choice');
  assert.ok(
    Number(humanCraft.values.aesthetics) > 0.5,
    `Expected positive aesthetics on ap_total, got ${humanCraft.values.aesthetics}`,
  );
  assert.ok(humanCraft.manual_override_note, 'Manual calibration override must remain documented');
});

test('Quick Dogma v2 scoring, pick_two URL share-code round-trip, EIG adaptive selector, and Dogma Battle work at $0 runtime cost', () => {
  const buildAnswers = (offset) => Object.fromEntries(
    QUIZ_CORE_QUESTIONS.map((q) => {
      if (q.format === 'pick_two') {
        return [q.id, [q.choices[offset].id, q.choices[offset + 1].id]];
      }
      return [q.id, q.choices[offset].id];
    }),
  );

  const answersA = buildAnswers(0);
  const answersB = buildAnswers(2);

  const codeA = encodeQuizAnswers(answersA);
  assert.equal(codeA.length, 20);
  assert.deepEqual(decodeQuizAnswers(codeA), answersA);

  const resA = scoreQuickDogma(answersA);
  assert.ok(resA.archetype.title);
  assert.ok(resA.archetype.plate.startsWith('/images/'));
  assert.equal(resA.foundational.length, 4);
  assert.equal(resA.philosophicalNeighbors.length, 3);
  assert.ok(resA.foil && resA.foil.id);
  assert.ok(resA.canSharpen, 'Stage 1 result should offer EIG Stage 2 sharpening');
  assert.equal(resA.nextAdaptiveQuestions.length, 3);

  const adaptive = selectAdaptiveQuestions(answersA, {}, 3);
  assert.equal(adaptive.length, 3);
  assert.ok(adaptive.every((q) => q.stage === 'adaptive'));

  const battle = compareQuizSubmissions(answersA, answersB);
  assert.equal(battle.comparisonType, 'direct_shared_dilemma');
  assert.equal(battle.agreements.length, 0);
  assert.ok(battle.sharpestDisagreements.length > 0);
});

test('Custom write-in and wildcard blend into 21-value profile and populate customHighlights', () => {
  const baseAnswers = {
    'golden-handcuffs-02': 'gh_refuse',
    'unexpected-windfall-27': 'uw_give',
    'simulation-08': 'sim_no',
  };
  const customAnswers = {
    'dinner-table-03': {
      text: 'I speak calmly once, then let people sit with it.',
      values: { reason: 0.85, tranquility: 0.6 },
      style: 'conditional',
    },
  };
  const wildcard = {
    text: 'Protect the vulnerable without surrendering personal independence.',
    values: { autonomy: 0.9, mercy: 0.85 },
    style: 'unconditional',
  };

  const res = scoreQuickDogma(baseAnswers, { customAnswers, wildcard });
  assert.equal(res.customHighlights.length, 2);
  assert.equal(res.customHighlights[0].id, 'dinner-table-03');
  assert.equal(res.customHighlights[1].id, 'wildcard-principle');
  assert.match(
    res.unresolvedQuestion,
    /independence.*obligations|cage/i,
    'Expected answer-level freedom_vs_obligation tension to fire on gh_refuse + uw_give',
  );
});

test('Living Philosophical Atlas specimens support live evidence toggling, role-constrained filtering, and comparison', () => {
  assert.equal(CANONICAL_VALUES.length, 21);
  assert.equal(WORLDVIEWS.length, 42);
  assert.ok(DOGMA_GRAPH_EDGES.some((e) => e.type === 'synthesizes'));
  assert.ok(DOGMA_GRAPH_EDGES.some((e) => e.type === 'splits_on'));
  assert.ok(DOGMA_GRAPH_EDGES.some((e) => e.type === 'opposes'));

  const marcus = SPECIMEN_MAP['marcus-aurelius'];
  const full = computeSpecimenProfile(marcus);
  const noRole = computeSpecimenProfile(marcus, { excludeRoleConstrained: true });
  assert.ok(full.activeActionCount > noRole.activeActionCount, 'Role-constrained filter should remove imperial office actions');
  assert.ok(full.professed.foundational[0].id === 'stoicism', 'Marcus Aurelius professed profile should anchor on Stoicism');

  const comp = compareSpecimens(SPECIMEN_MAP['bernie-sanders'], SPECIMEN_MAP['pope-francis']);
  assert.equal(comp.comparisonMode, 'indirect_proximity');
  assert.ok(comp.professedCosine > 0.5, `Expected strong professed alignment between Sanders & Francis, got ${comp.professedCosine}`);
  assert.ok(SPECIMENS.some((s) => s.category === 'ai_model' && s.dri?.ratio > 2));
});
