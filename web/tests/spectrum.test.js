import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAndVerifyAnalysis } from '../shared/schema.js';
import {
  SPECTRUM_RUBRIC,
  buildSpectrumFromAnalysis,
  formatDogmaticonReply,
  normalizeRubricDimension,
} from '../shared/spectrum.js';

test('normalizeRubricDimension accepts only integer 1-5 and rejects arbitrary percentages', () => {
  const valid = normalizeRubricDimension('epistemicRigidity', { score: 4, evidenceNote: 'Strong absolute claim.' });
  assert.equal(valid.score, 4);
  assert.equal(valid.levelLabel, 'Hard-Edged');

  // Arbitrary LLM percentage (e.g. 78 or 0.78) must be rejected -> null
  assert.equal(normalizeRubricDimension('epistemicRigidity', { score: 78 }).score, null);
  assert.equal(normalizeRubricDimension('epistemicRigidity', { score: 0.78 }).score, null);
  assert.equal(normalizeRubricDimension('rhetoricalHeat', { score: 3.5 }).score, null);
  assert.equal(normalizeRubricDimension('axiomVisibility', { score: '85%' }).score, null);
  assert.equal(normalizeRubricDimension('axiomVisibility', { score: null }).score, null);
});

test('buildSpectrumFromAnalysis computes exact deterministic ratios and separates verified vs inferred', () => {
  const src = 'An army marches on its stomach. Order without decisive energy is simply slow defeat.';
  const analysis = normalizeAndVerifyAnalysis(
    {
      title: 'Logistics & Energy',
      before: [
        { claim: 'Material logistics sustain command', provenance: 'explicit_in_text', quote: 'An army marches on its stomach' },
        { claim: 'Speed outranks parliamentary consensus', provenance: 'reconstructed_assumption', quote: null },
      ],
      steps: [
        { operator: 'DEPENDENCY_TRACE', target: 'Army', transformation: 'Traces to stomach', quote: 'marches on its stomach' },
        { operator: 'DECOUPLE', target: 'Order vs energy', transformation: 'Decouples stability from inertia', quote: 'Order without decisive energy' },
      ],
      after: [{ claim: 'Decisive action is required', quote: 'simply slow defeat' }],
      stoppingCondition: { mode: 'convergence', rule: 'Operational victory' },
    },
    src,
  );

  const spectrum = buildSpectrumFromAnalysis(analysis, {
    archetypeTag: 'Logistical Realist',
    philosophicalAffinities: ['Bonapartism', 'Realpolitik'],
    valuePriorities: ['Decisive Execution', 'Material Logistics'],
    hiddenAxioms: ['Committee deliberation is inherently fatal under pressure.'],
    rubricScores: {
      epistemicRigidity: { score: 4, evidenceNote: 'Frames order without energy as guaranteed defeat.' },
      rhetoricalHeat: { score: 3, evidenceNote: 'Clipped, aphoristic command tone.' },
      axiomVisibility: { score: 2, evidenceNote: 'Leaves political legitimacy unstated.' },
    },
    verdict: 'Turns military logistics into an ontology where every committee looks like treason.',
  });

  assert.equal(spectrum.rubricVersion, SPECTRUM_RUBRIC.version);
  assert.equal(spectrum.deterministicMetrics.evidenceGrounding.verified, 4);
  assert.equal(spectrum.deterministicMetrics.evidenceGrounding.total, 4);
  assert.equal(spectrum.deterministicMetrics.evidenceGrounding.ratio, 1);
  assert.equal(spectrum.deterministicMetrics.premiseExplicitness.explicit, 1);
  assert.equal(spectrum.deterministicMetrics.premiseExplicitness.total, 2);
  assert.equal(spectrum.deterministicMetrics.premiseExplicitness.ratio, 0.5);
  assert.equal(spectrum.verifiedTextualSignals.explicitPremises.length, 1);
  assert.equal(spectrum.inferredInterpretations.hiddenAxioms.length, 1);

  const reply = formatDogmaticonReply({
    kind: 'xray',
    spectrum,
    slug: 'napoleon-logistics',
    baseUrl: 'https://dogmaticon.app',
  });
  assert.equal(reply.handle, '@dogmaticon');
  assert.ok(reply.compact.length <= 280, `Compact reply exceeded 280 chars: ${reply.compact.length}`);
  assert.ok(reply.compact.includes('https://dogmaticon.app/s/napoleon-logistics'));
  assert.ok(reply.detailed.includes('Rubric (1–5): Rigidity 4/5 · Heat 3/5 · Axiom Visibility 2/5'));
});
