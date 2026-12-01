import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDVIEWS } from '../shared/worldviews.js';
import { normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';

function cosine(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const k of keys) {
    const va = Number(a[k] || 0);
    const vb = Number(b[k] || 0);
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

test('all 15 worldview vectors remain orthogonal (max pairwise cosine < 0.80)', () => {
  let maxCos = -1;
  let worstPair = '';
  for (let i = 0; i < WORLDVIEWS.length; i += 1) {
    for (let j = i + 1; j < WORLDVIEWS.length; j += 1) {
      const c = cosine(WORLDVIEWS[i].values, WORLDVIEWS[j].values);
      if (c > maxCos) {
        maxCos = c;
        worstPair = `${WORLDVIEWS[i].id} <-> ${WORLDVIEWS[j].id}`;
      }
    }
  }
  assert.ok(maxCos < 0.8, `Collinear worldview pair detected: ${worstPair} (cos=${maxCos.toFixed(3)})`);
});

test('Augustinian privation regression: ranks Classical Realism / Analytic Rationalism above Protestant Work Ethic and separates 3-tier provenance', () => {
  const sourceText =
    'The devil cannot be the explanation for evil= distorted freedom because the devil\'s own rebellion would itself require distorted freedom. If he knowingly rebelled against an unbeatable God, he must have elevated some limited good—autonomy, supremacy, self-love above reality and justified that preference. But that is precisely the process of privation and rationalization that already explains human evil. Satan therefore adds an unneeded, redundant participant to explaining evil.';

  const ir = normalizeBeliefIr(
    {
      title: 'The Explanatory Redundancy of Satan',
      axioms: [
        {
          id: 'a1',
          claim: 'The devil\'s own rebellion presupposes distorted freedom.',
          provenance: 'explicit_in_text',
          quote: 'the devil\'s own rebellion would itself require distorted freedom',
        },
        {
          id: 'a2',
          claim: 'Evil consists of elevating a limited good above reality and rationalizing it.',
          provenance: 'explicit_in_text',
          quote: 'elevated a limited good above reality (paraphrased)',
        },
        {
          id: 'a3',
          claim: 'An explanatory agent cannot be the ultimate source of a mechanism its own behavior presupposes.',
          provenance: 'reconstructed_assumption',
          quote: null,
        },
      ],
      values: [
        { key: 'truth', polarity: 'promote', weight: 0.9 },
        { key: 'virtue', polarity: 'promote', weight: 0.75 },
        { key: 'agency', polarity: 'promote', weight: 0.7 },
        { key: 'ambition', polarity: 'subordinate', weight: 0.65 },
        { key: 'autonomy', polarity: 'subordinate', weight: 0.45 },
      ],
      operators: [
        { op: 'DEPENDENCY_TRACE', target: 'Satan as explanation', effect: 'traces rebellion back to prior distorted freedom' },
        { op: 'RECURSE', target: 'explanatory agent', effect: 'applies privation mechanism to the proposed explainer itself' },
        { op: 'ABSTRACT', target: 'privation & rationalization', effect: 'generalizes human and angelic evil to one mechanism' },
      ],
      constraints: ['reject(redundant_explanatory_entities)'],
    },
    sourceText,
  );

  // 3-tier provenance check: Verbatim vs Explicit (paraphrase) vs Inferred (unstated)
  assert.equal(ir.axioms[0].evidenceTier, 'verbatim');
  assert.equal(ir.axioms[1].evidenceTier, 'explicit');
  assert.equal(ir.axioms[2].evidenceTier, 'inferred');

  const mix = scoreWorldviewMix(ir);
  assert.ok(mix.matches.length >= 2);
  const topIds = mix.matches.slice(0, 2).map((m) => m.id);
  assert.ok(
    topIds.includes('classical-realism') || topIds.includes('analytic-rationalism'),
    `Expected Classical Realism or Analytic Rationalism in top 2, got ${topIds.join(', ')}`,
  );
  assert.notEqual(mix.matches[0].id, 'protestant-work-ethic');
});

test('scoreWorldviewMix surfaces honest weak-match diagnostic when best raw fit < strongFitThreshold', () => {
  const ir = normalizeBeliefIr(
    {
      title: 'Ambiguous Fragment',
      values: [{ key: 'beauty', polarity: 'promote', weight: 0.5 }],
      operators: [],
    },
    '',
  );
  const mix = scoreWorldviewMix(ir);
  if (mix.matches.length > 0) {
    assert.equal(mix.isWeakMatch, true);
    assert.match(mix.diagnosticNote || '', /No strong worldview match in reference library/i);
  }
});
