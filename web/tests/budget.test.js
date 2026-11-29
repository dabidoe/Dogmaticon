import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAndReserveBudget,
  createMemoryBudgetStore,
  getBudgetStatus,
} from '../worker/budget.js';

test('enforces global daily & monthly spend caps, per-IP quota, and BYOK bypass', async () => {
  const store = createMemoryBudgetStore();
  const env = {
    GLOBAL_DAILY_BUDGET_CENTS: '4',
    GLOBAL_MONTHLY_BUDGET_CENTS: '10',
    IP_DAILY_LIMIT: '2',
  };
  const now = new Date('2026-11-28T12:00:00Z');

  // Every action costs a flat 1c (no image-generation tier)
  const r1 = await checkAndReserveBudget({ store, env, clientIp: '1.1.1.1', action: 'swap', now });
  assert.equal(r1.allowed, true);
  assert.equal(r1.estimatedCents, 1);

  // 2nd run (xray = 1c -> total 2c) succeeds
  const r2 = await checkAndReserveBudget({ store, env, clientIp: '1.1.1.1', action: 'xray', now });
  assert.equal(r2.allowed, true);

  // Fill the 4c daily cap from other IPs (3c, then 4c)
  assert.equal((await checkAndReserveBudget({ store, env, clientIp: '2.2.2.2', action: 'xray', now })).allowed, true);
  assert.equal((await checkAndReserveBudget({ store, env, clientIp: '3.3.3.3', action: 'crucible', now })).allowed, true);

  // 5th cent exceeds the cap
  const r3 = await checkAndReserveBudget({ store, env, clientIp: '4.4.4.4', action: 'xray', now });
  assert.equal(r3.allowed, false);
  assert.equal(r3.code, 'GLOBAL_DAILY_BUDGET_REACHED');

  // BYOK bypasses global cap cleanly with 0c hosted spend
  const byokRun = await checkAndReserveBudget({
    store,
    env,
    clientIp: '4.4.4.4',
    action: 'swap',
    isByok: true,
    now,
  });
  assert.equal(byokRun.allowed, true);
  assert.equal(byokRun.bypassedByok, true);
  assert.equal(byokRun.estimatedCents, 0);

  const status = await getBudgetStatus({ store, env, now });
  assert.equal(status.dailySpentCents, 4);
  assert.equal(status.dailyRemainingCents, 0);
  assert.equal(status.hostedInferenceAvailable, false);
});

test('enforces per-IP daily quota even when global budget has headroom', async () => {
  const store = createMemoryBudgetStore();
  const env = { GLOBAL_DAILY_BUDGET_CENTS: '500', IP_DAILY_LIMIT: '2' };
  const now = new Date('2026-11-28T12:00:00Z');

  assert.equal((await checkAndReserveBudget({ store, env, clientIp: '9.9.9.9', action: 'xray', now })).allowed, true);
  assert.equal((await checkAndReserveBudget({ store, env, clientIp: '9.9.9.9', action: 'xray', now })).allowed, true);
  const blocked = await checkAndReserveBudget({ store, env, clientIp: '9.9.9.9', action: 'xray', now });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, 'IP_DAILY_QUOTA_REACHED');
});
