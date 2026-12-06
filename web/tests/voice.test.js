import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';
import { formatStructuredAnalysisCard, selectDiagnosticPhrase } from '../shared/voice.js';

test('selectDiagnosticPhrase returns abstention phrase when worldview mix is empty', () => {
  const ir = normalizeBeliefIr({ title: 'Neutral text', values: [], operators: [] }, '');
  const mix = scoreWorldviewMix(ir);
  assert.equal(selectDiagnosticPhrase(ir, mix), 'Insufficient signal. Compilation abstained.');
});

test('formatStructuredAnalysisCard renders DOGMATICON / IR v1.0 card separating computed data from commentary', () => {
  const ir = normalizeBeliefIr(
    {
      title: 'High Agency',
      verdict: 'Calvinism with a standing desk.',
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
  const card = formatStructuredAnalysisCard(ir, mix, {
    shareUrl: 'https://dogmaticon.davebaereastridge.workers.dev/s/slow-tax',
  });

  assert.match(card, /^DOGMATICON \/ IR v1\.0/);
  assert.match(card, /WORLDVIEW AFFINITY/);
  assert.match(card, /VALUE COORDINATES/);
  assert.match(card, /\+0\.90 discipline/);
  assert.match(card, /−0\.80 tranquility/);
  assert.match(card, /OPERATORS\nDECOUPLE · REVALUE/);
  assert.match(card, /COMMENTARY\nCalvinism with a standing desk\./);
  assert.match(card, /Inspect IR · Substitute premise · Contest analysis/);
});
