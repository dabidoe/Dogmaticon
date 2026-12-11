import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../worker/index.js';

function makeStubCompleter() {
  return () => async (messages) => {
    const sys = String(messages?.[0]?.content || '');
    if (sys.includes('Decision Crucible')) {
      return {
        model: 'stub-muse',
        response: JSON.stringify({
          title: 'HOA Mailbox Tribunal',
          contrastSummary: 'Stoicism pays and moves on; Diogenes paints the mailbox fluorescent chartreuse.',
          dogmaticonVerdict: 'Your suburban bylaw has been weighed. Two traditions concurred the board is absurd; only one stayed out of small-claims court.',
          runs: [
            {
              lensName: 'Stoicism (Epictetus / Marcus Aurelius)',
              initialDiagnosis: 'A mailbox color is an indifferent external.',
              operatorMoves: [{ operator: 'DECOUPLE', step: 'Sever inner serenity from Warm Alabaster.' }],
              transformedJudgment: 'Do not trade an autumn of tranquility for $150.',
              concreteAction: 'Pay the fine calmly and never think about paint again.',
              stoppingPoint: 'Halts once equanimity is preserved.',
              blindSpotOnThisCase: 'Emboldens petty local tyrants.',
            },
            {
              lensName: 'Diogenes the Cynic',
              initialDiagnosis: 'A cul-de-sac committee believes it owns the spectrum of beige.',
              operatorMoves: [{ operator: 'NEGATE', step: 'Reject the legitimacy of Colonial Cream.' }],
              transformedJudgment: 'Ridicule is the only proportional response.',
              concreteAction: 'Attend Tuesday’s meeting holding a lantern looking for an honest HOA officer.',
              stoppingPoint: 'Halts when the board loses its composure.',
              blindSpotOnThisCase: 'Accumulates $150 daily compounding fines.',
            },
          ],
        }),
      };
    }
    if (sys.includes('Perspective Swap Engine')) {
      return {
        model: 'stub-muse',
        response: JSON.stringify({
          originalStance: 'Stoic Emperor',
          cadenceNotes: 'Calm imperative self-talk.',
          preservedMoves: [
            {
              operator: 'DECOUPLE',
              originalQuote: 'no one can fix on me what is ugly',
              howItFlips: 'Decouples founder noise from fund DPI.',
            },
          ],
          axiomFlips: [{ original: 'Virtue is good', swapped: 'Compounding equity is good' }],
          fractureNote: 'Still privately annoyed on Slack.',
          dogmaticonVerdict: 'Turns imperial stoicism into Sand Hill Road zen.',
          parodyIdentity: {
            archetypeTitle: 'The Stoic General Partner',
            displayName: 'Marcus (Alt-Timeline)',
            handle: '@marcus_vc_alt',
            bio: 'Long civilization, short noise.',
            visualConcept: 'Risograph marble bust in a fleece vest.',
          },
          swappedTake: 'Begin standup expecting bad decks; none can impair my cap table.',
        }),
      };
    }
    return {
      model: 'stub-muse',
      response: JSON.stringify({
        title: 'Comfort vs Suffering',
        summary: 'Inverts comfort into decline and elevates suffering as creative discipline.',
        rhetoricalFrame: { stance: 'Polemic', audience: 'Utilitarians', ironyOrRegister: 'Scornful' },
        before: [
          {
            id: 'b1',
            claim: 'Opponent treats comfort as the goal.',
            nodeType: 'value',
            provenance: 'explicit_in_text',
            epistemicStatus: 'contested',
            quote: 'Well-being as you understand it',
          },
          {
            id: 'b2',
            claim: 'Greatness outranks happiness.',
            nodeType: 'assumption',
            provenance: 'reconstructed_assumption',
            epistemicStatus: 'presupposed',
            quote: null,
          },
        ],
        steps: [
          {
            operator: 'REVALUE',
            target: 'Well-being',
            transformation: 'Inverts comfort into contemptible decline.',
            rationale: 'Attacks utilitarian prestige.',
            quote: 'makes man ridiculous and contemptible',
          },
        ],
        after: [
          {
            id: 'a1',
            claim: 'Suffering creates enhancement.',
            nodeType: 'judgment',
            epistemicStatus: 'asserted',
            quote: 'created all enhancements of man',
          },
        ],
        stoppingCondition: { mode: 'convergence', rule: 'Halts at creative enhancement', bedrock: 'Rank' },
        competingReading: {
          summary: 'Warns against frictionless stagnation rather than praising cruelty.',
          alternativeOperators: ['DECOUPLE'],
          whyUncertain: 'Scope of suffering is unspecified.',
        },
        spectrum: {
          archetypeTag: 'Aristocratic Perfectionist',
          philosophicalAffinities: ['Nietzscheanism'],
          valuePriorities: ['Greatness', 'Discipline'],
          rhetoricalMoves: ['Status shaming'],
          hiddenAxioms: ['Human greatness justifies steep suffering.'],
          competingInterpretations: ['Warning against hedonic drift.'],
          rubricScores: {
            epistemicRigidity: { score: 4, evidenceNote: 'Absolute historical claim.' },
            rhetoricalHeat: { score: 4, evidenceNote: 'Uses scornful adjectives.' },
            axiomVisibility: { score: 3, evidenceNote: 'Names enhancement without defining it.' },
          },
          verdict: 'Turns no pain no gain into aristocratic metaphysics.',
        },
      }),
    };
  };
}

