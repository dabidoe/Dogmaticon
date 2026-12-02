import { OPERATOR_MAP } from '../../shared/schema.js';
import { CANONICAL_VALUE_MAP } from '../../shared/worldviews.js';
import type { BeliefAxiom, BeliefIr, VerifiedSpan, XrayAnalysis } from '../lib/types';
import {
  PLAIN_EVIDENCE_TIERS,
  getPlainOperator,
  getPlainValueExplainer,
} from '../lib/plainTerms';
import { AnalysisTerm } from './AnalysisTerm';

const heading = 'text-xs font-semibold uppercase tracking-[0.06em] text-[#71717a]';

export function sourceExcerpt(source: string[], span?: VerifiedSpan | null) {
  if (!span?.verified || !span.matchedText || span.start == null || span.end == null) return null;
  const text = source.slice(span.start, span.end).join('');
  return text === span.matchedText ? text : null;
}

export function ArgumentStructure({
  ir,
  analysis,
  excerpt,
  onOpenMethod,
}: {
  ir: BeliefIr | null;
  analysis?: XrayAnalysis | null;
  excerpt: (id: string, span: VerifiedSpan | null) => React.ReactNode;
  onOpenMethod?: (anchor?: string) => void;
}) {
  if (!ir && !analysis) return null;

  const premises: BeliefAxiom[] = ir?.axioms || (analysis?.before || []).map((premise) => ({ ...premise, quote: premise.span?.quote || null }));
  const moves = ir?.operators || (analysis?.steps || []).map((step) => ({
    ...step, op: step.operator, label: OPERATOR_MAP[step.operator]?.label || step.operator, effect: step.transformation,
  }));
  const values = ir?.values || [];

  return (
    <section aria-label="Argument structure" className="space-y-8 py-6">
      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className={heading}>What it states &amp; what it assumes</h2>
          {premises.length ? (
            <ul className="mt-3 space-y-3.5">
              {premises.map((premise) => {
                const tierKey = premise.evidenceTier || (premise.span?.verified
                  ? 'verbatim' : premise.provenance === 'explicit_in_text' ? 'explicit' : 'inferred');
                const tier = PLAIN_EVIDENCE_TIERS[tierKey] || PLAIN_EVIDENCE_TIERS.inferred;
                return (
                  <li key={premise.id} className="border-l border-[#e4e4e7] pl-3.5 text-sm leading-relaxed text-[#18181b]">
                    <div className="mb-1">
                      <span className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium ${tier.color}`}>
                        <AnalysisTerm definition={tier.explainer}>{tier.label}</AnalysisTerm>
                      </span>
                    </div>
                    <div>{premise.claim}</div>
                    {excerpt(`ax-${premise.id}`, premise.span)}
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-[#71717a]">No underlying premises detected.</p>}
        </section>

        <section>
          <h2 className={heading}>Reasoning moves</h2>
          {moves.length ? (
            <ol className="mt-3 space-y-3.5">
              {moves.map((move) => {
                const rawDef = OPERATOR_MAP[move.op];
                const plain = getPlainOperator(move.op, move.label, rawDef?.shortDesc || move.effect);
                return (
                  <li key={move.order} className="border-l border-[#e4e4e7] pl-3.5 text-sm leading-relaxed">
                    <div className="flex items-center gap-2 font-medium text-[#0a0a0a]">
                      <AnalysisTerm
                        definition={plain.explainer}
                        subnote={`Formal name: ${plain.formalLabel} (${move.op})`}
                      >
                        {plain.label}
                      </AnalysisTerm>
                      {onOpenMethod && (
                        <button
                          type="button"
                          aria-label={`Read ${plain.formalLabel} in Method`}
                          onClick={() => onOpenMethod(`op-${move.op}`)}
                          className="text-xs text-[#71717a] transition hover:text-[#0044cc]"
                          title="Read full definition in Method"
                        >
                          ↗
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 break-words text-[#52525b]">
                      {move.target && move.target !== 'core premise' && (
                        <span className="text-[#18181b]">{move.target} — </span>
                      )}
                      {move.effect}
                    </p>
                    {excerpt(`op-${move.order}`, move.span)}
                  </li>
                );
              })}
            </ol>
          ) : <p className="mt-3 text-sm text-[#71717a]">No distinct reasoning moves detected.</p>}
        </section>
      </div>

      {analysis?.after.length ? (
        <section>
          <h2 className={heading}>Conclusions</h2>
          <ul className="mt-2.5 space-y-2 text-sm text-[#18181b]">
            {analysis.after.map((claim) => (
              <li key={claim.id}>{claim.claim}{excerpt(`after-${claim.id}`, claim.span)}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {ir && (
        <section className="border-t border-[#f4f4f5] pt-6">
          <h2 className={heading}>What it values</h2>
          {values.length ? (
            <div className="mt-3 grid gap-6 sm:grid-cols-2">
              {(['promote', 'subordinate'] as const).map((polarity) => {
                const matching = values.filter((value) => value.polarity === polarity);
                if (!matching.length) return null;
                const isPromote = polarity === 'promote';
                return (
                  <div key={polarity}>
                    <h3 className={`mb-2.5 flex items-center gap-1.5 text-xs font-semibold ${isPromote ? 'text-emerald-800' : 'text-rose-800'}`}>
                      <span aria-hidden="true">{isPromote ? '↑' : '↓'}</span>
                      <AnalysisTerm
                        definition={
                          isPromote
                            ? 'Treated by the passage as something worth wanting, defending, or prioritizing.'
                            : 'Treated by the passage as a weakness, trap, or obstacle to overcome.'
                        }
                      >
                        {isPromote ? 'Prizes' : 'Pushes down'}
                      </AnalysisTerm>
                    </h3>
                    <ul className="flex flex-wrap gap-2">
                      {matching.map((value) => {
                        const pips = value.weight >= 0.8 ? 3 : value.weight >= 0.55 ? 2 : 1;
                        const strengthWord = pips === 3 ? 'Strong signal' : pips === 2 ? 'Moderate signal' : 'Mild signal';
                        return (
                          <li
                            key={value.key}
                            className={`min-w-0 max-w-full rounded-sm border px-2.5 py-1.5 text-sm ${
                              isPromote
                                ? 'border-emerald-200/90 bg-emerald-50/55 text-emerald-950'
                                : 'border-rose-200/90 bg-rose-50/55 text-rose-950'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <AnalysisTerm
                                definition={getPlainValueExplainer(value.key, CANONICAL_VALUE_MAP[value.key]?.desc)}
                                subnote={`${strengthWord} (${value.weight.toFixed(2)})`}
                              >
                                <span className="font-medium">{value.label}</span>
                              </AnalysisTerm>
                              <span
                                aria-label={strengthWord}
                                title={strengthWord}
                                className="inline-flex items-center gap-0.5"
                              >
                                {[1, 2, 3].map((dot) => (
                                  <span
                                    key={dot}
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      dot <= pips
                                        ? isPromote
                                          ? 'bg-emerald-600'
                                          : 'bg-rose-600'
                                        : isPromote
                                          ? 'bg-emerald-200'
                                          : 'bg-rose-200'
                                    }`}
                                  />
                                ))}
                              </span>
                            </div>
                            {excerpt(`value-${value.key}`, value.span)}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : <p className="mt-2.5 text-sm text-[#71717a]">Neutral prose — no strong value stance detected.</p>}
        </section>
      )}

      {analysis?.competingReading && (
        <section className="border-t border-[#f4f4f5] pt-6">
          <h2 className={heading}>Alternative reading</h2>
          <p className="mt-2 text-sm text-[#18181b]">{analysis.competingReading.summary}</p>
          {analysis.competingReading.whyUncertain && (
            <p className="mt-1 text-sm text-[#71717a]">{analysis.competingReading.whyUncertain}</p>
          )}
        </section>
      )}
    </section>
  );
}
