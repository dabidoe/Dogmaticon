import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPERATOR_TAXONOMY,
  normalizeAndVerifyAnalysis,
  operatorJsDistance,
  toPhilomathLabRecord,
  verifyQuoteSpan,
} from '../shared/schema.js';

test('verifyQuoteSpan finds exact Unicode offsets and rejects hallucinated quotes', () => {
  const src = 'Well-being as you understand it—that is no goal, that seems to us an end!';
  const exact = verifyQuoteSpan(src, 'that is no goal');
  assert.equal(exact.verified, true);
  assert.equal(exact.exact, true);
  assert.equal([...src].slice(exact.start, exact.end).join(''), 'that is no goal');

  const loose = verifyQuoteSpan(src, 'understand it-that is no goal');
  assert.equal(loose.verified, true);

  const hallucinated = verifyQuoteSpan(src, 'comfort is the ultimate virtue of citizens');
  assert.equal(hallucinated.verified, false);
  assert.equal(hallucinated.start, null);
  assert.equal(hallucinated.end, null);
});

test('normalizeAndVerifyAnalysis downgrades unverified explicit claims to reconstructed_assumption', () => {
  const src = 'Order without decisive energy is simply slow defeat.';
  const result = normalizeAndVerifyAnalysis(
    {
      title: 'Decisive Energy',
      before: [
        { claim: 'Explicit claim', provenance: 'explicit_in_text', quote: 'Order without decisive energy' },
        { claim: 'Hallucinated quote claim', provenance: 'explicit_in_text', quote: 'This quote is fabricated' },
      ],
      steps: [
        { operator: 'DECOUPLE', target: 'Order vs energy', transformation: 'Splits them', quote: 'simply slow defeat' },
      ],
      after: [{ claim: 'Act fast', quote: 'slow defeat' }],
      stoppingCondition: { mode: 'convergence', rule: 'Decisive execution' },
    },
    src,
  );

  assert.equal(result.before[0].provenance, 'explicit_in_text');
  assert.equal(result.before[1].provenance, 'reconstructed_assumption');
  assert.equal(result.verification.totalSpans, 4);
  assert.equal(result.verification.verifiedSpans, 3);
  assert.equal(result.verification.unverifiedCount, 1);

  const exported = toPhilomathLabRecord({ slug: 'test-1', analysis: result });
  assert.equal(exported.export_origin, 'dogmaticon');
  assert.equal(exported.pre_graph.nodes[0].provenance, 'explicit_in_text');
  assert.equal(exported.pre_graph.nodes[1].provenance, 'annotator_reconstruction');
  assert.equal(exported.operator_sequence[0].evidence_spans.length, 1);
});

test('operator taxonomy has 12 operators and JS distance handles empty cleanly', () => {
  assert.equal(OPERATOR_TAXONOMY.length, 12);
  assert.equal(operatorJsDistance([], ['DOUBT']), null);
  assert.equal(operatorJsDistance(['DOUBT', 'REVALUE'], ['DOUBT', 'REVALUE']), 0);
  assert.ok(operatorJsDistance(['DOUBT'], ['REVALUE']) > 0.5);
});
