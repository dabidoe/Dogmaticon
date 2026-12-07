import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUIZ_ADAPTIVE_QUESTIONS,
  QUIZ_ASSET_MANIFEST,
  QUIZ_CORE_QUESTIONS,
  QUIZ_QUESTIONS,
  QUIZ_SCORING_VERSION,
  QUIZ_VERSION,
  buildPortableMindProfile,
  compareQuizSubmissions,
  decodeQuizAnswers,
  encodeQuizAnswers,
  scoreQuickDogma,
  selectAdaptiveQuestions,
} from '../shared/quiz.js';
import { SPECIMENS, SPECIMEN_MAP, compareSpecimens, computeSpecimenProfile } from '../shared/specimens.js';
import { PERSONA_KERNELS, buildPersonaSystemPrompt, resolvePersonaKernel } from '../shared/personaKernels.js';
import { CANONICAL_VALUES, DOGMA_GRAPH_EDGES, WORLDVIEWS } from '../shared/worldviews.js';
import { createApp } from '../worker/index.js';

const wc = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

test('Quick Dogma v2.1.0 bank has 12 Core + 10 Adaptive questions, manifest coverage, write-ins on all non-pick_two, and over-inference caps', () => {
  assert.equal(QUIZ_VERSION, '2.1.0');
  assert.equal(QUIZ_SCORING_VERSION, '2.1.0');
  assert.equal(QUIZ_QUESTIONS.length, 22);
  assert.equal(QUIZ_CORE_QUESTIONS.length, 12);
  assert.equal(QUIZ_ADAPTIVE_QUESTIONS.length, 10);

  for (const q of QUIZ_QUESTIONS) {
    assert.ok(q.id && q.internalTitle && q.scenario);
    assert.ok(QUIZ_ASSET_MANIFEST.assets[q.id], `Missing asset manifest entry for ${q.id}`);

    const expectedChoices = q.format === 'pick_two' ? 6 : 4;
    assert.equal(q.choices.length, expectedChoices, `Unexpected choice count on ${q.id}`);
    if (q.format !== 'pick_two') {
      assert.equal(q.allowWriteIn, true, `Expected write-in affordance on non-pick_two question ${q.id}`);
    }

    for (const c of q.choices) {
      assert.ok(c.id && c.text);
      assert.ok(wc(c.text) <= 12, `Choice ${c.id} exceeds 12 words (${wc(c.text)}): "${c.text}"`);
      assert.ok(Object.keys(c.values || {}).length > 0, `Empty value vector on ${q.id}/${c.id}`);
      const posCap = c.style === 'unconditional' ? 0.95 : 0.78;
      for (const [k, v] of Object.entries(c.values)) {
        if (v > 0 && !c.manual_override_note) {
          assert.ok(v <= posCap + 0.001, `Over-inference on ${q.id}/${c.id}.${k}=${v} (cap ${posCap})`);
        }
        if (v < 0) {
          assert.ok(v >= -0.451, `Unattenuated subordination on ${q.id}/${c.id}.${k}=${v}`);
        }
      }
    }
  }

  // Spot-check the 6 editorial pass requirements
  assert.ok(QUIZ_QUESTIONS.find((q) => q.id === 'envy-talent-01')?.choices.some((c) => c.id === 'et_glad'));
  assert.ok(QUIZ_QUESTIONS.find((q) => q.id === 'instinctive-admiration-04')?.choices.some((c) => c.id === 'ad_curious'));
  assert.ok(QUIZ_QUESTIONS.find((q) => q.id === 'no-scorecard-19')?.choices.some((c) => c.id === 'ns_premise'));
  assert.match(QUIZ_QUESTIONS.find((q) => q.id === 'calm-pill-15')?.scenario || '', /mandatory/i);
});

