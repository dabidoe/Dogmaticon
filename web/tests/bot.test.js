import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryBotStore,
  handleBotMention,
  parseBotMention,
  resolveBotMode,
} from '../worker/bot.js';
import { createMemoryBudgetStore } from '../worker/budget.js';
import { formatXBotReply } from '../shared/voice.js';
import { normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';

test('parseBotMention recognizes explicit @dogmaticon compile, opt-out, and ignores casual mentions', () => {
  assert.deepEqual(parseBotMention('@dogmaticon compile'), { action: 'compile', command: 'compile' });
  assert.deepEqual(parseBotMention('hey @dogmaticon examine this'), { action: 'compile', command: 'examine' });
  assert.deepEqual(parseBotMention('@dogmaticon opt-out'), { action: 'opt_out', command: 'opt-out' });
  assert.deepEqual(parseBotMention('@dogmaticon stop'), { action: 'opt_out', command: 'stop' });
  assert.deepEqual(parseBotMention('have you seen @dogmaticon lately?'), { action: 'ignore', command: 'lately' });
  assert.deepEqual(parseBotMention('@dogmaticon'), { action: 'ignore', command: '' });
});

test('resolveBotMode enforces X_BOT_APPROVED=true hard lock before allowing live replies', () => {
  assert.equal(resolveBotMode({}).effective, 'dry-run');
  assert.equal(resolveBotMode({ X_BOT_MODE: 'manual-approval' }).effective, 'manual-approval');
  const blocked = resolveBotMode({ X_BOT_MODE: 'live', X_BOT_APPROVED: 'false' });
  assert.equal(blocked.effective, 'dry-run');
  assert.equal(blocked.approvalBlocked, true);
  const live = resolveBotMode({ X_BOT_MODE: 'live', X_BOT_APPROVED: 'true' });
  assert.equal(live.effective, 'live');
  assert.equal(live.approvalBlocked, false);
});

test('formatXBotReply produces URL-free <=280-char reply with IR version, affinities, values, ops, and phrase', () => {
  const ir = normalizeBeliefIr(
    {
      title: 'High Agency',
      verdict: 'See https://example.com for details',
      axioms: [{ id: 'a1', claim: 'Unrealized potential is a failure', provenance: 'reconstructed_assumption' }],
      values: [
        { key: 'agency', polarity: 'promote', weight: 0.9 },
        { key: 'ambition', polarity: 'promote', weight: 0.85 },
        { key: 'comfort', polarity: 'subordinate', weight: 0.8 },
      ],
      operators: [
        { op: 'DECOUPLE', target: 'permission', effect: 'severs permission' },
        { op: 'REVALUE', target: 'comfort', effect: 'comfort -> tax' },
      ],
    },
    '',
  );
  const mix = scoreWorldviewMix(ir);
  const reply = formatXBotReply(ir, mix, { maxChars: 280 });

  assert.ok(reply.length <= 280, `Expected <=280 chars, got ${reply.length}`);
  assert.match(reply, /^DOGMATICON \/ IR v1\.0/);
  assert.match(reply, /%/);
  assert.match(reply, /\+0\.90 discipline/);
  assert.match(reply, /Ops: DECOUPLE · REVALUE/);
  assert.doesNotMatch(reply, /https?:\/\//i);
  assert.doesNotMatch(reply, /dogmaticon\.org/i);
});

test('handleBotMention enforces dry-run, manual-approval, opt-out, loop prevention, per-user cap, and $5 X API cap', async () => {
  let llmCalls = 0;
  const mockLlm = async () => {
    llmCalls += 1;
    return {
      response: JSON.stringify({
        title: 'Anti-Comfort Maxim',
        summary: 'Frames comfort as a cost.',
        verdict: 'Calvinism with a standing desk.',
        axioms: [{ id: 'a1', claim: 'Nobody saves you', provenance: 'reconstructed_assumption' }],
        values: [
          { key: 'agency', polarity: 'promote', weight: 0.95 },
          { key: 'ambition', polarity: 'promote', weight: 0.9 },
          { key: 'comfort', polarity: 'subordinate', weight: 0.9 },
        ],
        operators: [
          { op: 'DECOUPLE', target: 'permission', effect: 'severs approval' },
          { op: 'REVALUE', target: 'comfort', effect: 'comfort -> tax' },
        ],
        constraints: ['reject(waiting_for_permission)'],
      }),
      usage: { prompt_tokens: 120, completion_tokens: 60, total_tokens: 180 },
      model: 'muse-ember-1.0',
    };
  };

  const botStore = createMemoryBotStore();
  const budgetStore = createMemoryBudgetStore();
  const posted = [];
  const parentText = 'Stop waiting for permission. Nobody is coming to save you, and comfort is just a slow tax.';

  // 1. Self-mention -> bot-loop prevention
  const selfSkip = await handleBotMention(
    { mentionId: 'm0', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'bot-999' },
    { env: { X_BOT_USER_ID: 'bot-999' }, botStore, budgetStore, llmComplete: mockLlm },
  );
  assert.equal(selfSkip.status, 'skipped');
  assert.equal(selfSkip.reason, 'self_mention');
  assert.equal(llmCalls, 0);

  // 2. Default dry-run mode compiles & queues without posting to X
  const dry = await handleBotMention(
    { mentionId: 'm1', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-alice' },
    {
      env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'dry-run' },
      botStore,
      budgetStore,
      llmComplete: mockLlm,
      postReply: async (t) => { posted.push(t); return 'x1'; },
    },
  );
  assert.equal(dry.status, 'dry_run');
  assert.equal(posted.length, 0);
  assert.equal(llmCalls, 1);
  assert.ok(dry.replyText.length <= 280);
  assert.doesNotMatch(dry.replyText, /https?:\/\//i);

  // 3. Duplicate mentionId -> idempotently skipped
  const dup = await handleBotMention(
    { mentionId: 'm1', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-alice' },
    { env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'dry-run' }, botStore, budgetStore, llmComplete: mockLlm },
  );
  assert.equal(dup.status, 'skipped');
  assert.equal(dup.reason, 'already_replied');

  // 4. Manual-approval mode queues reply (and reuses parent cache -> 0 new LLM calls!)
  const manual = await handleBotMention(
    { mentionId: 'm2', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-bob' },
    { env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'manual-approval' }, botStore, budgetStore, llmComplete: mockLlm },
  );
  assert.equal(manual.status, 'pending_approval');
  assert.equal(manual.cached, true);
  assert.equal(llmCalls, 1);

  // 5. Opt-out stops future replies for that user
  const opt = await handleBotMention(
    { mentionId: 'm3', mentionText: '@dogmaticon opt-out', authorId: 'u-charlie' },
    { env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'live', X_BOT_APPROVED: 'true' }, botStore, budgetStore, llmComplete: mockLlm },
  );
  assert.equal(opt.status, 'opted_out');

  const afterOpt = await handleBotMention(
    { mentionId: 'm4', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-charlie' },
    { env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'live', X_BOT_APPROVED: 'true' }, botStore, budgetStore, llmComplete: mockLlm },
  );
  assert.equal(afterOpt.status, 'skipped');
  assert.equal(afterOpt.reason, 'opted_out');

  // 6. Live mode (when explicitly approved) posts URL-free reply & enforces per-user daily cap
  const liveDeps = {
    env: { X_BOT_USER_ID: 'bot-999', X_BOT_MODE: 'live', X_BOT_APPROVED: 'true', BOT_HANDLE_DAILY_LIMIT: '1', X_API_BUDGET_CENTS: '500' },
    botStore,
    budgetStore,
    llmComplete: mockLlm,
    postReply: async (t) => { posted.push(t); return `x-${posted.length}`; },
  };
  const rLive = await handleBotMention(
    { mentionId: 'm5', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-dave' },
    liveDeps,
  );
  assert.equal(rLive.status, 'replied');
  assert.equal(posted.length, 1);

  const rCapped = await handleBotMention(
    { mentionId: 'm6', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-dave' },
    liveDeps,
  );
  assert.equal(rCapped.status, 'skipped');
  assert.equal(rCapped.reason, 'user_daily_limit');

  // 7. Hard $5 X API spending cap blocks once reached
  await botStore.addXSpend({ cents: 500, writes: 0 });
  const rBudget = await handleBotMention(
    { mentionId: 'm7', parentId: 'p1', parentText, mentionText: '@dogmaticon compile', authorId: 'u-eve' },
    liveDeps,
  );
  assert.equal(rBudget.status, 'skipped');
  assert.equal(rBudget.reason, 'x_api_budget_exhausted');
});


import { detectDebateInstruction, runDogmaticonChat } from '../worker/chat.js';

test('parseBotMention and detectDebateInstruction support debate / refute / support (with optional "as <persona>")', async () => {
  assert.deepEqual(detectDebateInstruction('debate'), { stance: 'debate', persona: '', raw: 'debate' });
  assert.deepEqual(detectDebateInstruction('debate as Diogenes'), { stance: 'debate', persona: 'Diogenes', raw: 'debate as Diogenes' });
  assert.deepEqual(detectDebateInstruction('refute this'), { stance: 'refute', persona: '', raw: 'refute this' });
  assert.deepEqual(detectDebateInstruction('refute as Machiavelli'), { stance: 'refute', persona: 'Machiavelli', raw: 'refute as Machiavelli' });
  assert.deepEqual(detectDebateInstruction('support'), { stance: 'support', persona: '', raw: 'support' });
  assert.deepEqual(detectDebateInstruction('support as Stoic'), { stance: 'support', persona: 'Stoic', raw: 'support as Stoic' });

  const m1 = parseBotMention('@dogmaticon refute as Diogenes');
  assert.equal(m1.action, 'debate');
  assert.equal(m1.command, 'refute');
  assert.equal(m1.instruction, 'refute as Diogenes');

  const m2 = parseBotMention('@dogmaticon support');
  assert.equal(m2.action, 'debate');
  assert.equal(m2.command, 'support');
  assert.equal(m2.instruction, 'support');

  const res = await runDogmaticonChat(
    {
      message: 'refute as Diogenes',
      currentIr: {
        title: 'Hustle Maxim',
        source: { text: 'Work 80 hours a week or stay broke.' },
        axioms: [{ id: 'a1', claim: 'Overwork is required for worth.', provenance: 'explicit_in_text', quote: 'Work 80 hours a week or stay broke.' }],
        values: [{ key: 'ambition', polarity: 'promote', weight: 0.9 }],
        operators: [{ op: 'REVALUE', target: 'rest', effect: 'equates rest with failure' }],
      },
      currentMix: { matches: [{ id: 'venture-capitalism', name: 'Founder / VC', percent: 70 }] },
    },
    {
      llmComplete: async () => ({
        model: 'mock-muse',
        usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
        response: JSON.stringify({
          targetLens: 'Refute: Diogenes',
          transformedText: 'The man who works 80 hours to buy a bigger cage is still just a well-paid prisoner. Step out of my sun.',
          keptOperators: ['REVALUE'],
          axiomFlip: { from: 'Overwork is required for worth.', to: 'Needing less beats earning more.' },
          fractureNote: 'Grindset equates freedom with accumulation; Cynicism equates it with needing nothing.',
          verdict: 'Diogenes declines the equity grant.',
        }),
      }),
    },
  );
  assert.equal(res.mode, 'transform');
  assert.equal(res.transform.targetLens, 'Refute: Diogenes');
  assert.ok(res.compactReply.length <= 280);
});
