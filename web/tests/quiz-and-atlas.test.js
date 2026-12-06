import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUIZ_QUESTIONS,
  QUIZ_SCORING_VERSION,
  QUIZ_VERSION,
  compareQuizSubmissions,
  decodeQuizAnswers,
  encodeQuizAnswers,
  scoreQuickDogma,
} from '../shared/quiz.js';
import { SPECIMENS, SPECIMEN_MAP, compareSpecimens, computeSpecimenProfile } from '../shared/specimens.js';
import { CANONICAL_VALUES, DOGMA_GRAPH_EDGES, WORLDVIEWS } from '../shared/worldviews.js';

test('Quick Dogma v1.0.0 bank has 12 versioned dilemmas with stable IDs and independent values, axioms, and epistemics', () => {
  assert.equal(QUIZ_VERSION, '1.0.0');
  assert.equal(QUIZ_SCORING_VERSION, '1.0.0');
  assert.equal(QUIZ_QUESTIONS.length, 12);
  for (const q of QUIZ_QUESTIONS) {
    assert.ok(q.id && q.title && q.scenario);
    assert.equal(q.choices.length, 4);
    for (const c of q.choices) {
      assert.ok(c.id && c.text);
      assert.ok(Array.isArray(c.axioms) && c.axioms.length >= 1);
      assert.ok(Array.isArray(c.epistemics) && c.epistemics.length >= 1);
      assert.ok(c.values && typeof c.values === 'object');
    }
  }
});

test('Regression fixture: Machine’s Masterpiece human-craft choice elevates aesthetics rather than misclassifying necessary-condition negation as anti-aesthetics', () => {
  const q3 = QUIZ_QUESTIONS.find((q) => q.id === 'machines-masterpiece-001');
  assert.ok(q3, 'Expected machines-masterpiece-001 in quiz bank');
  const humanCraft = q3.choices.find((c) => c.id === 'art_human_craft');
  assert.ok(humanCraft, 'Expected art_human_craft choice');
  // Documented Jev-1.14.0 failure mode: raw text "Art requires human intention and effort; without them,
  // its value collapses" was scored aesthetics=-0.86 because Jev conflated stating a necessary condition
  // for aesthetic value with rejecting aesthetics itself. Our calibrated choice must keep aesthetics > 0.
  assert.ok(
    Number(humanCraft.values.aesthetics) > 0.5,
    `Expected positive aesthetics on art_human_craft, got ${humanCraft.values.aesthetics}`,
  );
  assert.ok(humanCraft.manual_override_note, 'Manual calibration override must remain documented');
});

test('Quick Dogma scoring, URL share-code round-trip, and Dogma Battle work deterministically at $0 runtime cost', () => {
  const answersA = Object.fromEntries(QUIZ_QUESTIONS.map((q) => [q.id, q.choices[0].id]));
  const answersB = Object.fromEntries(QUIZ_QUESTIONS.map((q) => [q.id, q.choices[1].id]));

  const codeA = encodeQuizAnswers(answersA);
  assert.equal(codeA.length, 12);
  assert.deepEqual(decodeQuizAnswers(codeA), answersA);

  const resA = scoreQuickDogma(answersA);
  assert.ok(resA.archetype.title);
  assert.ok(resA.foundational.length === 4);
  assert.ok(resA.foil && resA.foil.id);
  assert.ok(resA.axioms.length > 0);
  assert.ok(resA.epistemicProfile.length > 0);

  const battle = compareQuizSubmissions(answersA, answersB);
  assert.equal(battle.comparisonType, 'direct_shared_dilemma');
  assert.equal(battle.agreements.length, 0);
  assert.ok(battle.sharpestDisagreements.length > 0);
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
