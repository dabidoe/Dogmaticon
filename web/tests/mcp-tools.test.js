/**
 * Unit tests for the MCP tool layer (worker/mcp.js) and persona matching.
 * These use a stub `app.fetch` in place of the Hono worker, so they run with no
 * network, no model, and no installed dependencies.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MCP_COUNTS,
  MCP_TOOLS,
  buildPresetsPayload,
  handleToolCall,
  resolveTargetFramework,
} from '../worker/mcp.js';
import { resolvePersonaKernel, suggestPersonaIds } from '../shared/personaKernels.js';
import { WORLDVIEWS } from '../shared/worldviews.js';

const SAMPLE_IR = {
  title: 'Hard Work Explains Poverty',
  summary: 'Poverty proves low effort.',
  verdict: 'A tidy moral arithmetic.',
  axioms: [
    { id: 'a1', claim: 'Hard work always pays off', provenance: 'explicit_in_text', quote: 'Hard work always pays off', span: { verified: true } },
  ],
  values: [{ key: 'discipline', label: 'Discipline', polarity: 'promote', weight: 0.64 }],
  operators: [{ op: 'ABSTRACT', target: 'payoff', effect: 'universal law', quote: 'always pays off' }],
};
const SAMPLE_MIX = {
  fitStrength: 'strong',
  composition: { summary: 'Reads like Protestant Work Ethic.' },
  matches: [{ id: 'protestant-work-ethic', name: 'Protestant Work Ethic', percent: 100, rawScore: 0.5, matchedValues: [] }],
  opposites: [{ id: 'marxism', name: 'Marxism / Class Struggle', oppositionScore: 0.3 }],
};

/** A stand-in for the Hono app: records each internal request and returns canned API payloads. */
function makeStubApp(overrides = {}) {
  const calls = [];
  const app = {
    calls,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === 'GET' ? null : await req.json();
      calls.push({ path: url.pathname, body, headers: req.headers });
      const handler = overrides[url.pathname];
      if (handler) {
        const [status, data] = handler(body);
        return Response.json(data, { status });
      }
      const persisted = body?.persist !== false;
      const quota = { mode: 'anonymous', limit: 3, used: 1, remaining: 2, requiresLogin: false };
      if (url.pathname === '/api/chat') {
        return Response.json({
          mode: 'parse',
          reply: 'summary',
          ir: SAMPLE_IR,
          worldviewMix: SAMPLE_MIX,
          compactReply: 'This post is: 100% Protestant Work Ethic',
          slug: persisted ? 'hard-work-abc123' : null,
          accessToken: persisted ? 'tok-123' : null,
          visibility: persisted ? 'private' : null,
          shareUrl: persisted ? 'https://dogmaticon.org/s/hard-work-abc123' : null,
          usage: { total_tokens: 900 },
          cost: { totalCents: 0.04 },
          quota,
        });
      }
      if (url.pathname === '/api/swap') {
        return Response.json({
          record: {
            slug: persisted ? 'swap-abc' : null,
            saved: persisted,
            visibility: persisted ? 'private' : null,
            swap: {
              parodyDisclaimer: 'DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)',
              targetFramework: body.targetFramework,
              swappedTake: 'Rewritten take.',
              dogmaticonVerdict: 'Same engine, new altar.',
              art: { imageDataUrl: null },
            },
            socialReply: { compact: 'x https://dogmaticon.org' },
          },
          accessToken: persisted ? 'tok-swap' : null,
          shareUrl: null,
          usage: { total_tokens: 1200 },
          budget: { estimatedCents: 0.05 },
          quota,
        });
      }
      if (url.pathname === '/api/crucible') {
        return Response.json({
          record: {
            slug: persisted ? 'crucible-abc' : null,
            visibility: persisted ? 'private' : null,
            crucible: {
              title: 'Five Wages Against One Winter',
              contrastSummary: 'Fault line.',
              dogmaticonVerdict: 'None absolved you.',
              runs: [
                { lensId: 'stoicism', lensName: 'Stoicism (Epictetus)', transformedJudgment: 'J1', concreteAction: 'A1', blindSpotOnThisCase: 'B1' },
                { lensId: 'nietzsche', lensName: 'Nietzschean Revaluation (Genealogy)', transformedJudgment: 'J2', concreteAction: 'A2', blindSpotOnThisCase: 'B2' },
              ],
            },
          },
          accessToken: persisted ? 'tok-cru' : null,
          shareUrl: null,
          quota,
        });
      }
      if (url.pathname === '/api/persona/chat') {
        return Response.json({ ok: true, reply: 'Who owns the tools?', persona: { id: body.personaId, name: 'Karl Marx' }, remaining: 4 });
      }
      return Response.json({ error: 'not stubbed' }, { status: 404 });
    },
  };
  return app;
}

const call = (app, name, args) => handleToolCall(app, {}, new Headers(), name, args);

