// Node 22+. Run with --cache for zero-cost Jev replay, or --live with configured credentials.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { normalizeBeliefIr, scoreWorldviewMix } from '../shared/beliefIr.js';
import { runDogmaticonChat } from '../worker/chat.js';
import { createJevClient, scorePassageSignals } from '../worker/jev.js';
import { createLlmCompleter } from '../worker/llm.js';
import { corpus, probes } from './fixtures/quotation-corpus.mjs';

const { values: args } = parseArgs({ options: {
  cache: { type: 'boolean' },
  live: { type: 'boolean' },
  output: { type: 'string' },
  id: { type: 'string', multiple: true },
} });
if (Boolean(args.cache) === Boolean(args.live) || (args.live && !args.output)) {
  throw new Error('Choose --cache or --live. Live runs require --output PATH for capture and resume.');
}

const bases = new Map(corpus.map((entry) => [entry.id, entry]));
const entries = [...corpus, ...probes].filter((entry) => !args.id || args.id.includes(entry.id));
if (!entries.length || args.id?.some((id) => !entries.some((entry) => entry.id === id))) {
  throw new Error('No cases matched, or an unknown --id was supplied.');
}

const cache = new Map(readFileSync(new URL('./fixtures/jev-1.14.0-cache.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((line) => {
    const row = JSON.parse(line);
    return [row.id, row];
  }));

function signalChecks(entry, ir, mix) {
  if (!entry.readings) return undefined;
  const ops = new Set(ir.operators.map(({ op }) => op));
  const values = new Set(ir.values.map(({ key, polarity }) => (polarity === 'promote' ? '+' : '-') + key));
  return {
    readings: entry.readings.map((reading) => ({
      missingOperators: reading.operators.filter((op) => !ops.has(op)),
      missingValues: reading.values.filter((value) => !values.has(value)),
    })),
    ...(entry.abstain ? { abstained: mix.matches.length === 0 } : {}),
    ...(entry.irony ? { ironyDetected: Boolean(mix.ironyFlag) } : {}),
  };
}

async function replay(entry) {
  const row = cache.get(entry.cacheId);
  if (!row) return { status: 'uncached' };
  const signals = await scorePassageSignals({
    text: entry.text,
    env: { JEV_API_KEY: 'offline-replay', JEV_MODEL: 'jev-1.14.0' },
    fetchImpl: async () => Response.json({ model: 'jev-1.14.0', answers: row.answers }),
  });
  const ir = normalizeBeliefIr(signals, entry.text);
  const mix = { ...scoreWorldviewMix(ir), ironyFlag: signals.isIronic };
  return {
    status: 'cached-signals',
    model: signals.model,
    operators: ir.operators.map(({ op }) => op),
    values: ir.values.map(({ key, polarity }) => (polarity === 'promote' ? '+' : '-') + key),
    matches: mix.matches.map(({ id }) => id),
    checks: signalChecks(entry, ir, mix),
  };
}

const previous = new Map(args.live && existsSync(args.output)
  ? readFileSync(args.output, 'utf8').split('\n').filter(Boolean).map((line) => {
    const row = JSON.parse(line);
    return [row.id, row];
  }) : []);
const env = process.env;
const llmComplete = createLlmCompleter({ env });
const jev = createJevClient({ env });
const liveResults = new Map();

async function runLive(entry) {
  const base = bases.get(entry.base);
  const message = entry.text || base?.text;
  const request = entry.kind === 'substitution'
    ? { message: entry.instruction, transformInstruction: entry.instruction }
    : { message, forceParse: true };
  const saved = previous.get(entry.id);
  if (saved?.status === 'live' && saved.text === message && saved.instruction === entry.instruction) {
    liveResults.set(entry.id, saved.result);
    return saved;
  }

  if (entry.kind === 'substitution') {
    const prior = liveResults.get(base.id) || (previous.get(base.id)?.text === base.text
      ? previous.get(base.id)?.result : null);
    if (!prior?.ir) return { status: 'unavailable', reason: 'Base passage requires a successful live capture.' };
    request.currentIr = prior.ir;
    request.currentMix = prior.worldviewMix;
  }

  const jevErrors = [];
  const trackedJev = jev && Object.fromEntries(Object.entries(jev).map(([name, method]) => [
    name,
    async (input) => {
      try {
        return await method(input);
      } catch (error) {
        jevErrors.push({ method: name, message: error.message });
        throw error;
      }
    },
  ]));
  try {
    const result = await runDogmaticonChat(request, { llmComplete, jev: trackedJev });
    liveResults.set(entry.id, result);
    return {
      status: 'live', text: message, instruction: entry.instruction, jevErrors, result,
      checks: result.ir ? signalChecks(entry, result.ir, result.worldviewMix) : undefined,
    };
  } catch (error) {
    return { status: 'error', text: message, message: error.message, jevErrors };
  }
}

let consecutiveErrors = 0;
let hadErrors = false;
for (const entry of entries) {
  const result = args.live ? await runLive(entry) : await replay(entry);
  const row = { id: entry.id, ...result };
  const reused = previous.get(entry.id) === result;
  if (args.output && !reused) appendFileSync(args.output, JSON.stringify(row) + '\n');
  console.log(JSON.stringify(args.live ? { id: row.id, status: row.status, message: row.message, reason: row.reason, checks: row.checks } : row));
  const failed = ['error', 'unavailable'].includes(row.status);
  hadErrors ||= failed;
  consecutiveErrors = row.status === 'error' ? consecutiveErrors + 1 : 0;
  if (consecutiveErrors >= 2) {
    console.error('Stopped after two consecutive provider errors.');
    break;
  }
}
if (hadErrors) process.exitCode = 1;
