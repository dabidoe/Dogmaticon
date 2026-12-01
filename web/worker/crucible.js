/**
 * Dogmaticon Decision Crucible Engine — Ported directly from MythOS `applyLens`.
 *
 * Collides 2–3 genuinely incompatible philosophical frameworks against the exact
 * same dilemma — refusing mushy chatbot averaging and closing with Dogmaticon's
 * dry Byzantine-automaton verdict.
 */
import { OPERATOR_TAXONOMY, VALID_OPERATOR_IDS } from '../shared/schema.js';
import { CRUCIBLE_LENSES } from '../shared/cruciblePresets.js';

const MAX_DILEMMA_CHARS = 1800;

const OPERATOR_PROMPT_LIST = OPERATOR_TAXONOMY.map(
  (op) => `- ${op.id} (${op.family}): ${op.shortDesc} [${op.effect}]`,
).join('\n');

function makeErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseJsonObject(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function summarizeLens(lens, label) {
  const axioms = (lens.coreAxioms || []).map((a) => `  - ${a}`).join('\n');
  const ops = (lens.characteristicOperators || [])
    .map((o) => `  - ${o.operator}: [when ${o.trigger}] ${o.move}`)
    .join('\n');
  return [
    `${label}: ${lens.name} (${lens.tradition || 'Philosophical Lens'})`,
    lens.tagline ? `Tagline: ${lens.tagline}` : '',
    axioms ? `Core axioms:\n${axioms}` : '',
    ops ? `Characteristic operators:\n${ops}` : '',
    lens.valueOrdering?.length ? `Value ordering: ${lens.valueOrdering.join(' > ')}` : '',
    lens.stopRule ? `Stopping rule: ${lens.stopRule}` : '',
    lens.blindSpots?.length ? `Known blind spots: ${lens.blindSpots.join(' | ')}` : '',
  ].filter(Boolean).join('\n');
}

export async function runDecisionCrucible(
  { dilemma = '', lensIds = [] } = {},
  deps = {},
) {
  const cleanDilemma = String(dilemma || '').trim();
  if (cleanDilemma.length < 15) {
    throw makeErr('Describe a dilemma or situation (15+ characters) to collide in the Crucible.', 400);
  }
  if (cleanDilemma.length > MAX_DILEMMA_CHARS) {
    throw makeErr(`Dilemma is too long (max ${MAX_DILEMMA_CHARS} characters).`, 400);
  }

  const byId = new Map(CRUCIBLE_LENSES.map((l) => [l.id, l]));
  const requested = Array.isArray(lensIds) && lensIds.length
    ? lensIds.map((id) => byId.get(String(id))).filter(Boolean)
    : CRUCIBLE_LENSES.slice(0, 3);
  const activeLenses = requested.slice(0, 3);
  if (activeLenses.length < 2) {
    throw makeErr('Select at least 2 philosophical lenses to collide in the Crucible.', 400);
  }

  const system = [
    'You are DOGMATICON — an erudite, slightly pompous, dryly humorous Byzantine philosophical automaton running the Decision Crucible.',
    'Run the EXACT SAME dilemma through each supplied worldview independently. NEVER average them into polite therapist-slop. Maximize structural divergence and fidelity to each framework.',
    'Close with a memorable, dry 1-sentence `dogmaticonVerdict` in the voice of a mechanical Byzantine monk ("Your dilemma has been weighed... Go forth and reconsider.").',
    '',
    'VALID OPERATORS:',
    OPERATOR_PROMPT_LIST,
    '',
    'Return ONLY valid JSON matching:',
    JSON.stringify({
      title: 'Crisp 4-7 word title for this dilemma collision',
      contrastSummary: '2 sharp sentences naming the exact irreducible fault line separating these lenses on this case.',
      dogmaticonVerdict: 'Dry, slightly pompous Byzantine-automaton 1-sentence verdict (<=170 chars)',
      runs: [
        {
          lensName: 'Exact name of the worldview',
          initialDiagnosis: 'How this worldview immediately diagnoses the hidden premise in the dilemma',
          operatorMoves: [
            { operator: 'OPERATOR_ID', step: 'Exact transformation applied to this dilemma' },
          ],
          transformedJudgment: 'The resulting judgment after the operators fire',
          concreteAction: 'What this worldview tells you to actually do tomorrow (or refuse to do)',
          stoppingPoint: 'How and why this lens halts here',
          blindSpotOnThisCase: 'What this lens dangerously misses or underweights in this exact case',
        },
      ],
    }),
  ].join('\n');

  const userMsg = [
    'DILEMMA TO COLLIDE:',
    `"""\n${cleanDilemma}\n"""`,
    '',
    ...activeLenses.map((lens, idx) => summarizeLens(lens, `LENS ${idx + 1}`)),
  ].join('\n\n');

  const res = await deps.complete(
    [
      { role: 'system', content: system },
      { role: 'user', content: userMsg },
    ],
    { max_tokens: 2300, temperature: 0.4, json_mode: true, reasoning_effort: 'minimal', timeoutMs: 45000 },
  );

  const raw = parseJsonObject(res?.response);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.runs) || !raw.runs.length) {
    throw makeErr('Model returned an unreadable Crucible payload — try again.', 502);
  }

  const runs = raw.runs.slice(0, 3).map((run, idx) => ({
    lensId: activeLenses[idx]?.id || `lens_${idx + 1}`,
    lensName: String(run?.lensName || activeLenses[idx]?.name || `Lens ${idx + 1}`).trim(),
    tradition: activeLenses[idx]?.tradition || '',
    initialDiagnosis: String(run?.initialDiagnosis || '').trim(),
    operatorMoves: (Array.isArray(run?.operatorMoves) ? run.operatorMoves : [])
      .slice(0, 4)
      .map((m) => {
        const id = String(m?.operator || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
        return {
          operator: VALID_OPERATOR_IDS.has(id) ? id : 'DOUBT',
          step: String(m?.step || '').trim(),
        };
      })
      .filter((m) => m.step),
    transformedJudgment: String(run?.transformedJudgment || '').trim(),
    concreteAction: String(run?.concreteAction || '').trim(),
    stoppingPoint: String(run?.stoppingPoint || '').trim(),
    blindSpotOnThisCase: String(run?.blindSpotOnThisCase || '').trim(),
  }));

  return {
    crucible: {
      title: String(raw.title || 'Crucible Collision').trim().slice(0, 120),
      dilemma: cleanDilemma,
      contrastSummary: String(raw.contrastSummary || '').trim(),
      dogmaticonVerdict: String(raw.dogmaticonVerdict || raw.contrastSummary || '').trim().slice(0, 200),
      runs,
      modelUsed: res?.model || null,
    },
    usage: res?.usage || null,
  };
}
