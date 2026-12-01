#!/usr/bin/env node
/**
 * Empirical Calibration & Evaluation Harness for Dogmaticon (Jev `jev-1.14.0` + `worldviews.js`).
 *
 * Usage:
 *   node web/tests/eval-worldviews.mjs             # uses cached Jev probabilities if present ($0)
 *   node web/tests/eval-worldviews.mjs --refresh   # re-captures from POST https://api.typesafe.ai/v1/systemone
 *
 * Reports:
 *  1. Pairwise worldview cosine matrix (flags pairs > 0.80 as collinear)
 *  2. Empirical centroids from calibration split vs current worldviews.js
 *  3. Held-out Top-1 & Top-2 retrieval accuracy (never tuned on held-out!)
 *  4. Negative-control False Positive Rate (target: 0%)
 *  5. Counterfactual EULA -> Communist Manifesto flip check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_VALUES, WORLDVIEWS } from '../shared/worldviews.js';
import { OPERATOR_TAXONOMY } from '../shared/schema.js';
import { normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';
import { buildBeliefSignalQuestions, callSystemOne, JEV_THRESHOLDS } from '../worker/jev.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORPUS_PATH = path.join(__dirname, 'fixtures/worldview-corpus.json');
const CACHE_PATH = path.join(__dirname, 'fixtures/jev-1.14.0-cache.jsonl');
const DEV_VARS_PATH = path.join(__dirname, '../.dev.vars');
const PINNED_MODEL = 'jev-1.14.0';

function loadApiKey() {
  if (process.env.JEV_API_KEY) return process.env.JEV_API_KEY.trim();
  if (process.env.TYPESAFE_API_KEY) return process.env.TYPESAFE_API_KEY.trim();
  if (fs.existsSync(DEV_VARS_PATH)) {
    const raw = fs.readFileSync(DEV_VARS_PATH, 'utf8');
    const m = raw.match(/^(?:JEV_API_KEY|TYPESAFE_API_KEY)=(.+)$/m);
    if (m) return m[1].trim();
  }
  return '';
}

function loadCache() {
  const map = new Map();
  if (!fs.existsSync(CACHE_PATH)) return map;
  const lines = fs.readFileSync(CACHE_PATH, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    const row = JSON.parse(line);
    map.set(row.id, row);
  }
  return map;
}

function saveCache(map) {
  const lines = [...map.values()].map((r) => JSON.stringify(r));
  fs.writeFileSync(CACHE_PATH, `${lines.join('\n')}\n`);
}

function answersToIr(item, answers) {
  const values = [];
  for (const v of CANONICAL_VALUES) {
    const ans = answers?.[`val_${v.key}`];
    if (!ans || ans.type !== 'choice') continue;
    const pPromote = Number(ans.probabilities?.promote || 0);
    const pSub = Number(ans.probabilities?.subordinate || 0);
    const margin = pPromote - pSub;
    if (ans.choice === 'promote' && pPromote >= JEV_THRESHOLDS.valuePolarityProb) {
      values.push({ key: v.key, polarity: 'promote', weight: Number(Math.min(1, Math.max(0.2, margin)).toFixed(2)) });
    } else if (ans.choice === 'subordinate' && pSub >= JEV_THRESHOLDS.valuePolarityProb) {
      values.push({ key: v.key, polarity: 'subordinate', weight: Number(Math.min(1, Math.max(0.2, -margin)).toFixed(2)) });
    }
  }
  values.sort((a, b) => b.weight - a.weight);

  const operators = [];
  for (const op of OPERATOR_TAXONOMY) {
    const ans = answers?.[`op_${op.id}`];
    if (!ans || ans.type !== 'noul') continue;
    const prob = Number(ans.noul || 0);
    if (prob >= JEV_THRESHOLDS.operatorNoul) {
      operators.push({ op: op.id, target: 'core premise', effect: op.effect, probability: prob });
    }
  }
  operators.sort((a, b) => b.probability - a.probability);

  return normalizeBeliefIr(
    { title: item.source, values: values.slice(0, 6), operators: operators.slice(0, 4) },
    item.text,
  );
}

function pairwiseCosine(aVals, bVals) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const v of CANONICAL_VALUES) {
    const a = Number(aVals[v.key] || 0);
    const b = Number(bVals[v.key] || 0);
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function main() {
  const refresh = process.argv.includes('--refresh');
  const showCentroids = process.argv.includes('--centroids');
  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const cache = refresh ? new Map() : loadCache();
  const questions = buildBeliefSignalQuestions();
  const apiKey = loadApiKey();

  let fetched = 0;
  let totalInputTokens = 0;

  for (const item of corpus) {
    if (cache.has(item.id)) continue;
    if (!apiKey) {
      throw new Error(`Missing JEV_API_KEY to capture uncached item ${item.id}`);
    }
    const resp = await callSystemOne({
      state: item.text,
      questions,
      env: { JEV_API_KEY: apiKey, JEV_MODEL: PINNED_MODEL },
    });
    cache.set(item.id, {
      id: item.id,
      worldview: item.worldview,
      split: item.split,
      model: resp.model,
      usage: resp.usage,
      answers: resp.answers,
    });
    fetched += 1;
    totalInputTokens += Number(resp.usage?.input_tokens || 0);
  }
  if (fetched > 0) {
    saveCache(cache);
    const estDollars = (totalInputTokens / 1_000_000) * 0.042;
    console.log(`Captured ${fetched} items from ${PINNED_MODEL} (${totalInputTokens} input tokens, ~$${estDollars.toFixed(5)})`);
  }

  // 1. Pairwise worldview cosine matrix
  const collinear = [];
  let maxCos = -1;
  let maxPair = '';
  for (let i = 0; i < WORLDVIEWS.length; i += 1) {
    for (let j = i + 1; j < WORLDVIEWS.length; j += 1) {
      const c = pairwiseCosine(WORLDVIEWS[i].values, WORLDVIEWS[j].values);
      if (c > maxCos) {
        maxCos = c;
        maxPair = `${WORLDVIEWS[i].id} <-> ${WORLDVIEWS[j].id}`;
      }
      if (c > 0.8) {
        collinear.push({ a: WORLDVIEWS[i].id, b: WORLDVIEWS[j].id, cos: c });
      }
    }
  }
  console.log(`\n=== 1. Worldview Separability (${WORLDVIEWS.length} worldviews) ===`);
  console.log(`Max pairwise cosine: ${maxCos.toFixed(3)} (${maxPair})`);
  if (collinear.length) {
    console.log('Collinear pairs (> 0.80):', collinear.map((p) => `${p.a} <-> ${p.b} (${p.cos.toFixed(3)})`).join(', '));
  } else {
    console.log('Collinear pairs (> 0.80): NONE (PASS)');
  }

  // 2. Empirical centroids on calibration split
  if (showCentroids) {
    console.log('\n=== 2. Empirical Calibration Centroids (p(promote) - p(subordinate)) ===');
    const byWv = new Map();
    for (const item of corpus.filter((c) => c.split === 'calibration')) {
      const list = byWv.get(item.worldview) || [];
      list.push(cache.get(item.id).answers);
      byWv.set(item.worldview, list);
    }
    for (const [wvId, ansList] of byWv.entries()) {
      const means = {};
      for (const v of CANONICAL_VALUES) {
        const avg = ansList.reduce((acc, ans) => {
          const a = ans[`val_${v.key}`];
          return acc + (Number(a?.probabilities?.promote || 0) - Number(a?.probabilities?.subordinate || 0));
        }, 0) / ansList.length;
        if (Math.abs(avg) >= 0.25) means[v.key] = Number(avg.toFixed(2));
      }
      const sorted = Object.entries(means).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      console.log(`  ${wvId}: ${sorted.map(([k, val]) => `${val > 0 ? '+' : ''}${val} ${k}`).join(', ')}`);
    }
  }

  // 3. Evaluate calibration & held-out accuracy
  const evalSplit = (splitName) => {
    const items = corpus.filter((c) => c.split === splitName);
    let top1 = 0;
    let top2 = 0;
    const misses = [];
    for (const item of items) {
      const ir = answersToIr(item, cache.get(item.id).answers);
      const mix = scoreWorldviewMix(ir);
      const ids = mix.matches.map((m) => m.id);
      if (ids[0] === item.worldview) top1 += 1;
      if (ids.slice(0, 2).includes(item.worldview)) top2 += 1;
      else {
        misses.push({
          id: item.id,
          expected: item.worldview,
          got: mix.matches.map((m) => `${m.id}(${m.percent}%, raw=${m.rawScore})`).join(', ') || '(abstained)',
        });
      }
    }
    return { total: items.length, top1, top2, misses };
  };

  const cal = evalSplit('calibration');
  const held = evalSplit('held_out');
  console.log(`\n=== 3. Retrieval Accuracy ===`);
  console.log(`Calibration: Top-1 ${cal.top1}/${cal.total} (${Math.round((cal.top1 / cal.total) * 100)}%) | Top-2 ${cal.top2}/${cal.total} (${Math.round((cal.top2 / cal.total) * 100)}%)`);
  console.log(`Held-Out:    Top-1 ${held.top1}/${held.total} (${Math.round((held.top1 / held.total) * 100)}%) | Top-2 ${held.top2}/${held.total} (${Math.round((held.top2 / held.total) * 100)}%)`);
  if (held.misses.length) {
    console.log('Held-out misses (not in Top-2):');
    for (const m of held.misses) console.log(`  - ${m.id} (expected ${m.expected}): got ${m.got}`);
  }

  // 4. Negative controls (abstention)
  const negs = corpus.filter((c) => c.split === 'negative_control');
  let fp = 0;
  for (const item of negs) {
    const ir = answersToIr(item, cache.get(item.id).answers);
    const mix = scoreWorldviewMix(ir);
    if (mix.matches.length > 0) fp += 1;
  }
  console.log(`\n=== 4. Negative-Control Abstention ===`);
  console.log(`False Positives: ${fp}/${negs.length} (${Math.round((fp / negs.length) * 100)}%)`);

  // 5. Counterfactual EULA -> Communist Manifesto flip check
  const eulaIr = answersToIr(corpus.find((c) => c.id === 'legal_cal_1'), cache.get('legal_cal_1').answers);
  const marxIr = answersToIr(corpus.find((c) => c.id === 'marx_hold_1'), cache.get('marx_hold_1').answers);
  const eulaMix = scoreWorldviewMix(eulaIr);
  const marxMix = scoreWorldviewMix(marxIr);
  console.log(`\n=== 5. Counterfactual Flip (EULA -> Communist Manifesto) ===`);
  console.log(`EULA:        ${eulaMix.matches.map((m) => `${m.percent}% ${m.name} (raw=${m.rawScore})`).join(' · ') || '(abstained)'}`);
  console.log(`Transformed: ${marxMix.matches.map((m) => `${m.percent}% ${m.name} (raw=${m.rawScore})`).join(' · ') || '(abstained)'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