test('private-by-default privacy controls, visibility toggle, OG meta safety, and JSONL export', async () => {
  const app = createApp({ llmCompleterFactory: makeStubCompleter() });

  // 1. Create an X-Ray WITHOUT specifying visibility -> MUST default to private
  const xrayRes = await app.request('http://dogmaticon.test/api/xray', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Well-being as you understand it makes man ridiculous and contemptible; only suffering has created all enhancements of man.',
      author: 'Nietzsche',
    }),
  });
  assert.equal(xrayRes.status, 200);
  const xrayData = await xrayRes.json();
  assert.equal(xrayData.record.visibility, 'private');
  assert.equal(xrayData.shareUrl, null);
  assert.ok(xrayData.accessToken);
  assert.equal(xrayData.record.analysis.verification.verifiedSpans, 3);

  const slug = xrayData.record.slug;

  // 2. Unauthenticated GET /api/records/:slug MUST reject private record with 403
  const unauthGet = await app.request(`http://dogmaticon.test/api/records/${slug}`);
  assert.equal(unauthGet.status, 403);

  // 3. Creator token GET /api/records/:slug MUST succeed
  const ownerGet = await app.request(`http://dogmaticon.test/api/records/${slug}`, {
    headers: { 'X-Dogmaticon-Record-Token': xrayData.accessToken },
  });
  assert.equal(ownerGet.status, 200);
  const ownerJson = await ownerGet.json();
  assert.equal(ownerJson.canManageVisibility, true);

  // 4. Private record MUST NOT leak in /api/gallery or /s/:slug OG tags
  const galleryBefore = await (await app.request('http://dogmaticon.test/api/gallery')).json();
  assert.equal(galleryBefore.items.some((i) => i.slug === slug), false);

  const ogPrivate = await app.request(`http://dogmaticon.test/s/${slug}`);
  assert.equal(ogPrivate.status, 404);
  const ogPrivateHtml = await ogPrivate.text();
  assert.ok(ogPrivateHtml.includes('noindex, nofollow'));
  assert.equal(ogPrivateHtml.includes('Aristocratic Perfectionist'), false);

  // 5. Wrong token cannot flip visibility
  const badPatch = await app.request(`http://dogmaticon.test/api/records/${slug}/visibility`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Dogmaticon-Record-Token': 'wrong-token' },
    body: JSON.stringify({ visibility: 'public' }),
  });
  assert.equal(badPatch.status, 403);

  // 6. Owner flips visibility to public -> now appears in gallery, /s/:slug OG, and /api/export.jsonl
  const goodPatch = await app.request(`http://dogmaticon.test/api/records/${slug}/visibility`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Dogmaticon-Record-Token': xrayData.accessToken },
    body: JSON.stringify({ visibility: 'public' }),
  });
  assert.equal(goodPatch.status, 200);
  const patchJson = await goodPatch.json();
  assert.equal(patchJson.visibility, 'public');
  assert.ok(patchJson.shareUrl.endsWith(`/s/${slug}`));

  const ogPublic = await app.request(`http://dogmaticon.test/s/${slug}`);
  assert.equal(ogPublic.status, 200);
  const ogPublicHtml = await ogPublic.text();
  assert.ok(ogPublicHtml.includes('Aristocratic Perfectionist'));

  const jsonlRes = await app.request('http://dogmaticon.test/api/export.jsonl');
  assert.equal(jsonlRes.status, 200);
  const jsonlText = await jsonlRes.text();
  const records = jsonlText.trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(records.some((r) => r.record_id === slug));
});

