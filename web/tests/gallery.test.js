import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_GALLERY } from '../shared/gallery.js';

test('curated gallery includes nonpolitical, historical, philosophical, and balanced political items with 100% verified spans', () => {
  const categories = new Set(CURATED_GALLERY.map((g) => g.category));
  assert.ok(categories.has('nonpolitical'), 'Expected nonpolitical examples');
  assert.ok(categories.has('historical'), 'Expected historical examples');
  assert.ok(categories.has('philosophical'), 'Expected philosophical examples');
  assert.ok(categories.has('contemporary'), 'Expected contemporary examples');

  const kinds = new Set(CURATED_GALLERY.map((g) => g.kind));
  assert.ok(kinds.has('swap'), 'Expected curated swap examples');
  assert.ok(kinds.has('xray'), 'Expected curated xray examples');
  assert.ok(kinds.has('crucible'), 'Expected curated crucible examples');

  for (const item of CURATED_GALLERY) {
    assert.equal(item.visibility, 'public');
    assert.ok(item.socialReply.compact.length <= 280, `${item.slug} compact reply too long`);

    if (item.kind === 'swap') {
      assert.ok(item.swap.parodyDisclaimer.includes('SATIRICAL ALTERNATE TIMELINE'));
      assert.ok(item.swap.verification.totalSpans >= 2, `${item.slug} should have verified spans`);
      assert.equal(
        item.swap.verification.verifiedSpans,
        item.swap.verification.totalSpans,
        `${item.slug} had unverified curated quote spans`,
      );
    } else if (item.kind === 'xray') {
      assert.equal(
        item.analysis.verification.verifiedSpans,
        item.analysis.verification.totalSpans,
        `${item.slug} had unverified curated X-Ray quote spans`,
      );
      assert.ok(item.spectrum.rubricScores.epistemicRigidity.score >= 1);
      assert.ok(item.spectrum.rubricScores.rhetoricalHeat.score >= 1);
      assert.ok(item.spectrum.rubricScores.axiomVisibility.score >= 1);
    } else if (item.kind === 'crucible') {
      assert.ok(item.crucible.runs.length >= 2, `${item.slug} crucible needs >= 2 lenses`);
      assert.ok(item.crucible.dogmaticonVerdict.length > 10);
    }
  }
});