test('tools/list: every tool carries full annotations and an outputSchema', () => {
  for (const tool of MCP_TOOLS) {
    for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint']) {
      assert.equal(typeof tool.annotations[hint], 'boolean', `${tool.name} is missing ${hint}`);
    }
    assert.equal(tool.outputSchema?.type, 'object', `${tool.name} has no outputSchema`);
  }
  const byName = Object.fromEntries(MCP_TOOLS.map((t) => [t.name, t]));
  // Tools that can store a record are not read-only; the $0 tools are.
  assert.equal(byName.dogmaticon_analyze.annotations.readOnlyHint, false);
  assert.equal(byName.dogmaticon_presets.annotations.readOnlyHint, true);
  assert.equal(byName.dogmaticon_verify_and_score.annotations.idempotentHint, true);
});

test('tools/list: analyze needs text or url (neither is required alone), enums list valid IDs', () => {
  const byName = Object.fromEntries(MCP_TOOLS.map((t) => [t.name, t]));
  assert.equal(byName.dogmaticon_analyze.inputSchema.required, undefined);
  assert.ok(byName.dogmaticon_persona_chat.inputSchema.properties.personaId.enum.includes('karl-marx'));
  assert.ok(byName.dogmaticon_crucible.inputSchema.properties.lensIds.items.enum.includes('stoicism'));
  for (const name of ['dogmaticon_analyze', 'dogmaticon_transform', 'dogmaticon_crucible']) {
    assert.equal(byName[name].inputSchema.properties.save.default, false);
  }
});

test('tool descriptions use the real worldview count, not a stale "15"', () => {
  assert.equal(MCP_COUNTS.worldviews, WORLDVIEWS.length);
  const text = JSON.stringify(MCP_TOOLS);
  assert.doesNotMatch(text, /15 worldviews|15-worldview/);
  assert.match(text, new RegExp(`${WORLDVIEWS.length} worldviews`));
});

test('presets: default index is small; sections and ids narrow it', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_presets', {});
  assert.equal(res.isError, false);
  assert.equal(res.structuredContent.section, 'index');
  assert.ok(res.content[0].text.length < 10_000, `index is ${res.content[0].text.length} chars`);
  assert.equal(res.structuredContent.worldviews.length, WORLDVIEWS.length);
  assert.equal(app.calls.length, 0, 'presets should not hit the API');

  const one = buildPresetsPayload({ section: 'worldviews', ids: ['marxism'] });
  assert.equal(one.items.length, 1);
  assert.equal(one.items[0].id, 'marxism');

  const bad = await call(app, 'dogmaticon_presets', { section: 'nope' });
  assert.equal(bad.isError, true);
});

test('analyze: stores nothing by default and returns a compact result with quota', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_analyze', { text: 'Hard work always pays off.' });
  assert.equal(res.isError, false);
  assert.equal(app.calls[0].body.persist, false);
  const out = res.structuredContent;
  assert.equal(out.record, null);
  assert.equal(out.worldviewMix.matches[0].percent, 100);
  assert.equal(out.quota.remaining, 2);
  assert.ok(out.quota.resetsAt.endsWith('T00:00:00.000Z'));
  for (const key of ['usage', 'cost', 'accessToken', 'shareUrl', 'full']) {
    assert.equal(key in out, false, `compact output should not include ${key}`);
  }
});

test('analyze: save:true stores a private record; detail:full adds the raw payload', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_analyze', { text: 'Hard work always pays off.', save: true, detail: 'full' });
  assert.equal(app.calls[0].body.persist, true);
  assert.equal(app.calls[0].body.visibility, 'private');
  const out = res.structuredContent;
  assert.equal(out.record.slug, 'hard-work-abc123');
  assert.equal(out.record.accessToken, 'tok-123');
  assert.match(out.record.note, /Private record/);
  assert.equal(out.full.usage.total_tokens, 900);
  assert.equal('accessToken' in out.full, false, 'token appears once, in record');
});

test('analyze: accepts url alone and rejects an empty call', async () => {
  const app = makeStubApp();
  const ok = await call(app, 'dogmaticon_analyze', { url: 'https://example.com/post' });
  assert.equal(ok.isError, false);
  assert.equal(app.calls[0].body.url, 'https://example.com/post');
  const empty = await call(app, 'dogmaticon_analyze', {});
  assert.equal(empty.isError, true);
});

test('transform: compact result keeps the parody disclaimer; preset IDs expand', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_transform', { text: 'Move fast and break things, always.', targetFramework: 'marxist' });
  assert.equal(res.isError, false);
  assert.match(app.calls[0].body.targetFramework, /Marxist-Leninist/);
  assert.equal(app.calls[0].body.persist, false);
  const out = res.structuredContent;
  assert.deepEqual(Object.keys(out).sort(), ['disclaimer', 'quota', 'record', 'swappedTake', 'targetFramework', 'verdict']);
  assert.match(out.disclaimer, /NOT A REAL QUOTE/);
  assert.equal(out.record, null);
  assert.equal(resolveTargetFramework('Kantian Deontology'), 'Kantian Deontology');
  assert.equal(resolveTargetFramework('stoicism'), WORLDVIEWS.find((w) => w.id === 'stoicism').name);
});