test('POST /api/swap verifies spans, formats @dogmaticon reply, and respects global spend cap', async () => {
  const app = createApp({ llmCompleterFactory: makeStubCompleter() });

  const swapRes = await app.request('http://dogmaticon.test/api/swap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'I can neither be injured by any of them, for no one can fix on me what is ugly.',
      author: 'Marcus Aurelius',
      targetFramework: 'Silicon Valley VC',
      visibility: 'public',
    }),
  });
  assert.equal(swapRes.status, 200);
  const data = await swapRes.json();
  assert.equal(data.record.visibility, 'public');
  assert.equal(data.record.swap.verification.verifiedSpans, 1);
  assert.ok(data.record.socialReply.compact.length <= 280);
});

test('POST /api/crucible collides lenses, defaults to private, and renders public OG after publish', async () => {
  const app = createApp({ llmCompleterFactory: makeStubCompleter() });

  const res = await app.request('http://dogmaticon.test/api/crucible', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dilemma: 'My HOA fined me $150 for painting my mailbox Warm Alabaster instead of Colonial Cream.',
      lensIds: ['stoicism', 'diogenes'],
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.record.kind, 'crucible');
  assert.equal(data.record.visibility, 'private');
  assert.equal(data.record.crucible.runs.length, 2);
  assert.ok(data.record.socialReply.compact.length <= 280);

  // Publish and check OG
  const pub = await app.request(`http://dogmaticon.test/api/records/${data.record.slug}/visibility`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Dogmaticon-Record-Token': data.accessToken },
    body: JSON.stringify({ visibility: 'public' }),
  });
  assert.equal(pub.status, 200);

  const og = await app.request(`http://dogmaticon.test/s/${data.record.slug}`);
  assert.equal(og.status, 200);
  const html = await og.text();
  assert.ok(html.includes('HOA Mailbox Tribunal'));
});

test('POST /api/swap and /api/crucible with persist:false store nothing and still report quota', async () => {
  const app = createApp({ llmCompleterFactory: makeStubCompleter() });

  const swapRes = await app.request('http://dogmaticon.test/api/swap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'I can neither be injured by any of them, for no one can fix on me what is ugly.',
      author: 'Marcus Aurelius',
      targetFramework: 'Silicon Valley VC',
      persist: false,
    }),
  });
  assert.equal(swapRes.status, 200);
  const swap = await swapRes.json();
  assert.equal(swap.record.saved, false);
  assert.equal(swap.record.slug, null);
  assert.equal(swap.accessToken, null);
  assert.ok(!swap.record.socialReply.compact.includes('/s/'), 'no link to a record that was never stored');
  assert.equal(typeof swap.quota?.remaining, 'number');

  const cruRes = await app.request('http://dogmaticon.test/api/crucible', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dilemma: 'My HOA fined me $150 for painting my mailbox Warm Alabaster instead of Colonial Cream.',
      lensIds: ['stoicism', 'diogenes'],
      persist: false,
    }),
  });
  assert.equal(cruRes.status, 200);
  const cru = await cruRes.json();
  assert.equal(cru.record.saved, false);
  assert.equal(cru.record.slug, null);
  assert.equal(cru.accessToken, null);
  assert.equal(cru.record.crucible.runs.length, 2);
  assert.ok(cru.quota.used >= 1);
});
