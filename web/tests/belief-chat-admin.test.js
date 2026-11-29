import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCompactBreakdown,
  normalizeBeliefIr,
  scoreWorldviewMix,
} from '../shared/beliefIr.js';
import { createApp } from '../worker/index.js';

test('normalizeBeliefIr verifies exact spans and downgrades fabricated quotes', () => {
  const src = 'Stop waiting for permission. Nobody is coming to save you.';
  const ir = normalizeBeliefIr(
    {
      title: 'High Agency Maxim',
      axioms: [
        { id: 'a1', claim: 'Self-rescue', provenance: 'explicit_in_text', quote: 'Nobody is coming to save you.' },
        { id: 'a2', claim: 'Fabricated quote', provenance: 'explicit_in_text', quote: 'This text is not in source' },
      ],
      values: [
        { key: 'agency', polarity: 'promote', weight: 1.0, quote: 'Nobody is coming to save you.' },
        { key: 'comfort', polarity: 'subordinate', weight: 0.8 },
        { key: 'not_a_real_value', polarity: 'promote', weight: 1.0 },
      ],
      operators: [
        { op: 'DECOUPLE', target: 'permission', effect: 'severs permission from action', quote: 'Stop waiting for permission.' },
        { op: 'INVALID_OP', target: 'x', effect: 'y' },
      ],
      constraints: ['reject(waiting_for_permission)'],
    },
    src,
  );

  assert.equal(ir.axioms.length, 2);
  assert.equal(ir.axioms[0].provenance, 'explicit_in_text');
  assert.equal(ir.axioms[0].span.verified, true);
  assert.equal(ir.axioms[1].provenance, 'reconstructed_assumption');
  assert.equal(ir.axioms[1].span.verified, false);
  assert.equal(ir.values.length, 2);
  assert.equal(ir.operators.length, 1);
  assert.equal(ir.operators[0].op, 'DECOUPLE');
});

test('scoreWorldviewMix deterministically ranks Founder-VC / Work Ethic for high-agency anti-comfort IR', () => {
  const ir = normalizeBeliefIr(
    {
      title: 'Hustle Post',
      values: [
        { key: 'agency', polarity: 'promote', weight: 1.0 },
        { key: 'ambition', polarity: 'promote', weight: 0.95 },
        { key: 'growth', polarity: 'promote', weight: 0.9 },
        { key: 'comfort', polarity: 'subordinate', weight: 0.85 },
      ],
      operators: [{ op: 'REVALUE', target: 'comfort', effect: 'reframes comfort as cost' }],
    },
    '',
  );

  const mix = scoreWorldviewMix(ir);
  assert.equal(mix.matches.length, 3);
  assert.equal(mix.matches[0].id, 'venture-capitalism');
  const totalPct = mix.matches.reduce((s, m) => s + m.percent, 0);
  assert.equal(totalPct, 100);

  const compact = formatCompactBreakdown(ir, mix);
  assert.match(compact, /^This post is:/);
  assert.match(compact, /Founder \/ VC/);
});

test('/api/chat parses text, answers follow-ups, gates anonymous runs with LOGIN_REQUIRED, and logs admin telemetry', async () => {
  const mockLlm = () => async (messages) => {
    const isFollowup = String(messages[0]?.content || '').includes('follow-up question');
    if (isFollowup) {
      return {
        response: 'Under the Agape lens, this post expresses exhaustion with transactional relationships and a wish for honest care.',
        usage: { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 },
        model: 'test-model',
      };
    }
    return {
      response: JSON.stringify({
        title: 'Agency Over Comfort',
        summary: 'Argues that comfort undermines potential.',
        verdict: 'Calvinism with a standing desk.',
        axioms: [
          { id: 'a1', claim: 'Nobody rescues you', provenance: 'explicit_in_text', quote: 'Nobody is coming to save you.' },
        ],
        values: [
          { key: 'agency', polarity: 'promote', weight: 1.0 },
          { key: 'comfort', polarity: 'subordinate', weight: 0.8 },
        ],
        operators: [
          { op: 'REVALUE', target: 'comfort', effect: 'comfort -> slow tax' },
        ],
        constraints: ['reject(waiting_for_permission)'],
      }),
      usage: { prompt_tokens: 200, completion_tokens: 90, total_tokens: 290 },
      model: 'test-model',
    };
  };

  const mockVerifyToken = async (token) => {
    if (token === 'admin-token') {
      return { uid: 'u-admin', email: 'admin@example.com', name: 'Admin', picture: null };
    }
    if (token === 'user-token') {
      return { uid: 'u-1', email: 'user@example.com', name: 'User', picture: null };
    }
    return null;
  };

  const app = createApp({ llmCompleterFactory: mockLlm, verifyToken: mockVerifyToken });
  const env = {
    FIREBASE_PROJECT_ID: 'demo-proj',
    ADMIN_EMAILS: 'admin@example.com',
    ANON_FREE_LIMIT: '2',
    USER_DAILY_LIMIT: '10',
  };

  // Turn 1: anonymous parse
  const r1 = await app.request(
    '/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
      body: JSON.stringify({ message: 'Nobody is coming to save you. Comfort is a slow tax.' }),
    },
    env,
  );
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.mode, 'parse');
  assert.ok(d1.ir);
  assert.ok(d1.worldviewMix.matches.length > 0);
  assert.equal(d1.quota.remaining, 1);

  // Turn 2: anonymous follow-up
  const r2 = await app.request(
    '/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
      body: JSON.stringify({ message: 'Apply Agape', currentIr: d1.ir, currentMix: d1.worldviewMix }),
    },
    env,
  );
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.mode, 'followup');
  assert.equal(d2.quota.remaining, 0);

  // Turn 3: anonymous hits LOGIN_REQUIRED
  const r3 = await app.request(
    '/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
      body: JSON.stringify({ message: 'One more question', currentIr: d1.ir }),
    },
    env,
  );
  assert.equal(r3.status, 401);
  const d3 = await r3.json();
  assert.equal(d3.code, 'LOGIN_REQUIRED');

  // Signed-in user can continue
  const r4 = await app.request(
    '/api/chat',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user-token',
        'cf-connecting-ip': '1.2.3.4',
      },
      body: JSON.stringify({ message: 'One more question', currentIr: d1.ir }),
    },
    env,
  );
  assert.equal(r4.status, 200);

  // Non-admin blocked from /api/admin/overview
  const rAdminDenied = await app.request(
    '/api/admin/overview',
    { headers: { Authorization: 'Bearer user-token' } },
    env,
  );
  assert.equal(rAdminDenied.status, 403);

  // Admin can view token usage & users
  const rAdminOk = await app.request(
    '/api/admin/overview',
    { headers: { Authorization: 'Bearer admin-token' } },
    env,
  );
  assert.equal(rAdminOk.status, 200);
  const overview = await rAdminOk.json();
  assert.equal(overview.totals.allTime.requests, 3);
  assert.equal(overview.totals.allTime.totalTokens, 290 + 160 + 160);
  assert.equal(overview.users.length, 1);
  assert.equal(overview.users[0].email, 'user@example.com');
});
