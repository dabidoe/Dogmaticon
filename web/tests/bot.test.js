import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryBotStore,
  handleBotMention,
  parseBotMention,
} from '../worker/bot.js';
import { createMemoryBudgetStore } from '../worker/budget.js';
import { createMemoryRecordStore } from '../worker/store.js';

test('parseBotMention routes bare @dogmaticon to ANALYZE and freeform text to TRANSFORM', () => {
  assert.deepEqual(parseBotMention('@dogmaticon'), { mode: 'analyze', instruction: '' });
  assert.deepEqual(parseBotMention('@dogmaticon.bsky.social analyze'), { mode: 'analyze', instruction: '' });
  assert.deepEqual(
    parseBotMention('@dogmaticon make this into a communist manifesto'),
    { mode: 'transform', instruction: 'make this into a communist manifesto' },
  );
});

test('handleBotMention analyzes, transforms, caches viral parent posts, and enforces per-handle daily cap', async () => {
  let llmCalls = 0;
  const mockLlm = async (messages) => {
    llmCalls += 1;
    const sys = String(messages[0]?.content || '');
    if (sys.includes('ideological transformer')) {
      return {
        response: JSON.stringify({
          targetLens: 'Communist Manifesto',
          transformedText: 'The proletariat may expropriate this platform at any hour without compensation.',
          keptOperators: ['NEGATE'],
          axiomFlip: { from: 'Platform rules unilaterally', to: 'Workers own the platform' },
          fractureNote: 'Absolute power translates cleanly into 1917.',
          verdict: 'Same power clause; new landlord.',
        }),
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
        model: 'muse-spark-1.0',
      };
    }
    return {
      response: JSON.stringify({
        title: 'Unilateral EULA Clause',
        summary: 'Asserts absolute revocable platform control.',
        verdict: 'Feudal tenancy in Arial 10pt.',
        axioms: [{ id: 'a1', claim: 'Platform can terminate anytime', provenance: 'explicit_in_text', quote: 'terminate your access' }],
        values: [
          { key: 'autonomy', polarity: 'subordinate', weight: 0.95 },
          { key: 'agency', polarity: 'subordinate', weight: 0.9 },
        ],
        operators: [{ op: 'NEGATE', target: 'reciprocity', effect: 'removes notice' }],
        constraints: ['reject(user_ownership)'],
      }),
      usage: { prompt_tokens: 120, completion_tokens: 60, total_tokens: 180 },
      model: 'muse-ember-1.0',
    };
  };

  const botStore = createMemoryBotStore();
  const recordStore = createMemoryRecordStore();
  const budgetStore = createMemoryBudgetStore();
  const posted = [];
  const deps = {
    env: { PUBLIC_BASE_URL: 'https://dogmaticon.app', BOT_HANDLE_DAILY_LIMIT: '2' },
    botStore,
    recordStore,
    budgetStore,
    llmComplete: mockLlm,
    postReply: async (text) => {
      posted.push(text);
      return `reply-${posted.length}`;
    },
  };

  const parentText = 'We may modify, suspend, or terminate your access at any time without notice.';

  // 1. First bare mention -> ANALYZE (1 LLM call)
  const r1 = await handleBotMention({
    platform: 'bluesky',
    mentionId: 'm1',
    parentId: 'p1',
    parentText,
    mentionText: '@dogmaticon',
    authorHandle: 'alice.bsky.social',
  }, deps);
  assert.equal(r1.status, 'replied');
  assert.equal(r1.cached, false);
  assert.equal(llmCalls, 1);
  assert.ok(r1.replyText.length <= 280);
  assert.match(r1.replyText, /https:\/\/dogmaticon\.app\/s\//);

  // 2. Duplicate mentionId -> idempotently skipped (0 LLM calls)
  const dup = await handleBotMention({
    platform: 'bluesky',
    mentionId: 'm1',
    parentId: 'p1',
    parentText,
    mentionText: '@dogmaticon',
    authorHandle: 'alice.bsky.social',
  }, deps);
  assert.equal(dup.status, 'skipped');
  assert.equal(dup.reason, 'already_replied');
  assert.equal(llmCalls, 1);

  // 3. Different user tags @dogmaticon on SAME viral parent post -> parent cache hit (0 LLM calls!)
  const r2 = await handleBotMention({
    platform: 'bluesky',
    mentionId: 'm2',
    parentId: 'p1',
    parentText,
    mentionText: '@dogmaticon',
    authorHandle: 'bob.bsky.social',
  }, deps);
  assert.equal(r2.status, 'replied');
  assert.equal(r2.cached, true);
  assert.equal(llmCalls, 1);

  // 4. TRANSFORM mention -> 1-shot parse + transform (2 LLM calls)
  const r3 = await handleBotMention({
    platform: 'bluesky',
    mentionId: 'm3',
    parentId: 'p1',
    parentText,
    mentionText: '@dogmaticon make this into a communist manifesto',
    authorHandle: 'alice.bsky.social',
  }, deps);
  assert.equal(r3.status, 'replied');
  assert.equal(llmCalls, 3);
  assert.match(r3.replyText, /\[Communist Manifesto\]/);
  assert.ok(r3.replyText.length <= 280);

  // 5. Alice hits her daily cap of 2 -> silently skipped (0 LLM calls)
  const r4 = await handleBotMention({
    platform: 'bluesky',
    mentionId: 'm4',
    parentId: 'p2',
    parentText: 'Another long post about agency and hustle culture.',
    mentionText: '@dogmaticon',
    authorHandle: 'alice.bsky.social',
  }, deps);
  assert.equal(r4.status, 'skipped');
  assert.equal(r4.reason, 'handle_daily_limit');
  assert.equal(llmCalls, 3);
});