test('Regression fixture: Algorithm’s Painting human-effort choice elevates aesthetics rather than misclassifying necessary-condition negation', () => {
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

test('Quick Dogma v2.1 scoring, 22-char share-code round-trip, EIG adaptive discovery, blends, and portable profile work at $0 cost', () => {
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
  assert.equal(codeA.length, 22);
  assert.deepEqual(decodeQuizAnswers(codeA), answersA);

  const resA = scoreQuickDogma(answersA);
  assert.ok(resA.archetype.title);
  assert.ok(resA.archetype.plate.startsWith('/images/'));
  assert.equal(resA.foundational.length, 4);
  assert.equal(resA.philosophicalNeighbors.length, 3);
  assert.ok(resA.canSharpen);
  assert.equal(resA.nextAdaptiveQuestions.length, 3);

  const portable = buildPortableMindProfile(resA);
  assert.equal(portable.schemaVersion, '1.0.0');
  assert.ok(portable.compiledBrief.length > 20);

  const adaptive = selectAdaptiveQuestions(answersA, {}, 3);
  assert.equal(adaptive.length, 3);
  assert.ok(adaptive.every((q) => q.stage === 'adaptive'));

  const battle = compareQuizSubmissions(answersA, answersB);
  assert.equal(battle.comparisonType, 'direct_shared_dilemma');
  assert.equal(battle.agreements.length, 0);
  assert.ok(battle.sharpestDisagreements.length > 0);
});

test('Present priorities vs anticipated regrets tension and custom write-in highlights fire accurately', () => {
  const answers = {
    'good-life-priorities-07': ['gl_peace', 'gl_freedom'],
    'life-regret-24': ['lr_safe', 'lr_unmade'],
    'simulation-08': 'sim_no',
  };
  const customAnswers = {
    'dinner-table-03': {
      text: 'I speak calmly once, then let people sit with it.',
      values: { reason: 0.72, tranquility: 0.55 },
      style: 'conditional',
    },
  };

  const res = scoreQuickDogma(answers, { customAnswers });
  assert.equal(res.customHighlights.length, 1);
  assert.equal(res.matchedTensionId, 'present_vs_regret');
  assert.match(res.unresolvedQuestion, /played it too safe/i);
});

test('POST /api/quiz/score-custom allows 2 free anonymous write-ins per IP/day before requiring login', async () => {
  const app = createApp();
  const env = { ANON_QUIZ_WRITEIN_LIMIT: '2', FIREBASE_PROJECT_ID: 'dogmaticon-app' };
  const makeReq = () => app.request(
    'http://localhost/api/quiz/score-custom',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.42' },
      body: JSON.stringify({ prompt: 'Test prompt', answer: 'I would wait and see what happens first.' }),
    },
    env,
  );

  const r1 = await makeReq();
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.ok, true);
  assert.equal(d1.remaining, 1);

  const r2 = await makeReq();
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.remaining, 0);

  const r3 = await makeReq();
  assert.equal(r3.status, 401);
  const d3 = await r3.json();
  assert.equal(d3.code, 'LOGIN_REQUIRED');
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
  assert.ok(SPECIMEN_MAP['thomas-jefferson'] && SPECIMEN_MAP['benjamin-franklin']);
});

test('POST /api/persona/chat compiles intact persona kernels (Jefferson, Franklin, Kant) with anti-label rules and anonymous allowance', async () => {
  const jefferson = resolvePersonaKernel('Thomas Jefferson');
  assert.equal(jefferson.id, 'thomas-jefferson');
  const sysPrompt = buildPersonaSystemPrompt(jefferson, 'Protects autonomy even at the cost of security.');
  assert.match(sysPrompt, /INTACT CHARACTER KERNEL/);
  assert.match(sysPrompt, /NEVER announce your own name/);
  assert.match(sysPrompt, /SITUATIONAL SPOTLIGHT/);

  // Every persona has 3 unique, character-specific suggested prompts
  const promptSignatures = new Set();
  for (const p of Object.values(PERSONA_KERNELS)) {
    assert.ok(Array.isArray(p.suggestedPrompts) && p.suggestedPrompts.length === 3, `${p.id} missing 3 suggestedPrompts`);
    const sig = p.suggestedPrompts.join('|');
    assert.ok(!promptSignatures.has(sig), `Duplicate suggestedPrompts for ${p.id}`);
    promptSignatures.add(sig);
  }

  let capturedMessages = null;
  let capturedOpts = null;
  const app = createApp({
    llmCompleterFactory: (opts) => {
      capturedOpts = opts;
      return async (messages) => {
        capturedMessages = messages;
        return { response: 'Liberty rarely survives when people hand their conscience to a committee.' };
      };
    },
  });
  const env = { ANON_PERSONA_CHAT_LIMIT: '2', FIREBASE_PROJECT_ID: 'dogmaticon-app', META_API_KEY: 'test-key' };
  const postChat = () => app.request(
    'http://localhost/api/persona/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.7' },
      body: JSON.stringify({
        personaId: 'thomas-jefferson',
        userBrief: 'Protects autonomy and fairness.',
        messages: [{ role: 'user', content: 'Where would you disagree with me?' }],
      }),
    },
    env,
  );

  const r1 = await postChat();
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.persona.name, 'Thomas Jefferson');
  assert.equal(d1.remaining, 1);
  assert.equal(capturedOpts?.env, env, 'llmCompleterFactory must receive { env, byok, fetch } options object');
  assert.ok(capturedMessages?.[0]?.role === 'system');

  const r2 = await postChat();
  assert.equal(r2.status, 200);

  const r3 = await postChat();
  assert.equal(r3.status, 401);
  const d3 = await r3.json();
  assert.equal(d3.code, 'LOGIN_REQUIRED');
});