test('crucible: validates lens IDs and returns compact lens runs', async () => {
  const app = makeStubApp();
  const bad = await call(app, 'dogmaticon_crucible', { dilemma: 'Lay off one to save four?', lensIds: ['stoicism', 'kantianism'] });
  assert.equal(bad.isError, true);
  assert.match(bad.content[0].text, /kantianism/);
  const single = await call(app, 'dogmaticon_crucible', { dilemma: 'Lay off one to save four?', lensIds: ['stoicism'] });
  assert.equal(single.isError, true);
  assert.equal(app.calls.length, 0);

  const res = await call(app, 'dogmaticon_crucible', { dilemma: 'Lay off one to save four through winter?' });
  assert.equal(res.isError, false);
  assert.equal(app.calls[0].body.persist, false);
  assert.equal(res.structuredContent.lenses.length, 2);
  assert.equal(res.structuredContent.lenses[0].lens, 'Stoicism');
});

test('persona_chat: loose names resolve, unknown names list suggestions', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_persona_chat', { personaId: 'carl marx', message: 'Is a side hustle freedom?' });
  assert.equal(res.isError, false);
  assert.equal(app.calls[0].body.personaId, 'karl-marx');
  assert.equal(res.structuredContent.matchedFrom, 'carl marx');
  assert.equal(res.structuredContent.quota.remaining, 4);
  assert.match(res.content[0].text, /^Karl Marx: .*4 free persona turns left/);

  const unknown = await call(app, 'dogmaticon_persona_chat', { personaId: 'zzzz qqqq', message: 'hi' });
  assert.equal(unknown.isError, true);
  assert.match(unknown.content[0].text, /Valid IDs: .*karl-marx/);
});

test('hosted tools explain an exhausted daily quota clearly', async () => {
  const app = makeStubApp({
    '/api/chat': () => [401, {
      error: 'You’ve used your 3 free runs.',
      code: 'LOGIN_REQUIRED',
      quota: { mode: 'anonymous', limit: 3, used: 3, remaining: 0 },
    }],
  });
  const res = await call(app, 'dogmaticon_analyze', { text: 'Anything at all here.' });
  assert.equal(res.isError, true);
  const text = res.content[0].text;
  assert.match(text, /Daily limit reached .*3 of 3 used/);
  assert.match(text, /midnight UTC/);
  assert.match(text, /X-Dogmaticon-Api-Key/);
});

test('verify_and_score: reports aliased and dropped value keys and unverified quotes', async () => {
  const app = makeStubApp();
  const res = await call(app, 'dogmaticon_verify_and_score', {
    sourceText: 'Hard work always pays off, so anyone who is poor just didn\'t try hard enough.',
    draftIr: {
      title: 't',
      axioms: [
        { id: 'a1', claim: 'Work pays.', provenance: 'explicit_in_text', quote: 'Hard work always pays off' },
        { id: 'a2', claim: 'Fake.', provenance: 'explicit_in_text', quote: 'this is not in the text' },
      ],
      values: [
        { key: 'agency', polarity: 'promote', weight: 0.9 },
        { key: 'vibes', polarity: 'promote', weight: 0.5 },
      ],
      operators: [{ op: 'TELEPORT', target: 'x', effect: 'y' }],
    },
  });
  assert.equal(res.isError, false);
  const notes = res.structuredContent.notes.join('\n');
  assert.match(notes, /"agency" was read as its canonical key "discipline"/);
  assert.match(notes, /"vibes" is not a canonical key/);
  assert.match(notes, /TELEPORT/);
  assert.match(notes, /Axiom a2's quote was not found verbatim/);
  assert.doesNotMatch(notes, /Axiom a1/);
});

test('persona matching: Marx kernel, aliases, typos, and no false matches', () => {
  assert.equal(resolvePersonaKernel('carl marx')?.id, 'karl-marx');
  assert.equal(resolvePersonaKernel('Karl Marx')?.id, 'karl-marx');
  assert.equal(resolvePersonaKernel('nietzche')?.id, 'friedrich-nietzsche');
  assert.equal(resolvePersonaKernel('lao tzu')?.id, 'laozi');
  assert.equal(resolvePersonaKernel('socretes')?.id, 'socrates');
  assert.equal(resolvePersonaKernel('marxism')?.id, 'marxism', 'worldview IDs still synthesize a persona');
  assert.equal(resolvePersonaKernel(''), null, 'empty input must not fall through to the first kernel');
  assert.equal(resolvePersonaKernel('karl popper'), null);
  assert.equal(resolvePersonaKernel('zzzz'), null);
  assert.equal(suggestPersonaIds('karl popper')[0], 'karl-marx');
});
